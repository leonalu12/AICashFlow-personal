
import React, { useEffect, useRef, useState } from 'react';
import { Project, Contract, Theme } from '../types';
import { Plus, Search, FileText, ChevronRight } from 'lucide-react';

interface ProjectAnalyticsPageProps {
  projects: Project[];
  contracts: Contract[];
  onNavigate: (view: string) => void;
  onOpenContract: (contractId: string) => void;
  theme: Theme;
}

export const ProjectAnalyticsPage: React.FC<ProjectAnalyticsPageProps> = ({ projects, contracts, onNavigate, onOpenContract, theme }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [openProjectId, setOpenProjectId] = useState<string | null>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  // Theme Helpers
  const isDark = theme === 'dark';
  const bgMain = isDark ? 'bg-[#0a0a0a]' : 'bg-[#f0f0f0]';
  const bgPanel = isDark ? 'bg-[#111]' : 'bg-white';
  const borderMain = isDark ? 'border-[#333]' : 'border-black';
  const textPrimary = isDark ? 'text-white' : 'text-black';
  const textSecondary = isDark ? 'text-[#888]' : 'text-slate-600';
  const shadowStyle = isDark ? '' : 'shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]';

  const filteredProjects = projects.filter(p =>
    p.companyName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.name?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getProjectContracts = (project: Project) => {
    // Prefer explicit relationship from API (/api/projects includes contracts[])
    if (project.contracts && project.contracts.length > 0) return project.contracts;

    // Fallback to global contracts array by projectId
    const byProjectId = contracts.filter(c => c.projectId && c.projectId === project.id);
    if (byProjectId.length > 0) return byProjectId;

    // 不再用“名字匹配”来猜关联，避免显示错误的真实数据
    return [];
  };

  useEffect(() => {
    if (!openProjectId) return;

    const onDocMouseDown = (event: MouseEvent) => {
      if (!popoverRef.current) return;
      if (!popoverRef.current.contains(event.target as Node)) {
        setOpenProjectId(null);
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpenProjectId(null);
    };

    document.addEventListener('mousedown', onDocMouseDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocMouseDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [openProjectId]);

  return (
    <div className={`h-full ${bgMain} ${textPrimary} font-sans flex flex-col p-6 gap-6`}>

      {/* Header Section */}
      <div className={`flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b-4 ${borderMain} pb-6`}>
        <div>
          <h1 className="text-2xl md:text-3xl font-black uppercase tracking-tighter leading-none">
            Projects
          </h1>
          <p className={`font-mono font-bold text-sm ${textSecondary} mt-2 uppercase`}>// Manage project entities and details</p>
        </div>
        <button
          onClick={() => onNavigate('projects-new')}
          className={`
                flex items-center gap-2 px-5 py-2
                bg-[#ccff00] text-black font-black uppercase tracking-widest text-sm
                border-2 border-black ${shadowStyle}
                hover:-translate-y-1 hover:shadow-none transition-all
            `}
        >
          <Plus className="w-4 h-4" /> New Project
        </button>
      </div>

      {/* Search Bar */}
      <div className={`
          ${bgPanel} p-1 rounded-none border-2 ${borderMain} ${shadowStyle} mb-2
      `}>
        <div className="relative">
          <div className={`absolute left-0 top-0 bottom-0 w-10 flex items-center justify-center border-r-2 ${borderMain}`}>
            <Search className={`w-4 h-4 ${textSecondary}`} />
          </div>
          <input
            type="text"
            placeholder="SEARCH PROJECTS BY NAME, COMPANY, OR ID..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className={`
                    w-full pl-12 pr-4 py-2
                    bg-transparent border-none outline-none
                    font-mono font-bold uppercase text-xs ${textPrimary} placeholder:opacity-40
                `}
          />
        </div>
      </div>

      {/* Project List Table */}
      <div className={`
          ${bgPanel} border-2 ${borderMain} ${shadowStyle} overflow-hidden flex-1 flex flex-col
      `}>
        <div className="overflow-x-auto flex-1">
          <table className="w-full text-left text-sm">
            <thead className={`${isDark ? 'bg-[#1a1a1a]' : 'bg-slate-50'} ${textSecondary} font-black uppercase tracking-wider border-b-2 ${borderMain}`}>
              <tr>
                <th className="px-4 py-3 text-xs">Project Name</th>
                <th className="px-4 py-3 text-xs">Related Contracts</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isDark ? 'divide-[#333]' : 'divide-black/10'}`}>
              {filteredProjects.map((project) => {
                const projectContracts = getProjectContracts(project);
                const isPopoverOpen = openProjectId === project.id;

                return (
                  <tr key={project.id} className={`group transition-colors ${isDark ? 'hover:bg-[#222]' : 'hover:bg-yellow-50'}`}>
                    <td className="px-4 py-3">
                      <span className={`text-sm font-bold uppercase ${textPrimary}`}>
                        {project.name}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {projectContracts.length === 0 && (
                        <span className={`font-mono text-xs font-bold opacity-40 uppercase ${textSecondary}`}>// No contracts</span>
                      )}

                      {projectContracts.length === 1 && (
                        <a
                          href="#/contracts"
                          onClick={(e) => {
                            e.preventDefault();
                            onOpenContract(projectContracts[0].id);
                          }}
                          className={`
                            inline-flex items-center gap-1.5 px-2 py-1
                            border-2 ${borderMain}
                            ${isDark ? 'bg-[#111] hover:bg-[#ccff00] hover:text-black' : 'bg-white hover:bg-black hover:text-[#ccff00]'}
                            transition-all font-mono text-xs font-bold uppercase
                          `}
                        >
                          <FileText className="w-3 h-3" />
                          <span>{projectContracts[0].contractNumber}</span>
                          <ChevronRight className="w-3 h-3 opacity-50" />
                        </a>
                      )}

                      {projectContracts.length > 1 && (
                        <div className="relative inline-block">
                          <button
                            type="button"
                            aria-haspopup="dialog"
                            aria-expanded={isPopoverOpen}
                            onClick={() => setOpenProjectId(prev => prev === project.id ? null : project.id)}
                            className={`
                              inline-flex items-center gap-1.5 px-2 py-1
                              border-2 ${borderMain}
                              ${isDark ? 'bg-[#111] hover:bg-[#ccff00] hover:text-black' : 'bg-white hover:bg-black hover:text-[#ccff00]'}
                              transition-all font-mono text-xs font-bold uppercase
                            `}
                          >
                            <FileText className="w-3 h-3" />
                            <span>{projectContracts.length} contracts</span>
                            <ChevronRight className={`w-3 h-3 opacity-50 transition-transform ${isPopoverOpen ? 'rotate-90' : ''}`} />
                          </button>

                          {isPopoverOpen && (
                            <div
                              ref={popoverRef}
                              role="dialog"
                              aria-label="Related contracts"
                              className={`
                                absolute right-0 mt-2 w-72 max-w-[75vw]
                                border-2 ${borderMain}
                                ${isDark ? 'bg-[#111] text-white' : 'bg-white text-black'}
                                ${shadowStyle}
                                z-50
                              `}
                            >
                              <div className={`px-3 py-2 border-b-2 ${borderMain} font-mono font-black uppercase text-[11px] ${textSecondary}`}>
                                Related contracts ({projectContracts.length})
                              </div>
                              <div className="max-h-64 overflow-auto">
                                {projectContracts.map((contract) => (
                                  <a
                                    key={contract.id}
                                    href="#/contracts"
                                    onClick={(e) => {
                                      e.preventDefault();
                                      setOpenProjectId(null);
                                      onOpenContract(contract.id);
                                    }}
                                    className={`
                                      flex items-center justify-between gap-2 px-3 py-2
                                      border-b ${isDark ? 'border-[#333]' : 'border-black/10'}
                                      hover:${isDark ? 'bg-[#222]' : 'bg-yellow-50'}
                                      font-mono font-bold uppercase text-xs
                                    `}
                                  >
                                    <span className="truncate">{contract.contractNumber}</span>
                                    <ChevronRight className="w-3 h-3 opacity-60 flex-shrink-0" />
                                  </a>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}

              {filteredProjects.length === 0 && (
                <tr>
                  <td colSpan={2} className={`px-6 py-12 text-center font-mono font-bold uppercase ${textSecondary}`}>
                    No projects found matching query.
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
