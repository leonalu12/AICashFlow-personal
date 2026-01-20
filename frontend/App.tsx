import React, { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar';
import { LandingPage } from './pages/LandingPage';
import { HomePage } from './pages/HomePage';
import { CustomerInsightsPage } from './pages/CustomerInsightsPage';
import { ContractUploadPage } from './pages/ContractUploadPage';
import { ContractListPage } from './pages/ContractListPage';
import { ProjectAnalyticsPage } from './pages/ProjectAnalyticsPage';
import { NewProjectPage } from './pages/NewProjectPage';
import { NewCustomerPage } from './pages/NewCustomerPage';
import { AnalysisPage } from './pages/AnalysisPage';
import { LoginModal } from './components/LoginModal';
import { SessionTimeoutModal } from './components/SessionTimeoutModal';
import { getCustomers, createCustomer } from './services/customerService';
import { getProjects, createProject } from './services/projectService';
import { clearCashflowCache } from './services/analysisChartService';
import { clearHomeCache } from './services/homeService';
import { supabase } from './lib/supabase';
import { getAuthHeaders } from './lib/auth';
import { setSessionTimeoutCallback } from './lib/api';
import { Contract, Project, Customer, ContractStatus, PaymentStatus, Theme } from './types';
import { MobileUploadPage } from './pages/MobileUploadPage';

// ===== 后端 /api/contract 返回结构 + 映射函数 =====

// 后端 /api/contract 一条记录的结构（按你 Supabase contracts 表）
interface ApiContract {
  id: string;
  contract_number: string;
  title: string;
  direction: 'RECEIVABLE' | 'PAYABLE';
  cashflow_type: 'FIXED' | 'VARIABLE';
  total_amount: number;
  signed_date: string | null;
  expiration_date: string | null;
  status: string | null;
  customer_id?: string;
  project_id?: string;
  paymentTerms?: Array<{
    id: string;
    contract_id: string;
    sort_order: number;
    stage_name: string | null;
    amount: number;
    invoice_date: string | null;
    invoice_url: string | null;
    payment_policy_name: string | null;
    custom_days_offset: number | null;
    due_date: string | null;
    paid_date: string | null;
    direction: 'RECEIVABLE' | 'PAYABLE';
    status: 'PENDING' | 'PAID' | 'PARTIAL' | 'OVERDUE';
    paid_amount: number;
    organization_id: string;
  }>;
}

// 把后端字段映射成前端 UI 使用的 Contract 类型
const mapApiContractToUi = (api: ApiContract): Contract => {
  const amount = Number(api.total_amount ?? 0);

  const type: Contract['type'] =
    api.direction === 'RECEIVABLE' ? 'receivable' : 'payable';

  const signedDate = api.signed_date || '';

  // Map backend status to frontend - contracts only have NORMAL/ABNORMAL
  let uiStatus: ContractStatus = ContractStatus.NORMAL;
  if (api.status === 'ABNORMAL') uiStatus = ContractStatus.ABNORMAL;

  // Map payment terms if they exist
  const payments = (api.paymentTerms || []).map(term => ({
    id: term.id,
    stage_name: term.stage_name || '',
    amount: term.amount,
    due_date: term.due_date || '',
    paid_date: term.paid_date || undefined,
    status: term.status as PaymentStatus,
    paid_amount: term.paid_amount,
  }));

  return {
    id: api.id,
    customerId: api.customer_id || '',
    projectId: api.project_id,
    contractNumber: api.contract_number,
    contractTitle: api.title ?? '',
    purchaseOrderNumber: '',
    clientName: api.title,
    type,
    amount,
    signedDate,            // ✅ 新增
    dueDate: '',           // ⛔ Contract List 不再用
    status: uiStatus,
    archived: false,
    issueDate: '',
    paidDate: undefined,
    items: [],
    payments, // ✅ Include mapped payment terms
  };
};

// 手机上传页面独立路由处理
const App: React.FC = () => {
  // ✅ 【URL 级别分流】——给 mobile upload 独立页面
  if (window.location.pathname === '/m/upload') {
    return <MobileUploadPage />;
  }

  // Routing State - Restore from URL hash or localStorage
  const getInitialView = () => {
    // Check URL hash first (e.g., #/contracts)
    const hash = window.location.hash.slice(1); // Remove #
    if (hash && hash !== '/') {
      const view = hash.substring(1); // Remove leading /
      // Validate it's a real view
      const validViews = ['home', 'contracts', 'contracts-upload', 'customers', 'customers-new', 'projects', 'projects-new', 'cashflow'];
      if (validViews.includes(view)) {
        return view;
      }
    }

    // Fall back to localStorage
    const savedView = localStorage.getItem('currentView');
    return savedView || 'landing';
  };

  const [currentView, setCurrentView] = useState<string>(getInitialView());
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [isSessionTimeoutModalOpen, setIsSessionTimeoutModalOpen] = useState(false);

  // Theme State
  const [theme, setTheme] = useState<Theme>('light');

  // Global Data State
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [isLoadingCustomers, setIsLoadingCustomers] = useState(true);
  const [isLoadingProjects, setIsLoadingProjects] = useState(true);

  // User Profile State
  const [userProfile, setUserProfile] = useState<{
    id: string;
    name: string;
    email: string;
    role: string;
    organizationName: string;
    organizationId: string;
  } | null>(null);

  // Shared state for navigating to a specific contract
  const [selectedContractId, setSelectedContractId] = useState<string | null>(null);

  const toggleTheme = () => {
    setTheme(prev => prev === 'light' ? 'dark' : 'light');
  };

  // Fetch user profile (name and organization) from Supabase
  const fetchUserProfile = async (userId: string, email: string) => {
    try {
      // Get user record with organization from database
      const { data: userData, error: userError } = await supabase
        .from('users')
        .select('username, role, organization_id, organizations(organization_name)')
        .eq('id', userId)
        .single();

      if (userError || !userData) {
        console.warn('[App] User profile not found, using email as fallback');
        setUserProfile({
          id: userId,
          name: email.split('@')[0],
          email,
          role: '',
          organizationName: '',
          organizationId: ''
        });
        return;
      }

      // Supabase nested select may return an object or an array depending on the relationship.
      const orgDataRaw: any = (userData as any).organizations;
      const orgData: { organization_name: string } | null = Array.isArray(orgDataRaw)
        ? (orgDataRaw[0] || null)
        : (orgDataRaw || null);
      setUserProfile({
        id: userId,
        name: userData.username || email.split('@')[0],
        email,
        role: userData.role || '',
        organizationName: orgData?.organization_name || '',
        organizationId: userData.organization_id || ''
      });
    } catch (error) {
      console.error('[App] Error fetching user profile:', error);
      setUserProfile({
        id: userId,
        name: email.split('@')[0],
        email,
        role: '',
        organizationName: '',
        organizationId: ''
      });
    }
  };

  // Handle session timeout - silently log out user without showing any error
  const handleSessionTimeout = async () => {
    console.log('[App] Token expired - logging out user silently');
    try {
      await supabase.auth.signOut();
    } catch (error) {
      // Silently handle sign out errors
      console.log('[App] Sign out error (suppressed):', error);
    }
    setIsLoggedIn(false);
    setCurrentView('landing');
    localStorage.removeItem('currentView');
    window.location.hash = '';
  };

  // Set up session timeout callback on mount
  useEffect(() => {
    setSessionTimeoutCallback(handleSessionTimeout);

    return () => {
      setSessionTimeoutCallback(() => {});
    };
  }, []);

  // Sync currentView with URL hash and localStorage
  useEffect(() => {
    // Update URL hash when view changes
    window.location.hash = `/${currentView}`;

    // Save to localStorage
    localStorage.setItem('currentView', currentView);
  }, [currentView]);

  // Listen for browser back/forward navigation
  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.slice(1); // Remove #
      if (hash && hash !== '/') {
        const view = hash.substring(1); // Remove leading /
        setCurrentView(view);
      }
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // Check for existing Supabase session on mount
  useEffect(() => {
    const checkSession = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (session) {
          setIsLoggedIn(true);
          // Fetch user profile
          if (session.user) {
            fetchUserProfile(session.user.id, session.user.email || '');
          }
          // If user is logged in but on landing page, redirect to home
          if (currentView === 'landing') {
            setCurrentView('home');
          }
        }
      } catch (error) {
        console.error('Error checking session:', error);
      }
    };

    checkSession();

    // Listen for auth state changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      console.log('[App] Auth state change:', event, session ? 'has session' : 'no session');

      // Log token refresh events for debugging
      if (event === 'TOKEN_REFRESHED' && session) {
        const expiresAt = session.expires_at || 0;
        const expiryTime = new Date(expiresAt * 1000).toLocaleString();
        console.log(`[App] ✅ Token auto-refreshed successfully, new expiry: ${expiryTime}`);
      }

      if (session) {
        setIsLoggedIn(true);
        // ✅ If user just signed in while still on landing, go to home.
        // This fixes "blank page until refresh" caused by currentView staying as 'landing'
        // while the logged-in UI doesn't render the LandingPage.
        if (event === 'SIGNED_IN') {
          setCurrentView(prev => (prev === 'landing' ? 'home' : prev));
          // Fetch user profile on sign in
          if (session.user) {
            fetchUserProfile(session.user.id, session.user.email || '');
          }
        }
      } else {
        // No session - user needs to log out
        if (event === 'TOKEN_REFRESHED' && !session) {
          console.log('[App] ⚠️ Token refresh failed - session expired');
          handleSessionTimeout();
        } else if (event === 'SIGNED_OUT') {
          console.log('[App] User signed out');
        }
        setIsLoggedIn(false);
        setCurrentView('landing');
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Only run once on mount

  // Periodic session check - verify session exists (rely on Supabase auto-refresh for token renewal)
  useEffect(() => {
    if (!isLoggedIn) return;

    const validateSession = async () => {
      try {
        const { data: { session }, error } = await supabase.auth.getSession();

        // Only log out if there's no session at all (not just expired token)
        // Supabase auto-refresh will handle token renewal automatically
        if (error || !session) {
          console.log('[App] No active session found - logging out');
          handleSessionTimeout();
          return;
        }

        // Log session status for debugging
        const expiresAt = session.expires_at || 0;
        const now = Math.floor(Date.now() / 1000);
        const minutesUntilExpiry = Math.floor((expiresAt - now) / 60);
        console.log(`[App] Session valid, token expires in ${minutesUntilExpiry} minutes`);
      } catch (error) {
        console.log('[App] Error checking session:', error);
      }
    };

    // Check immediately
    validateSession();

    // Then check every 10 minutes (trust auto-refresh to handle token renewal)
    const intervalId = setInterval(validateSession, 600000);

    return () => clearInterval(intervalId);
  }, [isLoggedIn]);

  // Fetch customers from API on mount
  useEffect(() => {
    const fetchCustomersData = async () => {
      try {
        setIsLoadingCustomers(true);
        const data = await getCustomers();
        console.log('✅ Customers fetched from API:', data);
        setCustomers(data);
      } catch (error) {
        console.log('❌ Failed to fetch customers from API:', error);
        setCustomers([]);
        // Don't show alert if it's a 401 error (token expired) - user is being logged out silently
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        if (!errorMessage.includes('401')) {
          alert(`获取 Customers 失败：${errorMessage}。请确认后端已启动且你已完成登录鉴权。`);
        }
      } finally {
        setIsLoadingCustomers(false);
      }
    };

    if (isLoggedIn) {
      fetchCustomersData();
    }
  }, [isLoggedIn]);

  // Fetch projects from API on mount
  useEffect(() => {
    const fetchProjectsData = async () => {
      try {
        setIsLoadingProjects(true);
        const data = await getProjects();
        console.log('✅ Projects fetched from API:', data);
        setProjects(data);
      } catch (error) {
        console.log('❌ Failed to fetch projects from API:', error);
        setProjects([]);
        // Don't show alert if it's a 401 error (token expired) - user is being logged out silently
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        if (!errorMessage.includes('401')) {
          alert(`获取 Projects 失败：${errorMessage}。请确认后端已启动且你已完成登录鉴权。`);
        }
      } finally {
        setIsLoadingProjects(false);
      }
    };

    if (isLoggedIn) {
      fetchProjectsData();
    }
  }, [isLoggedIn]);

  // ✅ Fetch contracts from backend API on login
  useEffect(() => {
    const fetchContractsData = async () => {
      try {
        console.log('📡 Fetching contracts from /api/contract ...');
        const res = await fetch('/api/contract', {
          method: 'GET',
          headers: await getAuthHeaders(),
          credentials: 'include',
        });

        if (!res.ok) {
          let message = `请求失败 (${res.status})`;
          try {
            const body = await res.json();
            message = body?.message || body?.error || message;
          } catch {
            // ignore non-json
          }
          if (res.status === 401) {
            console.log('[App] 401 error fetching contracts - session expired');
            handleSessionTimeout();
            return;
          }
          throw new Error(message);
        }

        const data: ApiContract[] = await res.json();
        console.log('✅ Contracts fetched from API:', data);

        const mapped = data.map(mapApiContractToUi);
        setContracts(mapped);
      } catch (error) {
        console.error('❌ Failed to fetch contracts from API:', error);
        setContracts([]);
      }
    };

    if (isLoggedIn) {
      fetchContractsData();
    }
  }, [isLoggedIn]);

  const handleOpenLoginModal = () => {
    setIsLoginModalOpen(true);
  };

  const handleCloseLoginModal = () => {
    setIsLoginModalOpen(false);
  };

  const handleLoginSuccess = () => {
    // Auth state change listener will handle setting isLoggedIn
    setIsLoginModalOpen(false);
  };

  const handleSessionTimeoutClose = () => {
    setIsSessionTimeoutModalOpen(false);
    // Redirect to landing page if not already there
    if (currentView !== 'landing') {
      setCurrentView('landing');
      localStorage.removeItem('currentView');
      window.location.hash = '';
    }
  };

  const handleLogout = async () => {
    try {
      await supabase.auth.signOut();
      setIsLoggedIn(false);
      setUserProfile(null);
      setCurrentView('landing');
      // Clear saved view from localStorage
      localStorage.removeItem('currentView');
      // Clear URL hash
      window.location.hash = '';
    } catch (error) {
      console.error('Error signing out:', error);
      // Still update UI even if signout fails
      setIsLoggedIn(false);
      setUserProfile(null);
      setCurrentView('landing');
      localStorage.removeItem('currentView');
      window.location.hash = '';
    }
  };

  const handleAddContract = (newContract: Contract) => {
    // 目前还是前端直接往状态里插；之后你可以改成真正调 POST /api/contract
    setContracts(prev => {
      // ✅ 防重复插入：如果已经存在同 id 合同，直接忽略
      if (prev.some(c => c.id === newContract.id)) return prev;
      return [newContract, ...prev];
    });
    // Clear caches when contract data changes
    clearCashflowCache();
    clearHomeCache();
    setCurrentView('contracts');
  };

  const handleAddProject = async (newProject: Project) => {
    try {
      const projectData = {
        project_name: newProject.name,
        organization_id: newProject.organization_id,
      };

      const savedProject = await createProject(projectData);
      setProjects(prev => [...prev, savedProject]);
      setCurrentView('projects');
    } catch (error) {
      console.error('Failed to create project:', error);
      alert(
        `Failed to create project: ${error instanceof Error ? error.message : 'Unknown error'
        }`
      );
    }
  };

  const handleAddCustomer = async (newCustomer: Customer) => {
    try {
      const customerData = {
        customer_name: newCustomer.customer_name,
        identity_number: newCustomer.identity_number,
        contact_email: newCustomer.contact_email,
        contact_person: newCustomer.contact_person,
      };

      const savedCustomer = await createCustomer(customerData);
      setCustomers(prev => [savedCustomer, ...prev]);
      setCurrentView('customers');
    } catch (error) {
      console.error('Failed to create customer:', error);
      alert(
        `Failed to create customer: ${error instanceof Error ? error.message : 'Unknown error'
        }`
      );
    }
  };

  const handleOpenContract = (id: string) => {
    setSelectedContractId(id);
    setCurrentView('contracts');
  };

  const handleUpdateContract = (updatedContract: Contract) => {
    setContracts(prev =>
      prev.map(c => (c.id === updatedContract.id ? updatedContract : c))
    );
    // Clear caches when contract data changes
    clearCashflowCache();
    clearHomeCache();
  };

  const handleDeleteContract = (id: string) => {
    setContracts(prev => prev.filter(c => c.id !== id));
    // Clear caches when contract data changes
    clearCashflowCache();
    clearHomeCache();
  };

  if (!isLoggedIn) {
    return (
      <>
        <LandingPage onLogin={handleOpenLoginModal} />
        <LoginModal
          isOpen={isLoginModalOpen}
          onClose={handleCloseLoginModal}
          onLoginSuccess={handleLoginSuccess}
        />
        <SessionTimeoutModal
          isOpen={isSessionTimeoutModalOpen}
          onClose={handleSessionTimeoutClose}
        />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans">
      <Navbar
        currentView={currentView}
        setCurrentView={setCurrentView}
        onLogout={handleLogout}
        theme={theme}
        toggleTheme={toggleTheme}
        user={userProfile}
      />

      <main>
        {currentView === 'home' && (
          <HomePage
            onNavigate={setCurrentView}
            contracts={contracts}
            onOpenContract={handleOpenContract}
            onUpdateContract={handleUpdateContract}
            onDeleteContract={handleDeleteContract}
            theme={theme}
          />
        )}

        {currentView === 'cashflow' && (
          <AnalysisPage
            theme={theme}
            organizationId={userProfile?.organizationId}
            userId={userProfile?.id}
          />
        )}

        {currentView === 'contracts' && (
          <ContractListPage
            contracts={contracts}
            setContracts={setContracts}
            onNavigate={setCurrentView}
            initialSelectedId={selectedContractId}
            onClearSelectedId={() => setSelectedContractId(null)}
            theme={theme}
          />
        )}

        {currentView === 'contracts-upload' && (
          <ContractUploadPage
            onSave={handleAddContract}
            onCancel={() => setCurrentView('contracts')}
            projects={projects}
            theme={theme}
          />
        )}

        {currentView === 'customers' && (
          <CustomerInsightsPage
            customers={customers}
            isLoadingCustomers={isLoadingCustomers}
            contracts={contracts}
            setContracts={setContracts}
            onNavigate={setCurrentView}
            theme={theme}
          />
        )}

        {currentView === 'customers-new' && (
          <NewCustomerPage
            onSave={handleAddCustomer}
            onCancel={() => setCurrentView('customers')}
            theme={theme}
          />
        )}

        {currentView === 'projects' && (
          <ProjectAnalyticsPage
            projects={projects}
            contracts={contracts}
            setContracts={setContracts}
            onNavigate={setCurrentView}
            onOpenContract={handleOpenContract}
            theme={theme}
          />
        )}

        {currentView === 'projects-new' && (
          <NewProjectPage
            onSave={handleAddProject}
            onCancel={() => setCurrentView('projects')}
            theme={theme}
          />
        )}
      </main>

      <SessionTimeoutModal
        isOpen={isSessionTimeoutModalOpen}
        onClose={handleSessionTimeoutClose}
      />
    </div>
  );
};

export default App;