import React from 'react';
import { ArrowUpRight, AlertCircle, Users, Upload, FileText, DollarSign, Check, Clock, PieChart as PieIcon, ArrowRight } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { CASH_FLOW_DATA, EXPENSE_DATA } from '../constants';
import { ContractStatus, RiskLevel, Contract, Customer } from '../types';

interface DashboardPageProps {
  contracts: Contract[];
  customers: Customer[];
  setContracts: React.Dispatch<React.SetStateAction<Contract[]>>;
  onNavigate: (view: string) => void;
}

const formatCurrency = (val: number) => `$${val.toLocaleString()}`;

export const DashboardPage: React.FC<DashboardPageProps> = ({ contracts, customers, setContracts, onNavigate }) => {
  const overdueAmount = contracts
    .filter(c => c.status === ContractStatus.OVERDUE)
    .reduce((sum, c) => sum + c.amount, 0);

  const highRiskCount = customers.filter(c => c.riskLevel === RiskLevel.HIGH).length;
  const currentMonthIncome = 125000; // Mock for display

  const handleMarkPaid = (id: string) => {
    setContracts(prev => prev.map(c => 
      c.id === id 
        ? { ...c, status: ContractStatus.PAID, paidDate: new Date().toISOString().split('T')[0] } 
        : c
    ));
  };

  const isDueSoon = (dateStr: string) => {
    const today = new Date();
    const due = new Date(dateStr);
    const diffTime = due.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays >= 0 && diffDays <= 7;
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Cash Flow</h1>
          <p className="text-slate-500">Real-time overview of your financial health.</p>
        </div>
        <div className="flex space-x-3">
          <button 
            onClick={() => onNavigate('analysis')}
            className="inline-flex items-center px-4 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-sm font-medium rounded-lg transition-colors shadow-sm"
          >
            <PieIcon className="w-4 h-4 mr-2" />
            View Analysis
          </button>
          <button 
            onClick={() => onNavigate('contracts-upload')}
            className="inline-flex items-center px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition-colors shadow-sm"
          >
            <Upload className="w-4 h-4 mr-2" />
            Upload Contract
          </button>
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Income Card */}
        <div className="bg-white p-6 rounded-xl shadow-[0_2px_10px_-3px_rgba(6,81,237,0.1)] border border-slate-100">
          <div className="flex items-center justify-between mb-4">
            <span className="text-slate-500 font-medium text-sm">Expected Income (Nov)</span>
            <div className="p-2 bg-green-50 rounded-lg">
              <DollarSign className="w-5 h-5 text-green-600" />
            </div>
          </div>
          <div className="flex items-baseline gap-3">
            <span className="text-3xl font-bold text-slate-900">{formatCurrency(currentMonthIncome)}</span>
            <span className="flex items-center text-sm font-semibold text-green-600 bg-green-50 px-2 py-0.5 rounded-full">
              <ArrowUpRight className="w-3 h-3 mr-1" />
              17.9%
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-2">vs last month</p>
        </div>

        {/* Overdue Card */}
        <div className="bg-white p-6 rounded-xl shadow-[0_2px_10px_-3px_rgba(6,81,237,0.1)] border border-slate-100">
           <div className="flex items-center justify-between mb-4">
            <span className="text-slate-500 font-medium text-sm">Overdue Payments</span>
            <div className="p-2 bg-red-50 rounded-lg">
              <AlertCircle className="w-5 h-5 text-red-600" />
            </div>
          </div>
          <div className="flex items-baseline gap-3">
            <span className="text-3xl font-bold text-slate-900">{formatCurrency(overdueAmount)}</span>
            {overdueAmount > 0 ? (
               <span className="text-sm font-medium text-red-600">Action needed</span>
            ) : (
                <span className="text-sm font-medium text-green-600">All good</span>
            )}
          </div>
          <p className="text-xs text-slate-400 mt-2">{contracts.filter(c => c.status === ContractStatus.OVERDUE).length} invoices overdue</p>
        </div>

        {/* High Risk Customers Card */}
        <div 
            onClick={() => onNavigate('customers')}
            className="bg-white p-6 rounded-xl shadow-[0_2px_10px_-3px_rgba(6,81,237,0.1)] border border-slate-100 group cursor-pointer hover:border-blue-200 transition-all"
        >
           <div className="flex items-center justify-between mb-4">
            <span className="text-slate-500 font-medium text-sm">High Risk Customers</span>
            <div className="p-2 bg-orange-50 rounded-lg">
              <Users className="w-5 h-5 text-orange-600" />
            </div>
          </div>
          <div className="flex items-baseline gap-3">
            <span className="text-3xl font-bold text-slate-900">{highRiskCount}</span>
            <span className="text-xs text-slate-500 bg-slate-100 px-2 py-1 rounded">Risk Score &lt; 40</span>
          </div>
           <p className="text-xs text-blue-600 mt-2 group-hover:underline">View details &rarr;</p>
        </div>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Cash Flow Bar Chart */}
        <div className="lg:col-span-2 bg-white p-6 rounded-xl shadow-[0_2px_10px_-3px_rgba(6,81,237,0.1)] border border-slate-100">
          <h3 className="text-lg font-bold text-slate-800 mb-6">Projected Cash Flow</h3>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={CASH_FLOW_DATA} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} tickFormatter={(val) => `$${val/1000}k`} />
                <Tooltip
                  cursor={{ fill: '#f8fafc' }}
                  contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                  formatter={(value: number) => [formatCurrency(value), '']}
                />
                <Bar dataKey="expected" fill="#3b82f6" radius={[4, 4, 0, 0]} barSize={32} />
                <Bar dataKey="actual" fill="#10b981" radius={[4, 4, 0, 0]} barSize={32} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Expenses Donut Chart */}
        <div className="bg-white p-6 rounded-xl shadow-[0_2px_10px_-3px_rgba(6,81,237,0.1)] border border-slate-100 flex flex-col group cursor-pointer hover:border-blue-300 transition-all" onClick={() => onNavigate('analysis')}>
          <div className="flex justify-between items-center mb-4">
             <h3 className="text-lg font-bold text-slate-800">Expenses Breakdown</h3>
             <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600" />
          </div>
          
          <div className="flex-1 min-h-[200px] relative">
             <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={EXPENSE_DATA as any}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {EXPENSE_DATA.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip formatter={(val: number) => `${val}%`} />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex items-center justify-center flex-col pointer-events-none">
                <span className="text-2xl font-bold text-slate-800">$64k</span>
                <span className="text-xs text-slate-500">Total</span>
            </div>
          </div>
          <div className="space-y-3 mt-4">
              {EXPENSE_DATA.slice(0, 3).map((item, i) => (
                  <div key={i} className="flex justify-between items-center text-sm">
                      <div className="flex items-center">
                          <div className="w-3 h-3 rounded-full mr-2" style={{ backgroundColor: item.color }}></div>
                          <span className="text-slate-600">{item.name}</span>
                      </div>
                      <span className="font-medium text-slate-900">{item.value}%</span>
                  </div>
              ))}
          </div>
        </div>
      </div>

      {/* Recent Activity Table */}
      <div className="bg-white rounded-xl shadow-[0_2px_10px_-3px_rgba(6,81,237,0.1)] border border-slate-100 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center">
          <h3 className="text-lg font-bold text-slate-800">Recent Contracts</h3>
          <button onClick={() => onNavigate('contracts')} className="text-sm text-blue-600 font-medium hover:underline">View all</button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-500 font-medium">
              <tr>
                <th className="px-6 py-3">Client</th>
                <th className="px-6 py-3">Amount</th>
                <th className="px-6 py-3">Due Date</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {contracts.slice(0, 5).map((contract) => {
                const dueSoon = isDueSoon(contract.dueDate) && contract.status !== ContractStatus.PAID;
                
                return (
                  <tr key={contract.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-6 py-4 font-medium text-slate-900 flex items-center gap-2">
                      <FileText className="w-4 h-4 text-slate-400" />
                      {contract.clientName}
                    </td>
                    <td className="px-6 py-4">{formatCurrency(contract.amount)}</td>
                    <td className="px-6 py-4">
                      <div className="flex items-center">
                        <span className="text-slate-600 mr-2">{contract.dueDate}</span>
                        {dueSoon && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-orange-100 text-orange-700">
                             <Clock className="w-3 h-3 mr-1" /> Due Soon
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium
                        ${contract.status === ContractStatus.PAID ? 'bg-green-100 text-green-800' :
                          contract.status === ContractStatus.OVERDUE ? 'bg-red-100 text-red-800' :
                          'bg-yellow-100 text-yellow-800'}`}>
                        {contract.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                       {contract.status === ContractStatus.PAID ? (
                           <span className="text-green-600 text-xs font-medium flex items-center justify-end">
                               <Check className="w-3 h-3 mr-1" /> Paid
                           </span>
                       ) : (
                          <button 
                            onClick={() => handleMarkPaid(contract.id)}
                            className="text-white bg-blue-600 hover:bg-blue-700 px-3 py-1 rounded-md text-xs font-medium transition-colors inline-flex items-center"
                          >
                             <Check className="w-3 h-3 mr-1" /> Mark Paid
                          </button>
                       )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};