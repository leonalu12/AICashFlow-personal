
import React, { useState } from 'react';
import { Customer, RiskLevel } from '../types';
import { ChevronLeft, Building, Mail, MapPin, Hash, User } from 'lucide-react';

interface NewCustomerPageProps {
  onSave: (customer: Customer) => void;
  onCancel: () => void;
}

export const NewCustomerPage: React.FC<NewCustomerPageProps> = ({ onSave, onCancel }) => {
  const [formData, setFormData] = useState({
    customerName: '',
    identityNumber: '',
    contactPerson: '',
    contactEmail: ''
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const newCustomer: Customer = {
      id: `new_${Date.now()}`,
      customer_name: formData.customerName,
      identity_number: formData.identityNumber,
      contact_email: formData.contactEmail,
      contact_person: formData.contactPerson || undefined,

      // Legacy fields for backwards compatibility with mock data
      company: formData.customerName,
      legalName: formData.customerName,
      taxId: formData.identityNumber,
      email: formData.contactEmail,
      name: formData.contactPerson || 'Primary Contact',
      phone: '',
      riskScore: 0,
      riskLevel: RiskLevel.LOW,
      totalContracts: 0,
      outstandingAmount: 0,
      avgPaymentDelay: 0,
      lastPaymentDate: 'N/A',
      trend: 'stable'
    };
    onSave(newCustomer);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <button onClick={onCancel} className="flex items-center text-slate-500 hover:text-slate-800 mb-6 transition-colors">
        <ChevronLeft className="w-4 h-4 mr-1" /> Back to Customer List
      </button>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="bg-slate-50 p-6 border-b border-slate-100">
          <h1 className="text-2xl font-bold text-slate-900">Add New Customer</h1>
          <p className="text-slate-500 mt-1">Enter core identity details for IDP matching.</p>
        </div>

        <form onSubmit={handleSubmit} className="p-8 space-y-8">
          
          {/* Section 1: Core Identity */}
          <section>
             <div className="flex items-start mb-6">
                <div className="w-10 h-10 bg-blue-100 text-blue-600 rounded-lg flex items-center justify-center mr-4 mt-1">
                    <Building className="w-5 h-5" />
                </div>
                <div>
                    <h3 className="text-lg font-bold text-slate-900">1. Core Identity (Basic Identity)</h3>
                    <p className="text-sm text-slate-500">Used for IDP matching</p>
                </div>
             </div>

             <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pl-0 md:pl-14">
                {/* Customer Name */}
                <div className="space-y-2 col-span-2 md:col-span-1">
                   <label className="text-sm font-semibold text-slate-700 flex">
                       Customer Name <span className="text-red-500 ml-1">*</span>
                   </label>
                   <input
                     required
                     type="text"
                     placeholder="e.g. Acme International Limited"
                     className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                     value={formData.customerName}
                     onChange={e => setFormData({...formData, customerName: e.target.value})}
                   />
                </div>

                {/* Registration/Tax ID */}
                <div className="space-y-2 col-span-2 md:col-span-1">
                   <label className="text-sm font-semibold text-slate-700 flex items-center">
                       <Hash className="w-3 h-3 mr-1 text-slate-400" />
                       Registration/Tax ID <span className="text-red-500 ml-1">*</span>
                   </label>
                   <input
                     required
                     type="text"
                     placeholder="e.g. 123-456-789"
                     className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none font-mono text-sm"
                     value={formData.identityNumber}
                     onChange={e => setFormData({...formData, identityNumber: e.target.value})}
                   />
                </div>
             </div>
          </section>

          <hr className="border-slate-100" />

          {/* Section 2: Contact Information */}
          <section>
             <div className="flex items-start mb-6">
                <div className="w-10 h-10 bg-indigo-100 text-indigo-600 rounded-lg flex items-center justify-center mr-4 mt-1">
                    <User className="w-5 h-5" />
                </div>
                <div>
                    <h3 className="text-lg font-bold text-slate-900">2. Primary Contact</h3>
                    <p className="text-sm text-slate-500">For billing and important notifications</p>
                </div>
             </div>

             <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pl-0 md:pl-14">
                {/* Contact Person Name */}
                <div className="space-y-2 col-span-2 md:col-span-1">
                   <label className="text-sm font-medium text-slate-700 flex items-center">
                       Contact Person Name
                       <span className="ml-2 text-xs text-slate-400 font-normal border border-slate-200 px-1 rounded">Optional</span>
                   </label>
                   <input
                     type="text"
                     placeholder="e.g. John Smith"
                     className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                     value={formData.contactPerson}
                     onChange={e => setFormData({...formData, contactPerson: e.target.value})}
                   />
                </div>

                {/* Contact Email */}
                <div className="space-y-2 col-span-2 md:col-span-1">
                   <label className="text-sm font-semibold text-slate-700">Contact Email <span className="text-red-500 ml-1">*</span></label>
                   <div className="relative">
                       <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                       <input
                         required
                         type="email"
                         placeholder="e.g. accounts@company.com"
                         className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                         value={formData.contactEmail}
                         onChange={e => setFormData({...formData, contactEmail: e.target.value})}
                       />
                   </div>
                </div>
             </div>
          </section>

          <div className="pt-6 border-t border-slate-100 flex justify-end gap-4">
             <button
               type="button"
               onClick={onCancel}
               className="px-6 py-2.5 text-slate-600 font-medium hover:bg-slate-50 rounded-lg border border-transparent hover:border-slate-200 transition-all"
             >
               Cancel
             </button>
             <button
               type="submit"
               className="px-8 py-2.5 bg-slate-900 text-white font-medium rounded-lg hover:bg-slate-800 shadow-md shadow-slate-200 transition-all"
             >
               Create Customer
             </button>
          </div>

        </form>
      </div>
    </div>
  );
};
