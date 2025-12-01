
import React, { useState } from 'react';
import { Project } from '../types';
import { ChevronLeft, Briefcase } from 'lucide-react';

interface NewProjectPageProps {
  onSave: (project: Project) => void;
  onCancel: () => void;
}

export const NewProjectPage: React.FC<NewProjectPageProps> = ({ onSave, onCancel }) => {
  const [projectName, setProjectName] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const newProject: Project = {
      id: `p${Date.now()}`,
      name: projectName,
      shortName: projectName,
      companyName: projectName,
      entityType: 'Company',
      taxId: `${Date.now()}`,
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
           <p className="text-slate-500 mt-1">Create a new project.</p>
        </div>

        <form onSubmit={handleSubmit} className="p-8">
           <div>
               <div className="flex items-start mb-6">
                 <div className="w-10 h-10 bg-blue-100 text-blue-600 rounded-lg flex items-center justify-center mr-4 mt-1">
                    <Briefcase className="w-5 h-5" />
                 </div>
                 <div>
                    <h3 className="text-lg font-bold text-slate-900">Project Details</h3>
                    <p className="text-sm text-slate-500">Enter the project name.</p>
                 </div>
               </div>

               <div className="pl-0 md:pl-14">
                   <div className="space-y-2">
                       <label className="text-sm font-medium text-slate-700">
                           Project Name <span className="text-red-500">*</span>
                       </label>
                       <input
                         required
                         type="text"
                         className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none text-lg"
                         placeholder="e.g. Mobile App Development"
                         value={projectName}
                         onChange={e => setProjectName(e.target.value)}
                         autoFocus
                       />
                   </div>
               </div>
           </div>

           <div className="pt-8 flex justify-end gap-4">
               <button type="button" onClick={onCancel} className="px-8 py-2.5 text-slate-600 font-medium hover:bg-slate-100 rounded-lg transition-colors">
                   Cancel
               </button>
               <button
                 type="submit"
                 className="px-8 py-2.5 bg-slate-900 text-white font-medium rounded-lg hover:bg-slate-800 shadow-md shadow-slate-200 transition-all"
               >
                   Create Project
               </button>
           </div>
        </form>
      </div>
    </div>
  );
};
