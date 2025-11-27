
import React, { useState, useEffect } from 'react';
import { Search, Filter, FileText, Download, Check, Clock, AlertCircle, X, Mail, Archive, ArrowUpDown, ChevronDown, AlertTriangle, Scale } from 'lucide-react';
import { Contract, ContractStatus } from '../types';

interface ContractListPageProps {
  contracts: Contract[];
  setContracts: React.Dispatch<React.SetStateAction<Contract[]>>;
  onNavigate: (view: string) => void;
  initialSelectedId?: string | null;
  onClearSelectedId?: () => void;
}

const ContractDetailModal: React.FC<{ contract: Contract; onClose: () => void; onUpdate: (c: Contract) => void }> = ({ contract, onClose, onUpdate }) => {
    
    const handleStatusChange = (newStatus: ContractStatus) => {
        const updates: Partial<Contract> = { status: newStatus };
        if (newStatus === ContractStatus.PAID) {
            updates.paidDate = new Date().toISOString().split('T')[0];
        } else {
            updates.paidDate = undefined;
        }
        onUpdate({ ...contract, ...updates });
    };

    const handleArchive = () => {
        if (confirm('Are you sure you want to archive this contract?')) {
            onUpdate({ ...contract, archived: true });
            onClose();
        }
    };

    const getStatusColor = (status: ContractStatus) => {
        switch (status) {
            case ContractStatus.PAID: return 'bg-green-100 text-green-800 border-green-200';
            case ContractStatus.OVERDUE: return 'bg-red-100 text-red-800 border-red-200';
            case ContractStatus.PENDING: return 'bg-blue-100 text-blue-800 border-blue-200';
            case ContractStatus.PARTIAL: return 'bg-yellow-100 text-yellow-800 border-yellow-200';
            case ContractStatus.DISPUTE: return 'bg-orange-100 text-orange-800 border-orange-200';
            default: return 'bg-slate-100 text-slate-800';
        }
    };

    return (
        <div className="fixed inset-0 bg-slate-900/50 z-50 flex justify-end transition-opacity">
            <div className="w-full max-w-2xl bg-white h-full shadow-2xl overflow-y-auto animate-in slide-in-from-right duration-300 flex flex-col">
                {/* Header */}
                <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50 sticky top-0 z-10">
                    <div>
                        <div className="flex items-center gap-2 mb-1">
                            <h2 className="text-xl font-bold text-slate-900">{contract.contractNumber}</h2>
                            <span className={`px-2 py-0.5 rounded text-xs font-semibold uppercase ${getStatusColor(contract.status)} border`}>
                                {contract.status}
                            </span>
                        </div>
                        <p className="text-slate-500 text-sm">{contract.clientName}</p>
                    </div>
                     <button onClick={onClose} className="p-2 hover:bg-slate-200 rounded-full text-slate-500 transition-colors">
                         <X className="w-6 h-6" />
                     </button>
                </div>

                <div className="p-8 flex-1 overflow-y-auto space-y-8">
                    
                    {/* Process Management Section */}
                    <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
                        <h3 className="text-sm font-bold text-slate-900 mb-4 uppercase tracking-wide flex items-center">
                            <Scale className="w-4 h-4 mr-2" />
                            Process Management
                        </h3>
                        
                        <div className="space-y-4">
                            <div>
                                <label className="text-xs font-semibold text-slate-500 mb-2 block">Payment Status</label>
                                <div className="flex flex-wrap gap-2">
                                    {[ContractStatus.PENDING, ContractStatus.PARTIAL, ContractStatus.PAID, ContractStatus.OVERDUE, ContractStatus.DISPUTE].map((status) => (
                                        <button
                                            key={status}
                                            onClick={() => handleStatusChange(status)}
                                            className={`px-3 py-1.5 rounded-lg text-sm font-medium border transition-all ${
                                                contract.status === status
                                                ? 'bg-slate-900 text-white border-slate-900 ring-2 ring-slate-200'
                                                : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400 hover:bg-slate-50'
                                            }`}
                                        >
                                            {status}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Key Details */}
                    <div className="grid grid-cols-2 gap-6">
                        <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                             <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider block mb-1">Total Amount</label>
                             <span className="text-2xl font-bold text-slate-900">${contract.amount.toLocaleString()}</span>
                        </div>
                        <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                             <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider block mb-1">Due Date</label>
                             <span className={`text-lg font-bold flex items-center ${contract.status === ContractStatus.OVERDUE ? 'text-red-600' : 'text-slate-900'}`}>
                                 {contract.dueDate}
                                 {contract.status === ContractStatus.OVERDUE && <AlertCircle className="w-4 h-4 ml-2" />}
                             </span>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-8">
                        <div>
                            <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Issue Date</label>
                            <div className="text-slate-900 font-medium mt-1">{contract.issueDate}</div>
                        </div>
                        <div>
                             <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Paid Date</label>
                             <div className="text-slate-900 font-medium mt-1">{contract.paidDate || '-'}</div>
                        </div>
                    </div>

                    {/* Line Items */}
                    <div>
                        <h3 className="text-sm font-bold text-slate-900 mb-3 uppercase tracking-wide">Line Items</h3>
                        <div className="bg-slate-50 rounded-lg p-4 border border-slate-100 space-y-2">
                             {contract.items?.map((item, idx) => (
                                 <div key={idx} className="flex justify-between text-sm">
                                     <span className="text-slate-700">{item}</span>
                                     <span className="text-slate-900 font-medium">-</span>
                                 </div>
                             )) || <p className="text-slate-400 italic">No specific items listed.</p>}
                        </div>
                    </div>

                    {/* Preview / File */}
                    <div className="border border-slate-200 rounded-xl p-4 flex items-center justify-between hover:bg-slate-50 cursor-pointer transition-colors group">
                        <div className="flex items-center">
                            <div className="w-10 h-10 bg-red-100 text-red-600 rounded-lg flex items-center justify-center mr-4">
                                <FileText className="w-5 h-5" />
                            </div>
                            <div>
                                <div className="font-medium text-slate-900 group-hover:text-blue-600">Original_Contract.pdf</div>
                                <div className="text-xs text-slate-500">Preview Available • 2.4 MB</div>
                            </div>
                        </div>
                        <Download className="w-5 h-5 text-slate-400 group-hover:text-blue-600" />
                    </div>
                </div>

                {/* Footer Actions */}
                <div className="p-6 border-t border-slate-100 bg-white flex justify-between gap-4 sticky bottom-0">
                     <button 
                        onClick={handleArchive}
                        className="px-4 py-3 border border-slate-200 text-slate-600 hover:bg-red-50 hover:text-red-600 hover:border-red-200 rounded-xl font-medium transition-colors flex items-center justify-center"
                        title="Archive Contract"
                     >
                         <Archive className="w-5 h-5" />
                     </button>
                     <button 
                        onClick={() => alert("Reminder Sent!")}
                        className="flex-1 py-3 bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 rounded-xl font-medium transition-colors flex items-center justify-center"
                     >
                         <Mail className="w-4 h-4 mr-2" /> Send Reminder
                     </button>
                     <button 
                         onClick={onClose}
                         className="flex-1 py-3 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700 transition-colors"
                     >
                        Done
                     </button>
                </div>
            </div>
        </div>
    );
}

export const ContractListPage: React.FC<ContractListPageProps> = ({ contracts, setContracts, onNavigate, initialSelectedId, onClearSelectedId }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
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
      return matchSearch && matchFilter;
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
            className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium shadow-sm transition-all hover:shadow-md"
        >
            + New Contract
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
                            <td className="px-6 py-4 font-medium text-slate-700">${contract.amount.toLocaleString()}</td>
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
          />
      )}
    </div>
  );
};
