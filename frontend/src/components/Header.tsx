import React from 'react';
import { GitBranch, Shield, RefreshCw } from 'lucide-react';
import { AnalysisStatusResponse } from '../types';
import { StatusBadge } from './StatusBadge';

interface HeaderProps {
  currentAnalysis: AnalysisStatusResponse | null;
  onRefresh?: () => void;
  isRefreshing?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  currentAnalysis,
  onRefresh,
  isRefreshing,
}) => {
  return (
    <header className="h-16 bg-white border-b border-slate-200 px-8 flex items-center justify-between flex-shrink-0">
      <div>
        <h1 className="text-sm font-semibold text-slate-800 flex items-center gap-2">
          <span>CodeScope</span>
          <span className="text-slate-300">•</span>
          <span className="text-slate-500 font-normal">
            AI Security Scaffolding Platform
          </span>
        </h1>
        <p className="text-2xs text-slate-400">
          Shallow Git Ingestion &bull; Static AST Extraction &bull; NetworkX Call Graph Generation
        </p>
      </div>

      <div className="flex items-center gap-3">
        {currentAnalysis ? (
          <div className="flex items-center gap-3">
            {currentAnalysis.repository && (
              <div className="hidden sm:flex items-center gap-1.5 px-3 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono text-slate-700">
                <GitBranch className="w-3.5 h-3.5 text-slate-400" />
                <span>
                  {currentAnalysis.repository.owner}/{currentAnalysis.repository.repo_name}
                </span>
              </div>
            )}
            <StatusBadge status={currentAnalysis.status} />
            {onRefresh && (
              <button
                onClick={onRefresh}
                disabled={isRefreshing}
                className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-50 rounded-lg transition-colors border border-transparent hover:border-slate-200"
                title="Refresh Status"
              >
                <RefreshCw
                  className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-blue-600' : ''}`}
                />
              </button>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <Shield className="w-4 h-4 text-slate-400" />
            <span>Ready for ingestion</span>
          </div>
        )}
      </div>
    </header>
  );
};
