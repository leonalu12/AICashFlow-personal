
import React, { useState, useRef, useEffect } from 'react';
import { Users, LogOut, Wallet, FileText, Briefcase, LayoutDashboard, Home, Lock, Building } from 'lucide-react';

interface NavbarProps {
  currentView: string;
  setCurrentView: (view: string) => void;
  onLogout: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ currentView, setCurrentView, onLogout }) => {
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setIsProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <nav className="bg-white border-b border-slate-200 sticky top-0 z-50 h-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-full">
        <div className="flex justify-between h-full">
          {/* Logo / Brand */}
          <div className="flex items-center cursor-pointer" onClick={() => setCurrentView('home')}>
            <div className="bg-blue-600 p-2 rounded-lg mr-3">
                <Wallet className="h-6 w-6 text-white" />
            </div>
            <span className="font-bold text-xl text-slate-800 tracking-tight hidden sm:block">CashFlowAI</span>
          </div>

          {/* Main Navigation Tabs */}
          <div className="hidden md:flex items-center space-x-1">
            <button
              onClick={() => setCurrentView('home')}
              className={`flex items-center px-3 py-2 text-sm font-medium transition-colors rounded-md ${
                currentView === 'home' ? 'text-blue-600 bg-blue-50' : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
              }`}
            >
              <Home className="w-4 h-4 mr-2" />
              Home
            </button>

            <button
              onClick={() => setCurrentView('cashflow')}
              className={`flex items-center px-3 py-2 text-sm font-medium transition-colors rounded-md ${
                currentView === 'cashflow' ? 'text-blue-600 bg-blue-50' : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
              }`}
            >
              <LayoutDashboard className="w-4 h-4 mr-2" />
              Cash Flow
            </button>

            <button
              onClick={() => setCurrentView('contracts')}
              className={`flex items-center px-3 py-2 text-sm font-medium transition-colors rounded-md ${
                currentView.startsWith('contracts') ? 'text-blue-600 bg-blue-50' : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
              }`}
            >
              <FileText className="w-4 h-4 mr-2" />
              Contracts
            </button>

            <button
              onClick={() => setCurrentView('customers')}
              className={`flex items-center px-3 py-2 text-sm font-medium transition-colors rounded-md ${
                currentView === 'customers' ? 'text-blue-600 bg-blue-50' : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
              }`}
            >
              <Users className="w-4 h-4 mr-2" />
              Customers
            </button>

            <button
              onClick={() => setCurrentView('projects')}
              className={`flex items-center px-3 py-2 text-sm font-medium transition-colors rounded-md ${
                currentView.startsWith('projects') ? 'text-blue-600 bg-blue-50' : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
              }`}
            >
              <Briefcase className="w-4 h-4 mr-2" />
              Projects
            </button>
          </div>

          {/* Right Side Utilities */}
          <div className="flex items-center space-x-3 relative" ref={profileRef}>
            <div 
                onClick={() => setIsProfileOpen(!isProfileOpen)}
                className="flex items-center cursor-pointer hover:bg-slate-50 p-1.5 rounded-lg transition-colors"
            >
                <div className="flex flex-col items-end mr-2 hidden sm:flex">
                    <span className="text-base text-slate-500 font-bold uppercase tracking-wide">Finance Manager</span>
                </div>
                
                <div className="h-9 w-9 rounded-full bg-gradient-to-tr from-blue-500 to-purple-500 flex items-center justify-center text-white font-semibold text-xs shadow-sm border-2 border-white ring-1 ring-slate-100">
                  AL
                </div>
            </div>

            {/* Logout Button */}
            <button onClick={onLogout} className="text-slate-400 hover:text-red-500 ml-1 p-2 hover:bg-slate-100 rounded-full transition-colors" title="Sign Out">
                <LogOut className="w-5 h-5" />
            </button>

            {/* User Profile Popover */}
            {isProfileOpen && (
                <div className="absolute top-full right-0 mt-2 w-72 bg-white rounded-xl shadow-xl border border-slate-100 overflow-hidden animate-in fade-in zoom-in-95 duration-200 z-50">
                    <div className="p-5 border-b border-slate-100 bg-slate-50/50">
                        <div className="flex items-center mb-3">
                            <div className="h-12 w-12 rounded-full bg-gradient-to-tr from-blue-500 to-purple-500 flex items-center justify-center text-white font-bold text-lg shadow-md">
                                AL
                            </div>
                            <div className="ml-3">
                                <h3 className="font-bold text-slate-900">Alice L.</h3>
                                <p className="text-xs text-slate-500 font-medium">alice@acmecorp.com</p>
                            </div>
                        </div>
                        <div className="bg-white p-2 rounded-lg border border-slate-200 flex items-center gap-2">
                            <div className="p-1.5 bg-blue-50 rounded-md">
                                <Building className="w-4 h-4 text-blue-600" />
                            </div>
                            <div>
                                <p className="text-[10px] text-slate-400 uppercase font-bold">Organization</p>
                                <p className="text-sm font-semibold text-slate-800">Acme Corp</p>
                            </div>
                        </div>
                    </div>
                    <div className="p-2">
                        <button className="w-full flex items-center px-4 py-3 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 rounded-lg transition-colors">
                            <Briefcase className="w-4 h-4 mr-3 text-slate-400" />
                            Role: Finance Manager
                        </button>
                        <button className="w-full flex items-center px-4 py-3 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 rounded-lg transition-colors">
                            <Lock className="w-4 h-4 mr-3 text-slate-400" />
                            Change Password
                        </button>
                    </div>
                </div>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
};
