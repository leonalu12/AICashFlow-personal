
import React, { useState } from 'react';
import { Bell, Calendar as CalendarIcon, FileText, PieChart, Users, Briefcase, ChevronRight, ArrowRight, ArrowUpRight, ArrowDownLeft } from 'lucide-react';
import { Contract, ContractStatus } from '../types';
import { ContractDetailModal } from '../components/ContractDetailModal';

interface HomePageProps {
  onNavigate: (view: string) => void;
  contracts: Contract[];
  onOpenContract: (id: string) => void;
  onUpdateContract: (contract: Contract) => void;
  onDeleteContract: (id: string) => void;
}

export const HomePage: React.FC<HomePageProps> = ({ onNavigate, contracts, onOpenContract, onUpdateContract, onDeleteContract }) => {
  const [selectedDate, setSelectedDate] = useState<number | null>(null);
  const [selectedContract, setSelectedContract] = useState<Contract | null>(null);

  // Calculate Totals
  const pendingContracts = contracts.filter(c => c.status !== ContractStatus.PAID && !c.archived);
  
  const payableItems = pendingContracts.filter(c => c.type === 'payable');
  const receivableItems = pendingContracts.filter(c => c.type === 'receivable');

  const totalPayable = payableItems.reduce((acc, c) => acc + c.amount, 0);
  const totalReceivable = receivableItems.reduce((acc, c) => acc + c.amount, 0);

  const payableCount = payableItems.length;
  const receivableCount = receivableItems.length;

  // Calendar Logic
  const currentYear = 2025;
  const currentMonth = 10; // 0-indexed, Nov is 10
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const today = 28; // Mock today as Nov 28

  const getContractsForDate = (day: number) => {
      const dateStr = `${currentYear}-${(currentMonth + 1).toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;
      return contracts.filter(c => c.dueDate === dateStr && c.status !== ContractStatus.PAID);
  };

  const eventsOnSelectedDate = selectedDate ? getContractsForDate(selectedDate) : [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-in fade-in duration-500">
      {/* Top Section: Notifications & Calendar */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-stretch">
        
        {/* Notifications Panel */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 flex flex-col overflow-hidden h-[450px]">
          <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50 shrink-0">
            <div className="flex items-center gap-2">
              <div className="bg-slate-900 p-2 rounded-lg">
                 <Bell className="w-5 h-5 text-white" />
              </div>
              <h2 className="text-lg font-bold text-slate-900">Financial Notifications</h2>
            </div>
          </div>
          
          <div className="p-6 flex-1 flex flex-col gap-6 overflow-hidden">
             {/* Summary Cards */}
             <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 shrink-0">
                 <div className="p-4 rounded-xl bg-red-50 border border-red-100 flex flex-col justify-between hover:shadow-sm transition-all">
                     <div className="flex justify-between items-start mb-2">
                         <p className="text-sm font-medium text-red-600">Total Payable</p>
                         <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center shadow-sm">
                             <ArrowUpRight className="w-4 h-4 text-red-500" />
                         </div>
                     </div>
                     <div>
                         <p className="text-2xl font-bold text-slate-900">${totalPayable.toLocaleString()}</p>
                         <p className="text-xs text-red-600 font-medium mt-1">{payableCount} deals pending</p>
                     </div>
                 </div>
                 <div className="p-4 rounded-xl bg-green-50 border border-green-100 flex flex-col justify-between hover:shadow-sm transition-all">
                     <div className="flex justify-between items-start mb-2">
                         <p className="text-sm font-medium text-green-600">Total Receivable</p>
                         <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center shadow-sm">
                             <ArrowDownLeft className="w-4 h-4 text-green-500" />
                         </div>
                     </div>
                     <div>
                         <p className="text-2xl font-bold text-slate-900">${totalReceivable.toLocaleString()}</p>
                         <p className="text-xs text-green-600 font-medium mt-1">{receivableCount} deals pending</p>
                     </div>
                 </div>
             </div>

             {/* Permanent Detailed List filling remaining space */}
             <div className="flex-1 border-t border-slate-100 pt-4 flex flex-col min-h-0">
                 <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 shrink-0">Pending Items List</h3>
                 <div className="overflow-y-auto flex-1 pr-2 space-y-2 scrollbar-thin scrollbar-thumb-slate-200 scrollbar-track-transparent">
                     {pendingContracts.length === 0 && (
                        <div className="h-full flex flex-col items-center justify-center text-slate-400">
                            <p className="text-sm">No pending payments.</p>
                        </div>
                     )}
                     {pendingContracts.map((contract) => (
                         <div 
                            key={contract.id} 
                            onClick={() => setSelectedContract(contract)}
                            className="flex items-center justify-between p-3 bg-white border border-slate-100 hover:bg-slate-50 hover:border-blue-100 rounded-xl cursor-pointer group transition-all"
                         >
                             <div className="flex items-center gap-3 overflow-hidden">
                                 <div className={`w-2 h-2 rounded-full shrink-0 ${contract.type === 'payable' ? 'bg-red-500' : 'bg-green-500'}`}></div>
                                 <div className="truncate">
                                     <p className="text-sm font-medium text-slate-900 group-hover:text-blue-600 truncate">{contract.clientName}</p>
                                     <p className="text-xs text-slate-500">Due: {contract.dueDate}</p>
                                 </div>
                             </div>
                             <div className="text-right shrink-0 ml-2">
                                 <p className={`text-sm font-bold ${contract.type === 'payable' ? 'text-red-600' : 'text-green-600'}`}>
                                     {contract.type === 'payable' ? '-' : '+'}${contract.amount.toLocaleString()}
                                 </p>
                                 <div className="flex items-center justify-end text-[10px] text-blue-600 opacity-0 group-hover:opacity-100 transition-opacity">
                                     View <ChevronRight className="w-3 h-3 ml-0.5" />
                                 </div>
                             </div>
                         </div>
                     ))}
                 </div>
             </div>
          </div>
        </div>

        {/* Calendar Panel */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 flex flex-col overflow-hidden h-[450px]">
           <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50 shrink-0">
            <div className="flex items-center gap-2">
              <div className="bg-purple-100 p-2 rounded-lg">
                 <CalendarIcon className="w-5 h-5 text-purple-600" />
              </div>
              <h2 className="text-lg font-bold text-slate-900">Calendar</h2>
            </div>
            <span className="text-sm font-medium text-slate-500 bg-white px-3 py-1 rounded-full border border-slate-200 shadow-sm">
                November 2025
            </span>
          </div>
          <div className="flex-1 p-6 flex flex-col min-h-0">
             {/* Calendar Grid Header */}
             <div className="grid grid-cols-7 text-center mb-2 shrink-0">
                {['S','M','T','W','T','F','S'].map(d => (
                    <div key={d} className="text-xs font-bold text-slate-400 uppercase">{d}</div>
                ))}
             </div>
             {/* Calendar Days */}
             <div className="grid grid-cols-7 gap-2 shrink-0">
                {Array.from({length: daysInMonth}).map((_, i) => {
                    const day = i + 1;
                    const isToday = day === today;
                    const dayContracts = getContractsForDate(day);
                    const hasPayable = dayContracts.some(c => c.type === 'payable');
                    const hasReceivable = dayContracts.some(c => c.type === 'receivable');
                    const hasBoth = hasPayable && hasReceivable;
                    const hasEvent = hasPayable || hasReceivable;
                    const isSelected = selectedDate === day;

                    return (
                        <div
                            key={i}
                            onClick={() => setSelectedDate(day)}
                            className={`
                                relative h-8 rounded-lg flex items-center justify-center text-sm font-medium transition-all cursor-pointer
                                ${isSelected ? 'bg-blue-600 text-white ring-2 ring-blue-200' : isToday ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'}
                                ${hasEvent && !isToday && !isSelected ? 'bg-blue-50 text-blue-700 font-bold' : ''}
                            `}
                        >
                            {day}
                            {/* Payment indicators */}
                            {hasBoth ? (
                                <div className="absolute bottom-0.5 flex gap-0.5">
                                    <div className={`w-1 h-1 rounded-full ${isSelected || isToday ? 'bg-white' : 'bg-red-500'}`}></div>
                                    <div className={`w-1 h-1 rounded-full ${isSelected || isToday ? 'bg-white' : 'bg-green-500'}`}></div>
                                </div>
                            ) : hasPayable ? (
                                <div className={`absolute bottom-0.5 w-1 h-1 rounded-full ${isSelected || isToday ? 'bg-white' : 'bg-red-500'}`}></div>
                            ) : hasReceivable ? (
                                <div className={`absolute bottom-0.5 w-1 h-1 rounded-full ${isSelected || isToday ? 'bg-white' : 'bg-green-500'}`}></div>
                            ) : null}
                        </div>
                    );
                })}
             </div>
             
             {/* Legend / Footer - Fills remaining space */}
             <div className="mt-4 pt-4 border-t border-slate-100 flex-1 flex flex-col min-h-0">
                 {selectedDate ? (
                     <div className="flex flex-col h-full">
                         <div className="flex items-center justify-between mb-3 shrink-0">
                            <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Events for Nov {selectedDate}</h4>
                            {eventsOnSelectedDate.length > 0 && (
                                <span className="text-xs text-slate-600">
                                    {eventsOnSelectedDate.length} payment{eventsOnSelectedDate.length !== 1 ? 's' : ''} due
                                </span>
                            )}
                        </div>
                         <div className="overflow-y-auto flex-1 space-y-2 scrollbar-thin scrollbar-thumb-slate-200 min-h-[60px]">
                             {eventsOnSelectedDate.length > 0 ? eventsOnSelectedDate.map(c => (
                                 <div
                                    key={c.id}
                                    onClick={() => setSelectedContract(c)}
                                    className="flex items-center justify-between gap-2 p-3 bg-slate-50 rounded-lg border border-slate-100 cursor-pointer hover:bg-slate-100 transition-colors min-h-[56px]"
                                 >
                                     <span className="text-sm text-slate-800 truncate flex-1">{c.clientName}</span>
                                     <span className={`text-sm font-bold whitespace-nowrap ${c.type === 'payable' ? 'text-red-600' : 'text-green-600'}`}>
                                         {c.type === 'payable' ? '-' : '+'}${c.amount.toLocaleString()}
                                     </span>
                                 </div>
                             )) : (
                                 <div className="h-20 flex items-center justify-center text-slate-400 text-sm italic bg-slate-50 rounded-lg border border-dashed border-slate-200">
                                     No payments due on this date.
                                 </div>
                             )}
                         </div>
                     </div>
                 ) : (
                     <div className="flex flex-col gap-2 text-xs text-slate-500 mt-auto">
                        <div className="flex items-center gap-3">
                            <div className="flex items-center"><div className="w-2 h-2 rounded-full bg-slate-900 mr-1.5"></div> Today</div>
                            <div className="flex items-center"><div className="w-2 h-2 rounded-full bg-red-500 mr-1.5"></div> Pay Out</div>
                            <div className="flex items-center"><div className="w-2 h-2 rounded-full bg-green-500 mr-1.5"></div> Receive</div>
                        </div>
                        <span className="italic text-slate-400">Click a date to view details</span>
                     </div>
                 )}
             </div>
          </div>
        </div>
      </div>

      {/* Bottom Section: Quick Access Cards */}
      <div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">

            {/* Cash Flow Card */}
            <div
              onClick={() => onNavigate('cashflow')}
              className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 hover:shadow-lg hover:border-green-200 hover:-translate-y-1 transition-all cursor-pointer group"
            >
               <div className="flex justify-between items-start mb-4">
                   <div className="w-12 h-12 bg-green-100 text-green-600 rounded-2xl flex items-center justify-center group-hover:bg-green-600 group-hover:text-white transition-colors">
                     <PieChart className="w-6 h-6" />
                   </div>
                   <div className="bg-slate-100 rounded-full p-1 group-hover:bg-green-50">
                       <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-green-600 transition-colors" />
                   </div>
               </div>
               <h3 className="text-lg font-bold text-slate-900">Cash Flow</h3>
               <p className="text-sm text-slate-500 mt-2">View financial health, charts, expense breakdowns.</p>
            </div>

            {/* Contract Card */}
            <div
              onClick={() => onNavigate('contracts')}
              className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 hover:shadow-lg hover:border-blue-200 hover:-translate-y-1 transition-all cursor-pointer group"
            >
               <div className="flex justify-between items-start mb-4">
                   <div className="w-12 h-12 bg-blue-100 text-blue-600 rounded-2xl flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-colors">
                     <FileText className="w-6 h-6" />
                   </div>
                   <div className="bg-slate-100 rounded-full p-1 group-hover:bg-blue-50">
                       <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 transition-colors" />
                   </div>
               </div>
               <h3 className="text-lg font-bold text-slate-900">Contracts</h3>
               <p className="text-sm text-slate-500 mt-2">Manage your agreements, upload new files, and track status.</p>
            </div>

            {/* Customers Card */}
            <div
              onClick={() => onNavigate('customers')}
              className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 hover:shadow-lg hover:border-purple-200 hover:-translate-y-1 transition-all cursor-pointer group"
            >
               <div className="flex justify-between items-start mb-4">
                   <div className="w-12 h-12 bg-purple-100 text-purple-600 rounded-2xl flex items-center justify-center group-hover:bg-purple-600 group-hover:text-white transition-colors">
                     <Users className="w-6 h-6" />
                   </div>
                   <div className="bg-slate-100 rounded-full p-1 group-hover:bg-purple-50">
                       <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-purple-600 transition-colors" />
                   </div>
               </div>
               <h3 className="text-lg font-bold text-slate-900">Customers</h3>
               <p className="text-sm text-slate-500 mt-2">Customer database, IDP matching, and contact info.</p>
            </div>

            {/* Projects Card */}
            <div
              onClick={() => onNavigate('projects')}
              className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 hover:shadow-lg hover:border-orange-200 hover:-translate-y-1 transition-all cursor-pointer group"
            >
               <div className="flex justify-between items-start mb-4">
                   <div className="w-12 h-12 bg-orange-100 text-orange-600 rounded-2xl flex items-center justify-center group-hover:bg-orange-600 group-hover:text-white transition-colors">
                     <Briefcase className="w-6 h-6" />
                   </div>
                   <div className="bg-slate-100 rounded-full p-1 group-hover:bg-orange-50">
                       <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-orange-600 transition-colors" />
                   </div>
               </div>
               <h3 className="text-lg font-bold text-slate-900">Projects</h3>
               <p className="text-sm text-slate-500 mt-2">Track project entities, revenue, and tax details.</p>
            </div>

          </div>
      </div>

      {/* Contract Detail Modal */}
      {selectedContract && (
        <ContractDetailModal
          contract={selectedContract}
          onClose={() => setSelectedContract(null)}
          onUpdate={(updatedContract: Contract) => {
            onUpdateContract(updatedContract);
            setSelectedContract(updatedContract);
          }}
          onDelete={onDeleteContract}
        />
      )}
    </div>
  );
}
