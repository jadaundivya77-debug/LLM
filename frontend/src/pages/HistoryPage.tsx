import React, { useState, useEffect } from 'react';
import {
  History,
  GitBranch,
  Trash2,
  ExternalLink,
  Loader2,
  FileCode,
  Network,
  Clock,
  CheckCircle2,
} from 'lucide-react';
import { AnalysisStatusResponse } from '../types';
import { api } from '../services/api';
import { StatusBadge } from '../components/StatusBadge';

interface HistoryPageProps {
  onSelectAnalysis: (analysisId: string) => void;
}

export const HistoryPage: React.FC<HistoryPageProps> = ({ onSelectAnalysis }) => {
  const [history, setHistory] = useState<AnalysisStatusResponse[]>([]);
  const [loading, setLoading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fetchHistory = () => {
    setLoading(true);
    api
      .getAnalysisHistory()
      .then(setHistory)
      .catch(() => setHistory([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('Are you sure you want to delete this analysis and purge its workspace?')) {
      return;
    }
    setDeletingId(id);
    try {
      await api.deleteAnalysis(id);
      setHistory((prev) => prev.filter((item) => item.analysis_id !== id));
    } catch (err) {
      alert('Failed to delete analysis');
    } finally {
      setDeletingId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center p-16 space-y-3">
        <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
        <span className="text-xs text-slate-500 font-mono">Loading analysis history...</span>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6 animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <History className="w-5 h-5 text-slate-700" />
            <span>Analysis Session History</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            View previous repository submissions, inspect their extracted AST metadata, or purge temporary workspaces.
          </p>
        </div>
        <span className="text-xs font-mono text-slate-500 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200">
          {history.length} Sessions
        </span>
      </div>

      {history.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-400 space-y-2">
          <History className="w-8 h-8 mx-auto text-slate-300" />
          <h4 className="text-sm font-bold text-slate-700">No Analysis History Yet</h4>
          <p className="text-xs text-slate-500">
            Submit a public GitHub repository in the Repository Analysis tab to see past sessions here.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {history.map((record) => {
            const stats = record.summary_stats;
            return (
              <div
                key={record.analysis_id}
                onClick={() => onSelectAnalysis(record.analysis_id)}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs hover:border-blue-300 hover:shadow-xs transition-all cursor-pointer group flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <StatusBadge status={record.status} size="sm" />
                    <span className="text-xs font-mono font-bold text-slate-900 group-hover:text-blue-600 truncate">
                      {record.repository?.owner}/{record.repository?.repo_name}
                    </span>
                    <span className="text-2xs text-slate-400 font-mono">
                      (ID: {record.analysis_id})
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-2xs text-slate-500 font-mono">
                    <span className="flex items-center gap-1">
                      <GitBranch className="w-3 h-3 text-slate-400" />
                      {record.repository?.branch || 'main'}
                    </span>
                    <span>•</span>
                    <span className="truncate max-w-xs">{record.repository?.url}</span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3 text-slate-400" />
                      {new Date(record.created_at).toLocaleString()}
                    </span>
                  </div>
                </div>

                {/* Metrics */}
                {stats && (
                  <div className="flex items-center gap-4 text-xs font-mono border-t md:border-t-0 md:border-l border-slate-100 pt-3 md:pt-0 md:pl-5">
                    <div>
                      <div className="text-3xs uppercase text-slate-400">Files</div>
                      <div className="font-bold text-slate-800">
                        {stats.total_python_files ?? 0}
                      </div>
                    </div>
                    <div>
                      <div className="text-3xs uppercase text-slate-400">Functions</div>
                      <div className="font-bold text-slate-800">
                        {stats.total_functions ?? 0}
                      </div>
                    </div>
                    <div>
                      <div className="text-3xs uppercase text-slate-400">Edges</div>
                      <div className="font-bold text-blue-600">
                        {stats.resolved_call_edges ?? 0}
                      </div>
                    </div>
                  </div>
                )}

                {/* Actions */}
                <div className="flex items-center gap-2 flex-shrink-0">
                  <button
                    onClick={() => onSelectAnalysis(record.analysis_id)}
                    className="px-3 py-1.5 text-xs font-semibold text-blue-600 bg-blue-50/70 hover:bg-blue-100/70 rounded-lg border border-blue-200 transition-colors flex items-center gap-1.5"
                  >
                    <span>Inspect</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={(e) => handleDelete(record.analysis_id, e)}
                    disabled={deletingId === record.analysis_id}
                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors border border-transparent hover:border-rose-200"
                    title="Purge workspace"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
