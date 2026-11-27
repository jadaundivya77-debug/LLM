import React, { useEffect, useState } from 'react';
import {
  X,
  Code2,
  GitFork,
  ArrowRight,
  ShieldAlert,
  Layers,
  ChevronRight,
  Clock,
  Sparkles,
} from 'lucide-react';
import { FunctionInfo, FunctionDetailResponse } from '../types';
import { CodeViewer } from './CodeViewer';
import { api } from '../services/api';

interface FunctionDetailModalProps {
  functionInfo: FunctionInfo | null;
  analysisId: string;
  onClose: () => void;
  onSelectFunction?: (funcId: string) => void;
}

export const FunctionDetailModal: React.FC<FunctionDetailModalProps> = ({
  functionInfo,
  analysisId,
  onClose,
  onSelectFunction,
}) => {
  const [detail, setDetail] = useState<FunctionDetailResponse | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (functionInfo && analysisId) {
      setLoading(true);
      api
        .getFunctionDetail(analysisId, functionInfo.id)
        .then(setDetail)
        .catch(() => setDetail(null))
        .finally(() => setLoading(false));
    }
  }, [functionInfo, analysisId]);

  if (!functionInfo) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="flex flex-col w-full max-w-4xl max-h-[90vh] bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-start justify-between p-6 bg-slate-50/80 border-b border-slate-200">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="px-2.5 py-0.5 text-xs font-mono font-semibold bg-blue-50 text-blue-700 border border-blue-200 rounded-md">
                {functionInfo.is_method ? 'Class Method' : functionInfo.is_async ? 'Async Function' : 'Function'}
              </span>
              {functionInfo.class_name && (
                <span className="text-xs font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                  Class: {functionInfo.class_name}
                </span>
              )}
              {detail?.is_entry_point && (
                <span className="text-xs font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                  Potential Entry Point (0 Callers)
                </span>
              )}
            </div>
            <h2 className="text-lg font-bold font-mono text-slate-900">
              {functionInfo.qualified_name}
            </h2>
            <p className="text-xs text-slate-500 font-mono mt-0.5">
              {functionInfo.file_path} : L{functionInfo.start_line} - L{functionInfo.end_line}
            </p>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Metadata Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80">
              <span className="text-2xs uppercase tracking-wider font-semibold text-slate-400">
                In-Degree (Callers)
              </span>
              <p className="text-lg font-bold text-slate-800 mt-0.5">
                {detail ? detail.in_degree : '-'}
              </p>
            </div>
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80">
              <span className="text-2xs uppercase tracking-wider font-semibold text-slate-400">
                Out-Degree (Callees)
              </span>
              <p className="text-lg font-bold text-slate-800 mt-0.5">
                {detail ? detail.out_degree : '-'}
              </p>
            </div>
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80">
              <span className="text-2xs uppercase tracking-wider font-semibold text-slate-400">
                Reachable Ancestors
              </span>
              <p className="text-lg font-bold text-slate-800 mt-0.5">
                {detail ? detail.reachable_callers_count : '-'}
              </p>
            </div>
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80">
              <span className="text-2xs uppercase tracking-wider font-semibold text-slate-400">
                Reachable Dependents
              </span>
              <p className="text-lg font-bold text-slate-800 mt-0.5">
                {detail ? detail.reachable_callees_count : '-'}
              </p>
            </div>
          </div>

          {/* Parameters & Return Type */}
          <div className="space-y-2">
            <h4 className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
              Signature & Parameters
            </h4>
            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-xs font-mono space-y-2">
              <div className="text-slate-700">
                <span className="text-blue-600">def</span> {functionInfo.name}(
                {functionInfo.parameters.map((p, idx) => (
                  <span key={idx}>
                    {idx > 0 && ', '}
                    <span className="font-semibold text-slate-900">{p.name}</span>
                    {p.annotation && (
                      <span className="text-slate-500">: {p.annotation}</span>
                    )}
                    {p.default_value && (
                      <span className="text-slate-500"> = {p.default_value}</span>
                    )}
                  </span>
                ))}
                )
                {functionInfo.return_annotation && (
                  <span className="text-indigo-600 font-semibold">
                    {' -> '}{functionInfo.return_annotation}
                  </span>
                )}
              </div>

              {functionInfo.decorators.length > 0 && (
                <div className="pt-2 border-t border-slate-200/60 flex items-center gap-2">
                  <span className="text-slate-400 text-2xs uppercase tracking-wider">Decorators:</span>
                  <div className="flex flex-wrap gap-1">
                    {functionInfo.decorators.map((dec, i) => (
                      <span key={i} className="px-2 py-0.5 text-2xs bg-amber-50 text-amber-800 border border-amber-200 rounded">
                        @{dec}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Security Heuristic Indicators (Transparent Heuristics, NOT confirmed vulnerabilities) */}
          {functionInfo.heuristic_indicators.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-800">
                <ShieldAlert className="w-4 h-4 text-amber-600" />
                <span>Heuristic Security Indicators ({functionInfo.heuristic_indicators.length})</span>
                <span className="text-2xs font-normal text-slate-500 ml-1">
                  (Static pattern indicators — not confirmed vulnerabilities)
                </span>
              </div>
              <div className="space-y-2">
                {functionInfo.heuristic_indicators.map((h, i) => (
                  <div
                    key={i}
                    className="p-3 bg-amber-50/60 border border-amber-200/80 rounded-xl text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-amber-900">{h.category}</span>
                      <span className="text-2xs font-mono text-amber-700 bg-amber-100/70 px-1.5 py-0.5 rounded">
                        Match: {h.pattern}
                      </span>
                    </div>
                    <p className="text-amber-800/90 text-2xs">{h.description}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Call Graph Connectivity: Callers & Callees */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Direct Callers */}
            <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-2xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">Direct Callers</span>
                <span className="text-2xs px-2 py-0.5 bg-slate-100 text-slate-600 font-medium rounded-full">
                  {detail?.direct_callers.length || 0}
                </span>
              </div>
              <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
                {detail && detail.direct_callers.length > 0 ? (
                  detail.direct_callers.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => onSelectFunction?.(c.id)}
                      className="w-full text-left p-2 rounded-lg bg-slate-50 hover:bg-blue-50 border border-slate-200 hover:border-blue-200 transition-colors flex items-center justify-between group"
                    >
                      <div className="truncate">
                        <span className="font-mono text-xs font-medium text-slate-800 group-hover:text-blue-700">
                          {c.qualified_name}
                        </span>
                        <div className="text-2xs text-slate-400 font-mono truncate">{c.file_path}</div>
                      </div>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-600 flex-shrink-0" />
                    </button>
                  ))
                ) : (
                  <p className="text-xs text-slate-400 italic py-2">
                    No callers found in resolved graph (potential entry point).
                  </p>
                )}
              </div>
            </div>

            {/* Direct Callees */}
            <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-2xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">Direct Callees</span>
                <span className="text-2xs px-2 py-0.5 bg-slate-100 text-slate-600 font-medium rounded-full">
                  {detail?.direct_callees.length || 0}
                </span>
              </div>
              <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
                {detail && detail.direct_callees.length > 0 ? (
                  detail.direct_callees.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => onSelectFunction?.(c.id)}
                      className="w-full text-left p-2 rounded-lg bg-slate-50 hover:bg-blue-50 border border-slate-200 hover:border-blue-200 transition-colors flex items-center justify-between group"
                    >
                      <div className="truncate">
                        <span className="font-mono text-xs font-medium text-slate-800 group-hover:text-blue-700">
                          {c.qualified_name}
                        </span>
                        <div className="text-2xs text-slate-400 font-mono truncate">{c.file_path}</div>
                      </div>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-600 flex-shrink-0" />
                    </button>
                  ))
                ) : (
                  <p className="text-xs text-slate-400 italic py-2">
                    No outgoing resolved calls (leaf function).
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Actual Source Code Snippet */}
          <div className="space-y-2">
            <h4 className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
              Real Source Code
            </h4>
            <CodeViewer
              code={functionInfo.source_code}
              filePath={functionInfo.file_path}
              startLine={functionInfo.start_line}
              maxHeight="320px"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
