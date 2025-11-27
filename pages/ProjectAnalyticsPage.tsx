
import React, { useState } from 'react';
import { Project } from '../types';
import { Plus, Search, Building, User, Hash } from 'lucide-react';

interface ProjectAnalyticsPageProps {
  projects: Project[];
  onNavigate: (view: string) => void;
}

export const ProjectAnalyticsPage: React.FC<ProjectAnalyticsPageProps> = ({ projects, onNavigate }) => {
  const [searchTerm, setSearchTerm] = useState('');

  const filteredProjects = projects.filter(p => 
      p.companyName.toLowerCase().includes(searchTerm.toLowerCase()) || 
      p.shortName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.taxId.includes(searchTerm)
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Projects Management</h1>
          <p className="text-slate-500 mt-1">Manage project entities and details.</p>
        </div>
        <button 
            onClick={() => onNavigate('projects-new')}
            className="flex items-center px-6 py-3 bg-slate-900 text-white rounded-lg hover:bg-slate-800 font-medium shadow-md transition-all transform hover:scale-105"
        >
            <Plus className="w-4 h-4 mr-2" /> New Project
        </button>
      </div>

      {/* Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm mb-6">
          <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
              <input
                type="text"
                placeholder="Search projects by name, company, or tax ID..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 rounded-lg border border-slate-200 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
              />
          </div>
      </div>

      {/* Project List Table */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50">
            <h3 className="font-semibold text-slate-800">Project List</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-500 font-medium border-b border-slate-100">
              <tr>
                <th className="px-6 py-4">Company Full Name</th>
                <th className="px-6 py-4">Short Name</th>
                <th className="px-6 py-4">Type</th>
                <th className="px-6 py-4">Tax ID</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredProjects.map((project) => (
                <tr
                    key={project.id}
                    className="hover:bg-slate-50 transition-colors"
                >
                  <td className="px-6 py-4 font-bold text-slate-900">
                      {project.companyName}
                  </td>
                  <td className="px-6 py-4 text-slate-600">
                      {project.shortName}
                  </td>
                  <td className="px-6 py-4">
                      <div className="flex items-center">
                          {project.entityType === 'Company' ? (
                              <span className="inline-flex items-center px-2 py-1 bg-blue-50 text-blue-700 rounded text-xs font-medium border border-blue-100">
                                  <Building className="w-3 h-3 mr-1" /> Company
                              </span>
                          ) : (
                              <span className="inline-flex items-center px-2 py-1 bg-purple-50 text-purple-700 rounded text-xs font-medium border border-purple-100">
                                  <User className="w-3 h-3 mr-1" /> Individual
                              </span>
                          )}
                      </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center text-slate-500 font-mono text-xs">
                        <Hash className="w-3 h-3 mr-1 text-slate-400" />
                        {project.taxId}
                    </div>
                  </td>
                </tr>
              ))}
              
              {filteredProjects.length === 0 && (
                  <tr>
                      <td colSpan={4} className="px-6 py-12 text-center text-slate-500">
                          No projects found matching your search.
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
