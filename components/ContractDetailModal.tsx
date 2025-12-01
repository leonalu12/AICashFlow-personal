import React, { useState } from 'react';
import { X, FileText, Download, AlertCircle, Edit2, Trash2, Save } from 'lucide-react';
import { Contract, ContractStatus } from '../types';

interface ContractDetailModalProps {
  contract: Contract;
  onClose: () => void;
  onUpdate: (c: Contract) => void;
  onDelete?: (id: string) => void;
}

export const ContractDetailModal: React.FC<ContractDetailModalProps> = ({ contract, onClose, onUpdate, onDelete }) => {
    const [isEditing, setIsEditing] = useState(false);
    const [editedContract, setEditedContract] = useState<Contract>(contract);

    const handleDelete = () => {
        if (confirm('Are you sure you want to delete this contract? This action cannot be undone.')) {
            if (onDelete) {
                onDelete(contract.id);
            }
            onClose();
        }
    };

    const handleEdit = () => {
        setIsEditing(true);
    };

    const handleSave = () => {
        onUpdate(editedContract);
        setIsEditing(false);
    };

    const handleCancel = () => {
        setEditedContract(contract);
        setIsEditing(false);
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
        <div className="fixed left-0 right-0 top-16 bottom-0 bg-slate-900/50 z-40 flex justify-end transition-opacity">
            <div className="w-full max-w-2xl bg-white h-full shadow-2xl overflow-y-auto animate-in slide-in-from-right duration-300 flex flex-col">
                {/* Header */}
                <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50 sticky top-0 z-10">
                    <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                            {isEditing ? (
                                <input
                                    type="text"
                                    value={editedContract.contractNumber}
                                    onChange={e => setEditedContract({...editedContract, contractNumber: e.target.value})}
                                    className="text-xl font-bold text-slate-900 border border-slate-300 rounded px-2 py-1 focus:ring-2 focus:ring-blue-500 outline-none"
                                />
                            ) : (
                                <h2 className="text-xl font-bold text-slate-900">{contract.contractNumber}</h2>
                            )}
                            {isEditing ? (
                                <select
                                    value={editedContract.status}
                                    onChange={e => setEditedContract({...editedContract, status: e.target.value as ContractStatus})}
                                    className={`px-2 py-0.5 rounded text-xs font-semibold uppercase ${getStatusColor(editedContract.status)} border focus:ring-2 focus:ring-blue-500 outline-none`}
                                >
                                    <option value={ContractStatus.PENDING}>PENDING</option>
                                    <option value={ContractStatus.PAID}>PAID</option>
                                    <option value={ContractStatus.PARTIAL}>PARTIAL</option>
                                    <option value={ContractStatus.OVERDUE}>OVERDUE</option>
                                    <option value={ContractStatus.DISPUTE}>DISPUTE</option>
                                </select>
                            ) : (
                                <span className={`px-2 py-0.5 rounded text-xs font-semibold uppercase ${getStatusColor(contract.status)} border`}>
                                    {contract.status}
                                </span>
                            )}
                        </div>
                        {isEditing ? (
                            <input
                                type="text"
                                value={editedContract.clientName}
                                onChange={e => setEditedContract({...editedContract, clientName: e.target.value})}
                                className="text-slate-900 text-sm border border-slate-300 rounded px-2 py-1 mt-1 w-full focus:ring-2 focus:ring-blue-500 outline-none"
                            />
                        ) : (
                            <p className="text-slate-500 text-sm">{contract.clientName}</p>
                        )}
                    </div>
                     <button onClick={onClose} className="p-2 hover:bg-slate-200 rounded-full text-slate-500 transition-colors">
                         <X className="w-6 h-6" />
                     </button>
                </div>

                <div className="p-8 flex-1 overflow-y-auto space-y-8">

                    {/* Key Details */}
                    <div className="grid grid-cols-2 gap-6">
                        <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                             <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider block mb-1">Total Amount</label>
                             {isEditing ? (
                                <div className="flex items-center gap-2">
                                    <span className="text-2xl font-bold text-slate-900">{editedContract.type === 'receivable' ? '+' : '-'}$</span>
                                    <input
                                        type="number"
                                        value={editedContract.amount}
                                        onChange={e => setEditedContract({...editedContract, amount: Number(e.target.value)})}
                                        className="text-2xl font-bold text-slate-900 border border-slate-300 rounded px-2 py-1 focus:ring-2 focus:ring-blue-500 outline-none w-full"
                                    />
                                </div>
                             ) : (
                                <span className="text-2xl font-bold text-slate-900">
                                   {contract.type === 'receivable' ? '+' : '-'}${contract.amount.toLocaleString()}
                                </span>
                             )}
                        </div>
                        <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                             <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider block mb-1">Due Date</label>
                             {isEditing ? (
                                <input
                                    type="date"
                                    value={editedContract.dueDate}
                                    onChange={e => setEditedContract({...editedContract, dueDate: e.target.value})}
                                    className="text-lg font-bold text-slate-900 border border-slate-300 rounded px-2 py-1 focus:ring-2 focus:ring-blue-500 outline-none w-full"
                                />
                             ) : (
                                <span className={`text-lg font-bold flex items-center ${contract.status === ContractStatus.OVERDUE ? 'text-red-600' : 'text-slate-900'}`}>
                                    {contract.dueDate}
                                    {contract.status === ContractStatus.OVERDUE && <AlertCircle className="w-4 h-4 ml-2" />}
                                </span>
                             )}
                        </div>
                    </div>

                    {/* Payment Details */}
                    {contract.payments && contract.payments.length > 0 && (
                        <div className="bg-slate-50 border border-slate-200 rounded-xl p-5">
                            <h3 className="text-sm font-bold text-slate-900 mb-4 uppercase tracking-wide">Payment Details</h3>
                            <div className="space-y-4">
                                {contract.payments.map((payment, index) => (
                                    <div key={index} className="flex items-center justify-between py-2 border-b border-slate-200 last:border-b-0">
                                        <div className="flex items-center gap-4 flex-1">
                                            <span className="text-sm font-medium text-slate-900 w-24">Payment {index + 1}</span>
                                            <span className="text-sm font-medium text-slate-900 w-24">
                                                {contract.type === 'receivable' ? '+' : '-'}${payment.amount.toLocaleString()}
                                            </span>
                                            <div className="flex items-center gap-2">
                                                <label className="text-xs text-slate-500">Due Date:</label>
                                                <span className="text-xs text-slate-700">{payment.dueDate}</span>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <label className="text-xs text-slate-500">Paid Date:</label>
                                                <input
                                                    type="date"
                                                    value={payment.paidDate || ''}
                                                    onChange={(e) => {
                                                        const updatedPayments = [...contract.payments!];
                                                        updatedPayments[index] = { ...payment, paidDate: e.target.value };
                                                        onUpdate({ ...contract, payments: updatedPayments });
                                                    }}
                                                    className="text-slate-700 border border-slate-300 rounded px-2 py-1 text-xs focus:ring-2 focus:ring-blue-500 outline-none"
                                                />
                                            </div>
                                        </div>
                                    </div>
                                ))}
                                <div className="flex justify-between items-center pt-3 border-t-2 border-slate-300">
                                    <span className="text-sm font-bold text-slate-900">Total Paid</span>
                                    <span className="text-lg font-bold text-slate-900">
                                        {contract.type === 'receivable' ? '+' : '-'}${contract.payments.filter(p => p.paidDate).reduce((sum, p) => sum + p.amount, 0).toLocaleString()}
                                    </span>
                                </div>
                            </div>
                        </div>
                    )}

                    <div className="grid grid-cols-2 gap-8">
                        <div>
                            <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Issue Date</label>
                            {isEditing ? (
                                <input
                                    type="date"
                                    value={editedContract.issueDate}
                                    onChange={e => setEditedContract({...editedContract, issueDate: e.target.value})}
                                    className="text-slate-900 font-medium mt-1 border border-slate-300 rounded px-2 py-1 focus:ring-2 focus:ring-blue-500 outline-none w-full"
                                />
                            ) : (
                                <div className="text-slate-900 font-medium mt-1">{contract.issueDate}</div>
                            )}
                        </div>
                        <div>
                             <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Complete Date</label>
                             {isEditing ? (
                                <input
                                    type="date"
                                    value={editedContract.paidDate || ''}
                                    onChange={e => setEditedContract({...editedContract, paidDate: e.target.value})}
                                    className="text-slate-900 font-medium mt-1 border border-slate-300 rounded px-2 py-1 focus:ring-2 focus:ring-blue-500 outline-none w-full"
                                />
                             ) : (
                                <div className="text-slate-900 font-medium mt-1">{contract.paidDate || '-'}</div>
                             )}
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
                <div className="p-6 border-t border-slate-100 bg-white flex gap-3 sticky bottom-0">
                     {isEditing ? (
                        <>
                            <button
                                onClick={handleCancel}
                                className="flex items-center gap-2 px-6 py-3 border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-xl font-medium transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleSave}
                                className="flex-1 flex items-center justify-center gap-2 py-3 bg-slate-900 text-white rounded-xl font-medium hover:bg-slate-800 transition-colors"
                            >
                                <Save className="w-4 h-4" />
                                Save Changes
                            </button>
                        </>
                     ) : (
                        <>
                            <button
                                onClick={handleEdit}
                                className="flex items-center gap-2 px-6 py-3 border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-xl font-medium transition-colors"
                                title="Edit Contract"
                            >
                                <Edit2 className="w-4 h-4" />
                                Edit
                            </button>
                            <button
                                onClick={handleDelete}
                                className="flex items-center gap-2 px-6 py-3 border border-red-200 text-red-600 hover:bg-red-50 rounded-xl font-medium transition-colors"
                                title="Delete Contract"
                            >
                                <Trash2 className="w-4 h-4" />
                                Delete
                            </button>
                            <button
                                onClick={onClose}
                                className="flex-1 py-3 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700 transition-colors"
                            >
                                Done
                            </button>
                        </>
                     )}
                </div>
            </div>
        </div>
    );
};
