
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
import { MOCK_CONTRACTS, MOCK_CUSTOMERS, MOCK_PROJECTS } from './constants';
import { Contract, Project, Customer } from './types';

const App: React.FC = () => {
  // Routing State
  const [currentView, setCurrentView] = useState<string>('landing');
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  // Global Data State (Simulating a database)
  const [contracts, setContracts] = useState<Contract[]>(MOCK_CONTRACTS);
  const [customers, setCustomers] = useState<Customer[]>(MOCK_CUSTOMERS);
  const [projects, setProjects] = useState<Project[]>(MOCK_PROJECTS);
  
  // Shared state for navigating to a specific contract
  const [selectedContractId, setSelectedContractId] = useState<string | null>(null);

  useEffect(() => {
    initializeGemini();
  }, []);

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

  const handleAddProject = (newProject: Project) => {
    setProjects(prev => [...prev, newProject]);
    setCurrentView('projects');
  };

  const handleAddCustomer = (newCustomer: Customer) => {
    setCustomers(prev => [newCustomer, ...prev]);
    setCurrentView('customers');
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
