
import React, { useState, useEffect } from 'react';
import { Search, Filter, ArrowUpDown, Plus } from 'lucide-react';
import { Contract, ContractStatus } from '../types';
import { ContractDetailModal } from '../components/ContractDetailModal';

interface ContractListPageProps {
  contracts: Contract[];
  setContracts: React.Dispatch<React.SetStateAction<Contract[]>>;
  onNavigate: (view: string) => void;
  initialSelectedId?: string | null;
  onClearSelectedId?: () => void;
}

export const ContractListPage: React.FC<ContractListPageProps> = ({ contracts, setContracts, onNavigate, initialSelectedId, onClearSelectedId }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [typeFilter, setTypeFilter] = useState<'all' | 'payable' | 'receivable'>('all');
  const [sortBy, setSortBy] = useState<'date' | 'amount' | 'client'>('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [selectedContract, setSelectedContract] = useState<Contract | null>(null);

  // Effect to handle opening a specific contract if passed via props
  useEffect(() => {
    if (initialSelectedId) {
        const found = contracts.find(c => c.id === initialSelectedId);
        if (found) {
            setSelectedContract(found);
        }
        // Clear the prop so it doesn't re-trigger if we close and re-open this view
        if (onClearSelectedId) {
            // Small timeout to allow state to settle? No, usually fine. 
            // But we don't want to immediately clear it if it causes loop. 
            // Actually we just want to consume it once.
            // We'll handle the clearing in the parent or via the onClose of modal.
        }
    }
  }, [initialSelectedId, contracts]);

  const handleCloseModal = () => {
      setSelectedContract(null);
      if (onClearSelectedId) onClearSelectedId();
  };

  const filteredContracts = contracts
    .filter(c => !c.archived) // Filter out archived
    .filter(c => {
      const matchSearch = c.clientName.toLowerCase().includes(searchTerm.toLowerCase()) || c.contractNumber.toLowerCase().includes(searchTerm.toLowerCase());
      const matchFilter = statusFilter === 'All' || c.status === statusFilter;
      const matchType = typeFilter === 'all' || c.type === typeFilter;
      return matchSearch && matchFilter && matchType;
    })
    .sort((a, b) => {
        let cmp = 0;
        if (sortBy === 'date') cmp = new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
        if (sortBy === 'amount') cmp = a.amount - b.amount;
        if (sortBy === 'client') cmp = a.clientName.localeCompare(b.clientName);
        return sortOrder === 'asc' ? cmp : -cmp;
    });

  const handleUpdateContract = (updated: Contract) => {
      setContracts(prev => prev.map(c => c.id === updated.id ? updated : c));
      setSelectedContract(updated);
  };

  const handleDeleteContract = (id: string) => {
      setContracts(prev => prev.filter(c => c.id !== id));
  };

  const toggleSort = (field: 'date' | 'amount' | 'client') => {
      if (sortBy === field) {
          setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
      } else {
          setSortBy(field);
          setSortOrder('desc');
      }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 gap-4">
        <div>
            <h1 className="text-2xl font-bold text-slate-900">Contracts</h1>
            <p className="text-slate-500">Manage all your contracts and invoices.</p>
        </div>
        <button
            onClick={() => onNavigate('contracts-upload')}
            className="flex items-center gap-2 px-6 py-2.5 bg-slate-900 text-white rounded-lg hover:bg-slate-800 font-medium shadow-md transition-all"
        >
            <Plus className="w-4 h-4" /> New Contract
        </button>
      </div>

      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm mb-6 flex flex-col lg:flex-row gap-4">
          <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
              <input
                type="text"
                placeholder="Search by client or contract number..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 rounded-lg border border-slate-200 focus:ring-2 focus:ring-blue-500 outline-none transition-all"
              />
          </div>
          <div className="flex gap-2 overflow-x-auto pb-2 lg:pb-0">
             <div className="flex items-center px-3 py-2 border border-slate-200 rounded-lg bg-white shrink-0">
                <Filter className="w-4 h-4 text-slate-400 mr-2" />
                <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="bg-transparent outline-none text-sm text-slate-700 cursor-pointer"
                >
                    <option value="All">All Status</option>
                    <option value={ContractStatus.PENDING}>Pending</option>
                    <option value={ContractStatus.PARTIAL}>Partial</option>
                    <option value={ContractStatus.OVERDUE}>Overdue</option>
                    <option value={ContractStatus.DISPUTE}>Dispute</option>
                    <option value={ContractStatus.PAID}>Paid</option>
                </select>
             </div>

             {/* Type Filter Buttons */}
             <div className="flex bg-slate-100 rounded-lg p-1 shrink-0">
                 <button
                    onClick={() => setTypeFilter('all')}
                    className={`px-3 py-1.5 rounded-md text-sm font-medium transition-all ${typeFilter === 'all' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-500 hover:text-slate-700'}`}
                 >
                     All
                 </button>
                 <button
                    onClick={() => setTypeFilter('receivable')}
                    className={`px-3 py-1.5 rounded-md text-sm font-medium transition-all ${typeFilter === 'receivable' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-500 hover:text-slate-700'}`}
                 >
                     Receivable
                 </button>
                 <button
                    onClick={() => setTypeFilter('payable')}
                    className={`px-3 py-1.5 rounded-md text-sm font-medium transition-all ${typeFilter === 'payable' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-500 hover:text-slate-700'}`}
                 >
                     Payable
                 </button>
             </div>

             {/* Sort Buttons */}
             <div className="flex bg-slate-100 rounded-lg p-1 shrink-0">
                 <button 
                    onClick={() => toggleSort('date')}
                    className={`px-3 py-1.5 rounded-md text-sm font-medium transition-all flex items-center ${sortBy === 'date' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-500 hover:text-slate-700'}`}
                 >
                     Date
                     {sortBy === 'date' && <ArrowUpDown className="w-3 h-3 ml-1" />}
                 </button>
                 <button 
                    onClick={() => toggleSort('amount')}
                    className={`px-3 py-1.5 rounded-md text-sm font-medium transition-all flex items-center ${sortBy === 'amount' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-500 hover:text-slate-700'}`}
                 >
                     Amount
                     {sortBy === 'amount' && <ArrowUpDown className="w-3 h-3 ml-1" />}
                 </button>
             </div>
          </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-slate-500 font-medium border-b border-slate-200">
                <tr>
                    <th className="px-6 py-4">Contract Number</th>
                    <th className="px-6 py-4">Client</th>
                    <th className="px-6 py-4">Amount</th>
                    <th className="px-6 py-4">Due Date</th>
                    <th className="px-6 py-4">Status</th>
                </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                    {filteredContracts.map(contract => (
                        <tr 
                            key={contract.id} 
                            onClick={() => setSelectedContract(contract)}
                            className="hover:bg-blue-50/50 cursor-pointer transition-colors group"
                        >
                            <td className="px-6 py-4 font-medium text-slate-900 group-hover:text-blue-700 transition-colors">{contract.contractNumber}</td>
                            <td className="px-6 py-4">{contract.clientName}</td>
                            <td className="px-6 py-4 font-medium text-slate-700">
                                {contract.type === 'receivable' ? '+' : '-'}${contract.amount.toLocaleString()}
                            </td>
                            <td className="px-6 py-4 text-slate-600">{contract.dueDate}</td>
                            <td className="px-6 py-4">
                                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border
                                    ${contract.status === ContractStatus.PAID ? 'bg-green-50 text-green-700 border-green-200' :
                                    contract.status === ContractStatus.OVERDUE ? 'bg-red-50 text-red-700 border-red-200' :
                                    contract.status === ContractStatus.PARTIAL ? 'bg-yellow-50 text-yellow-700 border-yellow-200' :
                                    contract.status === ContractStatus.DISPUTE ? 'bg-orange-50 text-orange-700 border-orange-200' :
                                    'bg-blue-50 text-blue-700 border-blue-200'}`}>
                                    {contract.status}
                                </span>
                            </td>
                        </tr>
                    ))}
                    {filteredContracts.length === 0 && (
                        <tr>
                            <td colSpan={5} className="px-6 py-12 text-center text-slate-400">
                                No contracts found.
                            </td>
                        </tr>
                    )}
                </tbody>
            </table>
        </div>
      </div>

      {selectedContract && (
          <ContractDetailModal
            contract={selectedContract}
            onClose={handleCloseModal}
            onUpdate={handleUpdateContract}
            onDelete={handleDeleteContract}
          />
      )}
    </div>
  );
};
