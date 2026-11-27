import React from 'react';
import {
  Code,
  GitBranch,
  Layers,
  Network,
  History,
  FileSearch,
  CheckCircle2,
  ExternalLink,
} from 'lucide-react';
import { AnalysisStatusResponse } from '../types';

export type ActiveTab = 'overview' | 'analysis' | 'ast' | 'callgraph' | 'history';

interface SidebarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  currentAnalysis: AnalysisStatusResponse | null;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  currentAnalysis,
}) => {
  const navItems: { id: ActiveTab; label: string; icon: React.ReactNode }[] = [
    {
      id: 'overview',
      label: 'Overview',
      icon: <Layers className="w-4 h-4" />,
    },
    {
      id: 'analysis',
      label: 'Repository Analysis',
      icon: <GitBranch className="w-4 h-4" />,
    },
    {
      id: 'ast',
      label: 'AST Explorer',
      icon: <FileSearch className="w-4 h-4" />,
    },
    {
      id: 'callgraph',
      label: 'Call Graph',
      icon: <Network className="w-4 h-4" />,
    },
    {
      id: 'history',
      label: 'Analysis History',
      icon: <History className="w-4 h-4" />,
    },
  ];

  return (
    <aside className="w-64 bg-white border-r border-slate-200 flex flex-col flex-shrink-0 h-screen select-none">
      {/* Brand Logo Header */}
      <div className="p-5 border-b border-slate-100 flex items-center gap-3">
        <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-sm shadow-blue-500/20">
          <Code className="w-5 h-5" />
        </div>
        <div>
          <div className="flex items-center gap-1.5">
            <span className="font-bold text-slate-900 tracking-tight text-base">
              CodeScope
            </span>
            <span className="text-3xs font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
              MVP
            </span>
          </div>
          <span className="text-2xs text-slate-400 font-medium block">
            AI Security Scaffolding
          </span>
        </div>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        <div className="px-3 pb-2 text-3xs font-semibold uppercase tracking-wider text-slate-400">
          Platform Pipeline
        </div>
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium transition-all ${
                isActive
                  ? 'bg-blue-50 text-blue-700 font-semibold shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <span className={isActive ? 'text-blue-600' : 'text-slate-400'}>
                {item.icon}
              </span>
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Active Repository Card in Sidebar Footer */}
      {currentAnalysis?.repository && (
        <div className="p-3 m-3 bg-slate-50/80 rounded-xl border border-slate-200/80 text-xs">
          <div className="flex items-center justify-between text-2xs text-slate-500 mb-1">
            <span className="font-medium">Active Repo</span>
            <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold">
              <CheckCircle2 className="w-3 h-3" />
              {currentAnalysis.status === 'completed' ? 'Analyzed' : 'In Progress'}
            </span>
          </div>
          <p className="font-semibold text-slate-800 truncate font-mono">
            {currentAnalysis.repository.owner}/{currentAnalysis.repository.repo_name}
          </p>
          <div className="flex items-center gap-2 mt-1 text-2xs text-slate-500 font-mono">
            <span>branch: {currentAnalysis.repository.branch || 'main'}</span>
            <span>•</span>
            <span>{currentAnalysis.repository.python_files_count} py files</span>
          </div>
        </div>
      )}

      {/* Footer Info */}
      <div className="p-4 border-t border-slate-100 text-2xs text-slate-400 flex items-center justify-between">
        <span>Stages 1 – 3 Functional</span>
        <span>v1.0.0</span>
      </div>
    </aside>
  );
};
