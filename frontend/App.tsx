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
import { initializeGemini } from './services/geminiService';
import { getCustomers, createCustomer } from './services/customerService';
import { getProjects, createProject } from './services/projectService';
import { MOCK_CONTRACTS, MOCK_CUSTOMERS, MOCK_PROJECTS } from './constants';
import { Contract, Project, Customer, ContractStatus, Theme } from './types';

import { MobileUploadPage } from './pages/MobileUploadPage';


// 手机上传页面独立路由处理
const App: React.FC = () => {

  // ✅ 【URL 级别分流】——给 mobile upload 独立页面
  if (window.location.pathname === '/m/upload') {
    return <MobileUploadPage />;
  }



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
    // 如果后面要用别的字段可以再补
  }

  // 把后端字段映射成前端 UI 使用的 Contract 类型
  const mapApiContractToUi = (api: ApiContract): Contract => {
    const amount = Number(api.total_amount ?? 0);

    const type: Contract['type'] =
      api.direction === 'RECEIVABLE' ? 'receivable' : 'payable';

    // 先简化：到期日用 expiration_date，没有就用 signed_date
    const dueDate = api.expiration_date || api.signed_date || '';

    let uiStatus: ContractStatus = ContractStatus.PENDING;
    if (api.status === 'PAID') uiStatus = ContractStatus.PAID;
    if (api.status === 'OVERDUE') uiStatus = ContractStatus.OVERDUE;
    // 如果 DB 里目前只有 NORMAL，就会走到默认 PENDING

    return {
      id: api.id,
      customerId: api.customer_id || '', // customer_id from backend, default empty if not provided
      projectId: api.project_id,
      contractNumber: api.contract_number,

      // ✅ 补上 Contract 类型要求的字段
      contractTitle: api.title ?? '',         // 用后端 title 映射
      purchaseOrderNumber: '',                // 后端暂时没有就先给空串（或你有字段就映射）


      clientName: api.title, // 先用 title 顶 clientName，将来有 customer name 再改


      type,
      amount,
      dueDate,
      status: uiStatus,
      archived: false, // 你列表里会 filter(!c.archived)，这里默认 false

      // 下面这些字段你现在 UI 里有用到的话可以慢慢对接真实字段；
      // 暂时缺省也不会影响列表显示
      issueDate: '',
      paidDate: undefined,
      items: [],
      payments: [],
    };
  };
  // Routing State
  const [currentView, setCurrentView] = useState<string>('landing');
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  // Theme State
  const [theme, setTheme] = useState<Theme>('light');

  // Global Data State
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [isLoadingCustomers, setIsLoadingCustomers] = useState(true);
  const [isLoadingProjects, setIsLoadingProjects] = useState(true);

  // Shared state for navigating to a specific contract
  const [selectedContractId, setSelectedContractId] = useState<string | null>(null);

  const toggleTheme = () => {
    setTheme(prev => prev === 'light' ? 'dark' : 'light');
  };

  useEffect(() => {
    initializeGemini();
  }, []);

  // Fetch customers from API on mount
  useEffect(() => {
    const fetchCustomersData = async () => {
      try {
        setIsLoadingCustomers(true);
        const data = await getCustomers();
        console.log('✅ Customers fetched from API:', data);
        setCustomers(data);
      } catch (error) {
        console.error('❌ Failed to fetch customers from API:', error);
        console.log('⚠️ Using mock customers as fallback');
        setCustomers(MOCK_CUSTOMERS);
        alert(
          'Warning: Could not connect to backend API (customers). Using mock customers. Please ensure backend server is running on http://localhost:3001'
        );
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
        console.error('❌ Failed to fetch projects from API:', error);
        console.log('⚠️ Using mock projects as fallback');
        setProjects(MOCK_PROJECTS);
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
        const res = await fetch('/api/contract');

        if (!res.ok) {
          throw new Error(`Failed to fetch contracts (${res.status})`);
        }

        const data: ApiContract[] = await res.json();
        console.log('✅ Contracts fetched from API:', data);

        const mapped = data.map(mapApiContractToUi);
        setContracts(mapped);
      } catch (error) {
        console.error('❌ Failed to fetch contracts from API:', error);
        console.log('⚠️ Using mock contracts as fallback');
        setContracts(MOCK_CONTRACTS);
        alert(
          'Warning: Could not connect to backend API (contracts). Using mock contracts. Please ensure backend server is running on http://localhost:3001'
        );
      }
    };

    if (isLoggedIn) {
      fetchContractsData();
    }
  }, [isLoggedIn]);

  const handleLogin = () => {
    setIsLoggedIn(true);
    setCurrentView('home');
  };

  const handleLogout = () => {
    setIsLoggedIn(false);
    setCurrentView('landing');
  };

  const handleAddContract = (newContract: Contract) => {
    // 目前还是前端直接往状态里插；之后你可以改成真正调 POST /api/contract
    setContracts(prev => [newContract, ...prev]);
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
  };

  const handleDeleteContract = (id: string) => {
    setContracts(prev => prev.filter(c => c.id !== id));
  };

  if (!isLoggedIn) {
    return <LandingPage onLogin={handleLogin} />;
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans">
      <Navbar
        currentView={currentView}
        setCurrentView={setCurrentView}
        onLogout={handleLogout}
        theme={theme}
        toggleTheme={toggleTheme}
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

        {currentView === 'cashflow' && <AnalysisPage theme={theme} />}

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
            onNavigate={setCurrentView}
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
    </div>
  );
};

export default App;
