import React, { useState } from 'react';
import { X, FileText, Download, AlertCircle, Edit2, Trash2, Save, Upload, Calendar, Plus } from 'lucide-react';
import { Contract, ContractStatus, PaymentTerm, PaymentStatus, PaymentPolicy } from '../types';

interface ContractDetailModalProps {
  contract: Contract;
  onClose: () => void;
  onUpdate: (c: Contract) => void;
  onDelete?: (id: string) => void;
}

export const ContractDetailModal: React.FC<ContractDetailModalProps> = ({ contract, onClose, onUpdate, onDelete }) => {
    const [isEditing, setIsEditing] = useState(false);
    const [editedContract, setEditedContract] = useState<Contract>(contract);
    const [editingPaymentIndex, setEditingPaymentIndex] = useState<number | null>(null);
    const [editedPayment, setEditedPayment] = useState<PaymentTerm | null>(null);
    const [isAddingPayment, setIsAddingPayment] = useState(false);
    const [newPayment, setNewPayment] = useState<PaymentTerm>({
        stage_name: '',
        amount: 0,
        invoice_date: '',
        invoice_url: '',
        payment_policy_id: '',
        due_date: '',
        paid_date: '',
        paid_amount: 0,
        status: PaymentStatus.PENDING,
    });

    // Mock payment policies - in real app, fetch from API
    const paymentPolicies: PaymentPolicy[] = [
        { id: '1', name: 'Net 30', policy_type: 'NET_DAYS', days_value: 30 },
        { id: '2', name: 'Net 60', policy_type: 'NET_DAYS', days_value: 60 },
        { id: '3', name: 'On Receipt', policy_type: 'FIXED_DATE', days_value: 0 },
        { id: '4', name: 'Custom', policy_type: 'CUSTOM' },
    ];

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

    const handleAddPayment = () => {
        setIsAddingPayment(true);
        setNewPayment({
            stage_name: `Payment ${(contract.payments?.length || 0) + 1}`,
            amount: 0,
            invoice_date: '',
            invoice_url: '',
            payment_policy_id: '',
            due_date: '',
            paid_date: '',
            paid_amount: 0,
            status: PaymentStatus.PENDING,
        });
    };

    const handleSaveNewPayment = () => {
        const updatedPayments = [...(contract.payments || []), newPayment];
        onUpdate({ ...contract, payments: updatedPayments });
        setIsAddingPayment(false);
    };

    const handleCancelNewPayment = () => {
        setIsAddingPayment(false);
    };

    const handleEditPayment = (index: number) => {
        setEditingPaymentIndex(index);
        setEditedPayment(contract.payments?.[index] || null);
    };

    const handleSavePaymentEdit = (index: number) => {
        if (!editedPayment) return;
        const updatedPayments = [...(contract.payments || [])];
        updatedPayments[index] = editedPayment;
        onUpdate({ ...contract, payments: updatedPayments });
        setEditingPaymentIndex(null);
        setEditedPayment(null);
    };

    const handleDeletePayment = (index: number) => {
        if (confirm('Are you sure you want to delete this payment?')) {
            const updatedPayments = contract.payments?.filter((_, i) => i !== index) || [];
            onUpdate({ ...contract, payments: updatedPayments });
        }
    };

    const handleInvoiceUpload = (e: React.ChangeEvent<HTMLInputElement>, isNew: boolean, index?: number) => {
        const file = e.target.files?.[0];
        if (file) {
            // In real implementation, upload to server and get URL
            // For now, just store the file name
            const mockUrl = URL.createObjectURL(file);
            if (isNew) {
                setNewPayment({ ...newPayment, invoice_url: mockUrl });
            } else if (index !== undefined && contract.payments) {
                const updatedPayments = [...contract.payments];
                updatedPayments[index] = { ...updatedPayments[index], invoice_url: mockUrl };
                onUpdate({ ...contract, payments: updatedPayments });
            }
        }
    };

    const calculateDueDate = (invoiceDate: string, policyId: string): string => {
        if (!invoiceDate || !policyId) return '';
        const policy = paymentPolicies.find(p => p.id === policyId);
        if (!policy || !policy.days_value) return '';

        const date = new Date(invoiceDate);
        date.setDate(date.getDate() + policy.days_value);
        return date.toISOString().split('T')[0];
    };

    const handlePolicyChange = (policyId: string, isNew: boolean) => {
        if (isNew) {
            const dueDate = calculateDueDate(newPayment.invoice_date || '', policyId);
            setNewPayment({
                ...newPayment,
                payment_policy_id: policyId,
                due_date: dueDate || newPayment.due_date,
                payment_policy_name: paymentPolicies.find(p => p.id === policyId)?.name
            });
        }
    };

    const getPaymentStatusColor = (status?: PaymentStatus) => {
        switch (status) {
            case PaymentStatus.PAID: return 'bg-green-100 text-green-800';
            case PaymentStatus.OVERDUE: return 'bg-red-100 text-red-800';
            case PaymentStatus.PENDING: return 'bg-blue-100 text-blue-800';
            case PaymentStatus.PARTIAL: return 'bg-yellow-100 text-yellow-800';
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
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-5">
                        <div className="flex justify-between items-center mb-4">
                            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wide">Payment Details</h3>
                            <button
                                onClick={handleAddPayment}
                                className="flex items-center gap-1 px-3 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm"
                            >
                                <Plus className="w-4 h-4" />
                                Add Payment
                            </button>
                        </div>

                        <div className="space-y-4">
                            {contract.payments?.map((payment, index) => {
                                const isEditing = editingPaymentIndex === index;
                                const currentPayment = isEditing && editedPayment ? editedPayment : payment;

                                return (
                                    <div key={index} className="bg-white border border-slate-200 rounded-lg p-4">
                                        <div className="grid grid-cols-2 gap-4">
                                            {/* Payment Name */}
                                            <div>
                                                <label className="text-xs font-semibold text-slate-500 uppercase block mb-1">
                                                    Payment Name
                                                </label>
                                                {isEditing ? (
                                                    <input
                                                        type="text"
                                                        value={currentPayment.stage_name || ''}
                                                        onChange={(e) => setEditedPayment({ ...currentPayment, stage_name: e.target.value })}
                                                        className="w-full border border-slate-300 rounded px-2 py-1.5 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                                                        placeholder="e.g., 1st Payment"
                                                    />
                                                ) : (
                                                    <span className="text-sm font-medium text-slate-900">{payment.stage_name || `Payment ${index + 1}`}</span>
                                                )}
                                            </div>

                                            {/* Amount */}
                                            <div>
                                                <label className="text-xs font-semibold text-slate-500 uppercase block mb-1">
                                                    Amount
                                                </label>
                                                {isEditing ? (
                                                    <input
                                                        type="number"
                                                        value={currentPayment.amount}
                                                        onChange={(e) => setEditedPayment({ ...currentPayment, amount: Number(e.target.value) })}
                                                        className="w-full border border-slate-300 rounded px-2 py-1.5 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                                                    />
                                                ) : (
                                                    <span className="text-sm font-medium text-slate-900">
                                                        {contract.type === 'receivable' ? '+' : '-'}${payment.amount.toLocaleString()}
                                                    </span>
                                                )}
                                            </div>

                                            {/* Invoice Date */}
                                            <div>
                                                <label className="text-xs font-semibold text-slate-500 uppercase block mb-1">
                                                    Invoice Date
                                                </label>
                                                {isEditing ? (
                                                    <input
                                                        type="date"
                                                        value={currentPayment.invoice_date || ''}
                                                        onChange={(e) => setEditedPayment({ ...currentPayment, invoice_date: e.target.value })}
                                                        className="w-full border border-slate-300 rounded px-2 py-1.5 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                                                    />
                                                ) : (
                                                    <span className="text-sm text-slate-700">{payment.invoice_date || '-'}</span>
                                                )}
                                            </div>

                                            {/* Invoice Upload */}
                                            <div>
                                                <label className="text-xs font-semibold text-slate-500 uppercase block mb-1">
                                                    Invoice
                                                </label>
                                                <div className="flex items-center gap-2">
                                                    {payment.invoice_url && (
                                                        <a href={payment.invoice_url} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-600 hover:underline">
                                                            View Invoice
                                                        </a>
                                                    )}
                                                    {isEditing && (
                                                        <label className="flex items-center gap-1 px-2 py-1 border border-slate-300 rounded text-xs cursor-pointer hover:bg-slate-50">
                                                            <Upload className="w-3 h-3" />
                                                            Upload
                                                            <input
                                                                type="file"
                                                                accept=".pdf,.jpg,.jpeg,.png"
                                                                onChange={(e) => handleInvoiceUpload(e, false, index)}
                                                                className="hidden"
                                                            />
                                                        </label>
                                                    )}
                                                </div>
                                            </div>

                                            {/* Payment Policy */}
                                            <div>
                                                <label className="text-xs font-semibold text-slate-500 uppercase block mb-1">
                                                    Payment Policy
                                                </label>
                                                {isEditing ? (
                                                    <select
                                                        value={currentPayment.payment_policy_id || ''}
                                                        onChange={(e) => {
                                                            const policyId = e.target.value;
                                                            const policy = paymentPolicies.find(p => p.id === policyId);
                                                            setEditedPayment({
                                                                ...currentPayment,
                                                                payment_policy_id: policyId,
                                                                payment_policy_name: policy?.name,
                                                            });
                                                        }}
                                                        className="w-full border border-slate-300 rounded px-2 py-1.5 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                                                    >
                                                        <option value="">Not Applicable</option>
                                                        {paymentPolicies.map(policy => (
                                                            <option key={policy.id} value={policy.id}>{policy.name}</option>
                                                        ))}
                                                    </select>
                                                ) : (
                                                    <span className="text-sm text-slate-700">{payment.payment_policy_name || 'Not Applicable'}</span>
                                                )}
                                            </div>

                                            {/* Payment Due Date */}
                                            <div>
                                                <label className="text-xs font-semibold text-slate-500 uppercase block mb-1">
                                                    Payment Due Date
                                                </label>
                                                {isEditing ? (
                                                    <input
                                                        type="date"
                                                        value={currentPayment.due_date || currentPayment.dueDate || ''}
                                                        onChange={(e) => setEditedPayment({ ...currentPayment, due_date: e.target.value })}
                                                        className="w-full border border-slate-300 rounded px-2 py-1.5 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                                                    />
                                                ) : (
                                                    <span className="text-sm text-slate-700">{payment.due_date || payment.dueDate || '-'}</span>
                                                )}
                                            </div>

                                            {/* Paid Amount */}
                                            <div>
                                                <label className="text-xs font-semibold text-slate-500 uppercase block mb-1">
                                                    Paid Amount
                                                </label>
                                                {isEditing ? (
                                                    <input
                                                        type="number"
                                                        value={currentPayment.paid_amount || 0}
                                                        onChange={(e) => setEditedPayment({ ...currentPayment, paid_amount: Number(e.target.value) })}
                                                        className="w-full border border-slate-300 rounded px-2 py-1.5 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                                                    />
                                                ) : (
                                                    <span className="text-sm text-slate-700">${payment.paid_amount?.toLocaleString() || '0'}</span>
                                                )}
                                            </div>

                                            {/* Paid Date */}
                                            <div>
                                                <label className="text-xs font-semibold text-slate-500 uppercase block mb-1">
                                                    Paid Date
                                                </label>
                                                {isEditing ? (
                                                    <input
                                                        type="date"
                                                        value={currentPayment.paid_date || currentPayment.paidDate || ''}
                                                        onChange={(e) => setEditedPayment({ ...currentPayment, paid_date: e.target.value })}
                                                        className="w-full border border-slate-300 rounded px-2 py-1.5 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                                                    />
                                                ) : (
                                                    <span className="text-sm text-slate-700">{payment.paid_date || payment.paidDate || '-'}</span>
                                                )}
                                            </div>

                                            {/* Payment Status */}
                                            <div>
                                                <label className="text-xs font-semibold text-slate-500 uppercase block mb-1">
                                                    Status
                                                </label>
                                                {isEditing ? (
                                                    <select
                                                        value={currentPayment.status || PaymentStatus.PENDING}
                                                        onChange={(e) => setEditedPayment({ ...currentPayment, status: e.target.value as PaymentStatus })}
                                                        className="w-full border border-slate-300 rounded px-2 py-1.5 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                                                    >
                                                        <option value={PaymentStatus.PENDING}>Pending</option>
                                                        <option value={PaymentStatus.PAID}>Paid</option>
                                                        <option value={PaymentStatus.PARTIAL}>Partial</option>
                                                        <option value={PaymentStatus.OVERDUE}>Overdue</option>
                                                    </select>
                                                ) : (
                                                    <span className={`px-2 py-0.5 rounded text-xs font-semibold ${getPaymentStatusColor(payment.status)}`}>
                                                        {payment.status || PaymentStatus.PENDING}
                                                    </span>
                                                )}
                                            </div>
                                        </div>

                                        {/* Action Buttons */}
                                        <div className="flex gap-2 mt-3 pt-3 border-t border-slate-200">
                                            {isEditing ? (
                                                <>
                                                    <button
                                                        onClick={() => handleSavePaymentEdit(index)}
                                                        className="flex items-center gap-1 px-3 py-1 bg-blue-600 text-white rounded text-xs hover:bg-blue-700"
                                                    >
                                                        <Save className="w-3 h-3" />
                                                        Save
                                                    </button>
                                                    <button
                                                        onClick={() => {
                                                            setEditingPaymentIndex(null);
                                                            setEditedPayment(null);
                                                        }}
                                                        className="px-3 py-1 border border-slate-300 text-slate-700 rounded text-xs hover:bg-slate-50"
                                                    >
                                                        Cancel
                                                    </button>
                                                </>
                                            ) : (
                                                <>
                                                    <button
                                                        onClick={() => handleEditPayment(index)}
                                                        className="flex items-center gap-1 px-3 py-1 border border-slate-300 text-slate-700 rounded text-xs hover:bg-slate-50"
                                                    >
                                                        <Edit2 className="w-3 h-3" />
                                                        Edit
                                                    </button>
                                                    <button
                                                        onClick={() => handleDeletePayment(index)}
                                                        className="flex items-center gap-1 px-3 py-1 border border-red-300 text-red-600 rounded text-xs hover:bg-red-50"
                                                    >
                                                        <Trash2 className="w-3 h-3" />
                                                        Delete
                                                    </button>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}

                            {/* New Payment Form */}
                            {isAddingPayment && (
                                <div className="bg-white border-2 border-blue-300 rounded-lg p-4">
                                    <h4 className="text-sm font-bold text-slate-900 mb-3">Add New Payment</h4>
                                    <div className="grid grid-cols-2 gap-4">
                                        {/* Payment Name */}
                                        <div>
                                            <label className="text-xs font-semibold text-slate-500 uppercase block mb-1">
                                                Payment Name
                                            </label>
                                            <input
                                                type="text"
                                                value={newPayment.stage_name || ''}
                                                onChange={(e) => setNewPayment({ ...newPayment, stage_name: e.target.value })}
                                                className="w-full border border-slate-300 rounded px-2 py-1.5 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                                                placeholder="e.g., 1st Payment"
                                            />
                                        </div>

                                        {/* Amount */}
                                        <div>
                                            <label className="text-xs font-semibold text-slate-500 uppercase block mb-1">
                                                Amount
                                            </label>
                                            <input
                                                type="number"
                                                value={newPayment.amount}
                                                onChange={(e) => setNewPayment({ ...newPayment, amount: Number(e.target.value) })}
                                                className="w-full border border-slate-300 rounded px-2 py-1.5 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                                            />
                                        </div>

                                        {/* Invoice Date */}
                                        <div>
                                            <label className="text-xs font-semibold text-slate-500 uppercase block mb-1">
                                                Invoice Date
                                            </label>
                                            <input
                                                type="date"
                                                value={newPayment.invoice_date || ''}
                                                onChange={(e) => {
                                                    const invoiceDate = e.target.value;
                                                    const dueDate = newPayment.payment_policy_id
                                                        ? calculateDueDate(invoiceDate, newPayment.payment_policy_id)
                                                        : newPayment.due_date;
                                                    setNewPayment({ ...newPayment, invoice_date: invoiceDate, due_date: dueDate || newPayment.due_date });
                                                }}
                                                className="w-full border border-slate-300 rounded px-2 py-1.5 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                                            />
                                        </div>

                                        {/* Invoice Upload */}
                                        <div>
                                            <label className="text-xs font-semibold text-slate-500 uppercase block mb-1">
                                                Invoice
                                            </label>
                                            <label className="flex items-center gap-1 px-2 py-1.5 border border-slate-300 rounded text-sm cursor-pointer hover:bg-slate-50 w-full">
                                                <Upload className="w-4 h-4" />
                                                {newPayment.invoice_url ? 'Change Invoice' : 'Upload Invoice'}
                                                <input
                                                    type="file"
                                                    accept=".pdf,.jpg,.jpeg,.png"
                                                    onChange={(e) => handleInvoiceUpload(e, true)}
                                                    className="hidden"
                                                />
                                            </label>
                                        </div>

                                        {/* Payment Policy */}
                                        <div>
                                            <label className="text-xs font-semibold text-slate-500 uppercase block mb-1">
                                                Payment Policy
                                            </label>
                                            <select
                                                value={newPayment.payment_policy_id || ''}
                                                onChange={(e) => handlePolicyChange(e.target.value, true)}
                                                className="w-full border border-slate-300 rounded px-2 py-1.5 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                                            >
                                                <option value="">Not Applicable</option>
                                                {paymentPolicies.map(policy => (
                                                    <option key={policy.id} value={policy.id}>{policy.name}</option>
                                                ))}
                                            </select>
                                        </div>

                                        {/* Payment Due Date */}
                                        <div>
                                            <label className="text-xs font-semibold text-slate-500 uppercase block mb-1">
                                                Payment Due Date
                                            </label>
                                            <input
                                                type="date"
                                                value={newPayment.due_date || ''}
                                                onChange={(e) => setNewPayment({ ...newPayment, due_date: e.target.value })}
                                                className="w-full border border-slate-300 rounded px-2 py-1.5 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                                            />
                                        </div>

                                        {/* Paid Amount */}
                                        <div>
                                            <label className="text-xs font-semibold text-slate-500 uppercase block mb-1">
                                                Paid Amount
                                            </label>
                                            <input
                                                type="number"
                                                value={newPayment.paid_amount || 0}
                                                onChange={(e) => setNewPayment({ ...newPayment, paid_amount: Number(e.target.value) })}
                                                className="w-full border border-slate-300 rounded px-2 py-1.5 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                                            />
                                        </div>

                                        {/* Paid Date */}
                                        <div>
                                            <label className="text-xs font-semibold text-slate-500 uppercase block mb-1">
                                                Paid Date
                                            </label>
                                            <input
                                                type="date"
                                                value={newPayment.paid_date || ''}
                                                onChange={(e) => setNewPayment({ ...newPayment, paid_date: e.target.value })}
                                                className="w-full border border-slate-300 rounded px-2 py-1.5 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                                            />
                                        </div>

                                        {/* Payment Status */}
                                        <div>
                                            <label className="text-xs font-semibold text-slate-500 uppercase block mb-1">
                                                Status
                                            </label>
                                            <select
                                                value={newPayment.status || PaymentStatus.PENDING}
                                                onChange={(e) => setNewPayment({ ...newPayment, status: e.target.value as PaymentStatus })}
                                                className="w-full border border-slate-300 rounded px-2 py-1.5 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                                            >
                                                <option value={PaymentStatus.PENDING}>Pending</option>
                                                <option value={PaymentStatus.PAID}>Paid</option>
                                                <option value={PaymentStatus.PARTIAL}>Partial</option>
                                                <option value={PaymentStatus.OVERDUE}>Overdue</option>
                                            </select>
                                        </div>
                                    </div>

                                    {/* Action Buttons */}
                                    <div className="flex gap-2 mt-4">
                                        <button
                                            onClick={handleSaveNewPayment}
                                            className="flex items-center gap-1 px-4 py-2 bg-blue-600 text-white rounded text-sm hover:bg-blue-700"
                                        >
                                            <Save className="w-4 h-4" />
                                            Save Payment
                                        </button>
                                        <button
                                            onClick={handleCancelNewPayment}
                                            className="px-4 py-2 border border-slate-300 text-slate-700 rounded text-sm hover:bg-slate-50"
                                        >
                                            Cancel
                                        </button>
                                    </div>
                                </div>
                            )}

                            {/* Total Paid */}
                            {contract.payments && contract.payments.length > 0 && (
                                <div className="flex justify-between items-center pt-3 border-t-2 border-slate-300">
                                    <span className="text-sm font-bold text-slate-900">Total Paid</span>
                                    <span className="text-lg font-bold text-slate-900">
                                        {contract.type === 'receivable' ? '+' : '-'}${(contract.payments.reduce((sum, p) => sum + (p.paid_amount || 0), 0)).toLocaleString()}
                                    </span>
                                </div>
                            )}
                        </div>
                    </div>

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
