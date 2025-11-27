
import React, { useState } from 'react';
import { Search, Plus, Building, Mail, MapPin, Hash } from 'lucide-react';
import { Customer, Contract } from '../types';

interface CustomerInsightsPageProps {
  customers: Customer[];
  contracts: Contract[];
  setContracts: React.Dispatch<React.SetStateAction<Contract[]>>;
  onNavigate: (view: string) => void;
}

export const CustomerInsightsPage: React.FC<CustomerInsightsPageProps> = ({ customers, onNavigate }) => {
  const [searchTerm, setSearchTerm] = useState('');

  const filteredCustomers = customers.filter(c => {
    const matchesSearch = c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          c.company.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          c.legalName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          c.taxId.includes(searchTerm);
    return matchesSearch;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 gap-4">
        <div>
            <h1 className="text-2xl font-bold text-slate-900">Customers Management</h1>
            <p className="text-slate-500">View and manage customer identities.</p>
        </div>
        <div>
             <button 
                onClick={() => onNavigate('customers-new')}
                className="flex items-center px-6 py-3 bg-slate-900 text-white rounded-lg hover:bg-slate-800 font-medium shadow-md transition-all transform hover:scale-105"
             >
                <Plus className="w-4 h-4 mr-2" /> New Customer
             </button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm mb-6">
          <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
              <input
                type="text"
                placeholder="Search customers by name, tax ID, or email..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 rounded-lg border border-slate-200 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
              />
          </div>
      </div>

      {/* Customer List Table */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50">
            <h3 className="font-semibold text-slate-800">Customer List</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-500 font-medium border-b border-slate-100">
              <tr>
                <th className="px-6 py-4">Identity Details (Legal / Trading)</th>
                <th className="px-6 py-4">Registration / Tax ID</th>
                <th className="px-6 py-4">Address</th>
                <th className="px-6 py-4">Primary Contact</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredCustomers.map((customer) => (
                <tr
                    key={customer.id}
                    className="hover:bg-slate-50 transition-colors"
                >
                  <td className="px-6 py-4">
                    <div className="flex items-start">
                        <div className="mt-1 mr-3 text-slate-400">
                            <Building className="w-4 h-4" />
                        </div>
                        <div>
                            <div className="font-bold text-slate-900">{customer.legalName}</div>
                            {customer.tradingName && (
                                <div className="text-slate-500 text-xs mt-0.5">Trading as: {customer.tradingName}</div>
                            )}
                        </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center text-slate-700 font-mono text-xs bg-slate-100 px-2 py-1 rounded w-fit">
                        <Hash className="w-3 h-3 mr-1 text-slate-400" />
                        {customer.taxId}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-slate-600">
                     {customer.address ? (
                         <div className="flex items-center">
                             <MapPin className="w-3.5 h-3.5 mr-1.5 text-slate-400" />
                             {customer.address}
                         </div>
                     ) : (
                         <span className="text-slate-400 italic">No address provided</span>
                     )}
                  </td>
                  <td className="px-6 py-4">
                     <div className="flex items-center text-blue-600">
                         <Mail className="w-3.5 h-3.5 mr-1.5" />
                         {customer.email}
                     </div>
                  </td>
                </tr>
              ))}
              
              {filteredCustomers.length === 0 && (
                  <tr>
                      <td colSpan={4} className="px-6 py-12 text-center text-slate-500">
                          No customers found matching your search.
                      </td>
                  </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
