
import React, { useState, useRef, useEffect } from 'react';
import { Users, LogOut, FileText, Briefcase, LayoutDashboard, Home, Lock } from 'lucide-react';
import { ChangePasswordModal } from './ChangePasswordModal';

export type Theme = 'light' | 'dark';

interface NavbarProps {
  currentView: string;
  setCurrentView: (view: string) => void;
  onLogout: () => void;
  theme: Theme;
  toggleTheme: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ currentView, setCurrentView, onLogout, theme }) => {
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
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

  const isDark = theme === 'dark';
  const navItems = [
    { id: 'home', icon: Home, label: 'Home' },
    { id: 'cashflow', icon: LayoutDashboard, label: 'Cash Flow' },
    { id: 'contracts', icon: FileText, label: 'Contracts' },
    { id: 'customers', icon: Users, label: 'Customers' },
    { id: 'projects', icon: Briefcase, label: 'Projects' },
  ];

  return (
    <nav className={`sticky top-0 z-50 h-20 transition-all duration-300 ${isDark ? 'bg-[#0a0a0a] border-b border-[#333]' : 'bg-white border-b-4 border-black'}`}>
      <div className="w-full h-full px-8">
        <div className="flex items-center justify-between h-full">

          {/* Brand - Far Left */}
          <div className="flex-shrink-0 flex items-center cursor-pointer group select-none pr-8" onClick={() => setCurrentView('home')}>
            <span className="text-4xl font-black text-[#ccff00] mr-1 transition-transform group-hover:-rotate-12 inline-block">¥</span>
            <span className={`text-2xl lg:text-3xl font-black tracking-tighter uppercase italic ${isDark ? 'text-white' : 'text-black'}`}>
              AI.CASHFLOW
            </span>
          </div>

          {/* Navigation - Evenly Occupy Middle Space */}
          <div className="hidden md:flex flex-1 items-center justify-evenly h-full px-4">
            {navItems.map((item) => {
              const isActive = currentView.includes(item.id);
              return (
                <button
                  key={item.id}
                  onClick={() => setCurrentView(item.id)}
                  className={`
                                px-4 py-1 text-lg lg:text-xl font-black uppercase tracking-tighter italic transition-all duration-200 transform whitespace-nowrap
                                ${isActive
                      ? 'bg-[#ccff00] text-black -skew-x-6'
                      : (isDark ? 'text-white hover:text-[#ccff00]' : 'text-black hover:bg-black hover:text-[#ccff00] hover:-skew-x-6')
                    }
                            `}
                >
                  <span className={isActive ? 'skew-x-6 inline-block' : 'inline-block transition-transform group-hover:skew-x-6'}>
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Right Side Utilities - Far Right */}
          <div className="flex-shrink-0 flex items-center gap-6 pl-8" ref={profileRef}>

            {/* User Role Display */}
            <div className={`hidden xl:block text-l font-black font-mono tracking-widest uppercase ${isDark ? 'text-[#666]' : 'text-slate-500'}`}>
              FINANCE MANAGER
            </div>

            {/* Profile Trigger */}
            <div
              onClick={() => setIsProfileOpen(!isProfileOpen)}
              className={`flex items-center cursor-pointer transition-all hover:scale-105 active:scale-95`}
            >
              <div className={`h-10 w-10 flex items-center justify-center font-black text-lg border-2 ${isDark ? 'bg-[#222] text-[#ccff00] border-[#333]' : 'bg-black text-white border-black hover:bg-[#ccff00] hover:text-black transition-colors'}`}>
                AL
              </div>
            </div>

            {/* Brutalist Profile Dropdown */}
            {isProfileOpen && (
              <div className={`absolute top-full right-4 mt-0 w-80 border-x-2 border-b-2 border-black z-50 animate-in fade-in slide-in-from-top-2 duration-200 ${isDark ? 'bg-[#111] border-[#333] shadow-none' : 'bg-white shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]'}`}>

                {/* Header */}
                <div className={`p-6 border-b-2 ${isDark ? 'border-[#333] bg-[#0a0a0a]' : 'border-black bg-[#f0f0f0]'}`}>
                  <div className="flex items-center gap-4">
                    <div className={`h-12 w-12 flex items-center justify-center font-black text-xl border-2 ${isDark ? 'bg-[#ccff00] text-black border-transparent' : 'bg-black text-[#ccff00] border-black'}`}>
                      AL
                    </div>
                    <div>
                      <h3 className={`font-black uppercase italic tracking-tighter text-lg ${isDark ? 'text-white' : 'text-black'}`}>Alice L.</h3>
                      <p className={`text-xs font-mono font-bold ${isDark ? 'text-[#666]' : 'text-slate-500'}`}>alice@acmecorp.com</p>
                    </div>
                  </div>
                </div>

                {/* Menu Items */}
                <div className="p-0">
                  <div className={`px-6 py-4 border-b-2 ${isDark ? 'border-[#333] bg-[#1a1a1a]' : 'border-black bg-slate-50'} flex items-center justify-between group cursor-default`}>
                    <div className="flex items-center gap-3">
                      <Briefcase className={`w-5 h-5 ${isDark ? 'text-[#ccff00]' : 'text-black'}`} />
                      <span className={`text-sm font-black uppercase tracking-wider ${isDark ? 'text-white' : 'text-black'}`}>Role</span>
                    </div>
                    <span className={`text-xs font-mono font-bold px-2 py-1 ${isDark ? 'bg-[#ccff00] text-black' : 'bg-black text-white'}`}>FINANCE_MGR</span>
                  </div>

                  <button 
                    onClick={() => {
                      setIsChangePasswordOpen(true);
                      setIsProfileOpen(false);
                    }}
                    className={`w-full flex items-center px-6 py-4 text-sm font-bold uppercase tracking-wider transition-all hover:pl-8 ${isDark ? 'text-white hover:bg-[#222]' : 'text-black hover:bg-[#ccff00] hover:text-black'}`}
                  >
                    <Lock className="w-5 h-5 mr-3" />
                    Change Password
                  </button>

                  <div className={`border-t-2 ${isDark ? 'border-[#333]' : 'border-black'}`}></div>

                  <button
                    onClick={onLogout}
                    className={`w-full flex items-center px-6 py-5 text-sm font-black uppercase tracking-wider transition-all hover:pl-8 ${isDark ? 'text-red-400 hover:bg-red-900/20' : 'text-red-600 hover:bg-red-50'}`}
                  >
                    <LogOut className="w-5 h-5 mr-3" />
                    Sign Out
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Change Password Modal */}
      <ChangePasswordModal
        isOpen={isChangePasswordOpen}
        onClose={() => setIsChangePasswordOpen(false)}
        theme={theme}
      />
    </nav>
  );
};
