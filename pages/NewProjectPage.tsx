
import React, { useState } from 'react';
import { Project } from '../types';
import { ChevronLeft, Building, Hash, FileText } from 'lucide-react';

interface NewProjectPageProps {
  onSave: (project: Project) => void;
  onCancel: () => void;
}

export const NewProjectPage: React.FC<NewProjectPageProps> = ({ onSave, onCancel }) => {
  const [formData, setFormData] = useState<{
    entityType: 'Company' | 'Individual';
    companyName: string;
    shortName: string;
    taxId: string;
  }>({
    entityType: 'Company',
    companyName: '',
    shortName: '',
    taxId: ''
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const newProject: Project = {
      id: `p${Date.now()}`,
      name: formData.shortName, // Using short name as display name
      shortName: formData.shortName,
      companyName: formData.companyName,
      entityType: formData.entityType,
      taxId: formData.taxId,
      logo: 'blue',
      totalRevenue: 0,
      activeContracts: 0,
      outstandingAmount: 0,
      healthScore: 100
    };
    onSave(newProject);
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <button onClick={onCancel} className="flex items-center text-slate-500 hover:text-slate-800 mb-6 transition-colors">
        <ChevronLeft className="w-4 h-4 mr-1" /> Back to Project List
      </button>
      
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="bg-slate-50 p-6 border-b border-slate-100">
           <h1 className="text-2xl font-bold text-slate-900">New Project</h1>
           <p className="text-slate-500 mt-1">Create a new entity profile.</p>
        </div>
        
        <form onSubmit={handleSubmit} className="p-8 space-y-8">
           {/* Section 1 */}
           <div>
               <div className="flex items-start mb-6">
                 <div className="w-10 h-10 bg-blue-100 text-blue-600 rounded-lg flex items-center justify-center mr-4 mt-1">
                    <Building className="w-5 h-5" />
                 </div>
                 <div>
                    <h3 className="text-lg font-bold text-slate-900">Project Details</h3>
                    <p className="text-sm text-slate-500">Enter the official entity information.</p>
                 </div>
               </div>

               <div className="grid grid-cols-1 gap-6 pl-0 md:pl-14">
                   
                   {/* Type Selection */}
                   <div className="space-y-2">
                       <label className="text-sm font-medium text-slate-700">Type <span className="text-red-500">*</span></label>
                       <div className="flex space-x-4">
                           <label className={`flex-1 border rounded-lg p-3 cursor-pointer transition-all flex items-center justify-center ${formData.entityType === 'Company' ? 'bg-blue-50 border-blue-500 text-blue-700 font-medium' : 'hover:bg-slate-50 border-slate-200 text-slate-600'}`}>
                               <input 
                                   type="radio" 
                                   name="entityType" 
                                   value="Company" 
                                   checked={formData.entityType === 'Company'} 
                                   onChange={() => setFormData({...formData, entityType: 'Company'})}
                                   className="hidden"
                               />
                               Company
                           </label>
                           <label className={`flex-1 border rounded-lg p-3 cursor-pointer transition-all flex items-center justify-center ${formData.entityType === 'Individual' ? 'bg-blue-50 border-blue-500 text-blue-700 font-medium' : 'hover:bg-slate-50 border-slate-200 text-slate-600'}`}>
                               <input 
                                   type="radio" 
                                   name="entityType" 
                                   value="Individual" 
                                   checked={formData.entityType === 'Individual'} 
                                   onChange={() => setFormData({...formData, entityType: 'Individual'})}
                                   className="hidden"
                               />
                               Individual
                           </label>
                       </div>
                   </div>

                   {/* Company Full Name */}
                   <div className="space-y-2">
                       <label className="text-sm font-medium text-slate-700">Company Full Name <span className="text-red-500">*</span></label>
                       <input 
                         required
                         type="text" 
                         className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" 
                         placeholder="e.g. Acme Corporation Limited"
                         value={formData.companyName}
                         onChange={e => setFormData({...formData, companyName: e.target.value})}
                       />
                   </div>

                   {/* Short Name & Tax ID */}
                   <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                       <div className="space-y-2">
                           <label className="text-sm font-medium text-slate-700 flex items-center">
                               <FileText className="w-4 h-4 mr-1 text-slate-400" />
                               Short Name
                           </label>
                           <input 
                             required
                             type="text" 
                             className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" 
                             placeholder="e.g. Acme Corp"
                             value={formData.shortName}
                             onChange={e => setFormData({...formData, shortName: e.target.value})}
                           />
                       </div>
                       <div className="space-y-2">
                           <label className="text-sm font-medium text-slate-700 flex items-center">
                               <Hash className="w-4 h-4 mr-1 text-slate-400" />
                               Tax ID
                           </label>
                           <input 
                             required
                             type="text" 
                             className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none font-mono text-sm" 
                             placeholder="e.g. 123-456-789"
                             value={formData.taxId}
                             onChange={e => setFormData({...formData, taxId: e.target.value})}
                           />
                       </div>
                   </div>

               </div>
           </div>

           <div className="pt-6 border-t border-slate-100 flex justify-end gap-4">
               <button type="button" onClick={onCancel} className="px-6 py-2.5 text-slate-600 font-medium hover:bg-slate-50 rounded-lg">
                   Cancel
               </button>
               <button type="submit" className="px-6 py-2.5 bg-slate-900 text-white font-medium rounded-lg hover:bg-slate-800 shadow-md">
                   Create Project
               </button>
           </div>
        </form>
      </div>
    </div>
  );
};
