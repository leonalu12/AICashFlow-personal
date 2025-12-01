
import React, { useState } from 'react';
import { Project, Contract } from '../types';
import { Plus, Search, FileText, ChevronRight } from 'lucide-react';
import { ContractDetailModal } from '../components/ContractDetailModal';

interface ProjectAnalyticsPageProps {
  projects: Project[];
  contracts: Contract[];
  onNavigate: (view: string) => void;
}

export const ProjectAnalyticsPage: React.FC<ProjectAnalyticsPageProps> = ({ projects, contracts, onNavigate }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedContract, setSelectedContract] = useState<Contract | null>(null);
  const [localContracts, setLocalContracts] = useState<Contract[]>(contracts);

  const filteredProjects = projects.filter(p =>
      p.companyName.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Get contracts related to a specific project
  const getProjectContracts = (project: Project) => {
    return localContracts.filter(c => c.projectId === project.id && !c.archived);
  };

  const handleUpdateContract = (updatedContract: Contract) => {
    setLocalContracts(prev => prev.map(c => c.id === updatedContract.id ? updatedContract : c));
    setSelectedContract(updatedContract);
  };

  const handleDeleteContract = (id: string) => {
    setLocalContracts(prev => prev.filter(c => c.id !== id));
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Projects Management</h1>
          <p className="text-slate-500 mt-1">Manage project entities and details.</p>
        </div>
        <button
            onClick={() => onNavigate('projects-new')}
            className="flex items-center gap-2 px-6 py-2.5 bg-slate-900 text-white rounded-lg hover:bg-slate-800 font-medium shadow-md transition-all"
        >
            <Plus className="w-4 h-4" /> New Project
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

      {/* Project List */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-500 font-medium border-b border-slate-200">
              <tr>
                <th className="px-6 py-4">Project Name</th>
                <th className="px-6 py-4">Related Contracts</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredProjects.map((project) => {
                const projectContracts = getProjectContracts(project);

                return (
                  <tr key={project.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-6 py-4 font-bold text-slate-900 align-top">
                      {project.name}
                    </td>
                    <td className="px-6 py-4">
                      {projectContracts.length > 0 ? (
                        <div className="flex flex-wrap gap-2">
                          {projectContracts.map((contract) => (
                            <button
                              key={contract.id}
                              onClick={() => setSelectedContract(contract)}
                              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg border border-blue-200 hover:border-blue-300 transition-all text-sm font-medium group"
                            >
                              <FileText className="w-4 h-4" />
                              <span>{contract.contractNumber}</span>
                              <ChevronRight className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity" />
                            </button>
                          ))}
                        </div>
                      ) : (
                        <span className="text-slate-400 text-sm italic">No contracts</span>
                      )}
                    </td>
                  </tr>
                );
              })}

              {filteredProjects.length === 0 && (
                <tr>
                  <td colSpan={2} className="px-6 py-12 text-center text-slate-500">
                    No projects found matching your search.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Contract Detail Modal */}
      {selectedContract && (
        <ContractDetailModal
          contract={selectedContract}
          onClose={() => setSelectedContract(null)}
          onUpdate={handleUpdateContract}
          onDelete={handleDeleteContract}
        />
      )}
    </div>
  );
};
