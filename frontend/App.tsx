
import React, { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar';
import { ChatBot } from './components/ChatBot';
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
import { Contract, Project, Customer } from './types';

const App: React.FC = () => {
  // Routing State
  const [currentView, setCurrentView] = useState<string>('landing');
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  // Global Data State (Simulating a database)
  const [contracts, setContracts] = useState<Contract[]>(MOCK_CONTRACTS);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [isLoadingCustomers, setIsLoadingCustomers] = useState(true);
  const [isLoadingProjects, setIsLoadingProjects] = useState(true);

  // Shared state for navigating to a specific contract
  const [selectedContractId, setSelectedContractId] = useState<string | null>(null);

  useEffect(() => {
    initializeGemini();
  }, []);

  // Fetch customers from API on mount
  useEffect(() => {
    const fetchCustomers = async () => {
      try {
        setIsLoadingCustomers(true);
        const data = await getCustomers();
        console.log('✅ Customers fetched from API:', data);
        setCustomers(data);
      } catch (error) {
        console.error('❌ Failed to fetch customers from API:', error);
        console.log('⚠️ Using mock data as fallback');
        // Fallback to mock data on error
        setCustomers(MOCK_CUSTOMERS);
        alert('Warning: Could not connect to backend API. Using mock data. Please ensure backend server is running on http://localhost:3001');
      } finally {
        setIsLoadingCustomers(false);
      }
    };

    if (isLoggedIn) {
      fetchCustomers();
    }
  }, [isLoggedIn]);

  // Fetch projects from API on mount
  useEffect(() => {
    const fetchProjects = async () => {
      try {
        setIsLoadingProjects(true);
        const data = await getProjects();
        console.log('✅ Projects fetched from API:', data);
        setProjects(data);
      } catch (error) {
        console.error('❌ Failed to fetch projects from API:', error);
        console.log('⚠️ Using mock data as fallback');
        // Fallback to mock data on error
        setProjects(MOCK_PROJECTS);
      } finally {
        setIsLoadingProjects(false);
      }
    };

    if (isLoggedIn) {
      fetchProjects();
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
    setContracts(prev => [newContract, ...prev]);
    setCurrentView('contracts');
  };

  const handleAddProject = async (newProject: Project) => {
    try {
      // Extract only the fields needed for the API
      const projectData = {
        project_name: newProject.name, // Frontend uses 'name', backend uses 'project_name'
        organization_id: newProject.organization_id,
      };

      // Save to database via API
      const savedProject = await createProject(projectData);

      // Update local state with the saved project from database
      setProjects(prev => [...prev, savedProject]);
      setCurrentView('projects');
    } catch (error) {
      console.error('Failed to create project:', error);
      alert(`Failed to create project: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  const handleAddCustomer = async (newCustomer: Customer) => {
    try {
      // Extract only the fields needed for the API
      const customerData = {
        customer_name: newCustomer.customer_name,
        identity_number: newCustomer.identity_number,
        contact_email: newCustomer.contact_email,
        contact_person: newCustomer.contact_person,
      };

      // Save to database via API
      const savedCustomer = await createCustomer(customerData);

      // Update local state with the saved customer from database
      setCustomers(prev => [savedCustomer, ...prev]);
      setCurrentView('customers');
    } catch (error) {
      console.error('Failed to create customer:', error);
      alert(`Failed to create customer: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  const handleOpenContract = (id: string) => {
    setSelectedContractId(id);
    setCurrentView('contracts');
  };

  const handleUpdateContract = (updatedContract: Contract) => {
    setContracts(prev => prev.map(c => c.id === updatedContract.id ? updatedContract : c));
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
      />

      <main>
        {currentView === 'home' && (
          <HomePage
            onNavigate={setCurrentView}
            contracts={contracts}
            onOpenContract={handleOpenContract}
            onUpdateContract={handleUpdateContract}
            onDeleteContract={handleDeleteContract}
          />
        )}

        {currentView === 'cashflow' && (
          <AnalysisPage />
        )}
        
        {currentView === 'contracts' && (
          <ContractListPage 
            contracts={contracts} 
            setContracts={setContracts} 
            onNavigate={setCurrentView}
            initialSelectedId={selectedContractId}
            onClearSelectedId={() => setSelectedContractId(null)}
          />
        )}

        {currentView === 'contracts-upload' && (
          <ContractUploadPage
            onSave={handleAddContract}
            onCancel={() => setCurrentView('contracts')}
            projects={projects}
          />
        )}

        {currentView === 'customers' && (
          <CustomerInsightsPage 
            customers={customers} 
            contracts={contracts} 
            setContracts={setContracts}
            onNavigate={setCurrentView}
          />
        )}

        {currentView === 'customers-new' && (
          <NewCustomerPage 
            onSave={handleAddCustomer}
            onCancel={() => setCurrentView('customers')}
          />
        )}

        {currentView === 'projects' && (
          <ProjectAnalyticsPage
             projects={projects}
             contracts={contracts}
             onNavigate={setCurrentView}
          />
        )}

        {currentView === 'projects-new' && (
          <NewProjectPage 
            onSave={handleAddProject}
            onCancel={() => setCurrentView('projects')}
          />
        )}
      </main>

      <ChatBot />
    </div>
  );
};

export default App;
