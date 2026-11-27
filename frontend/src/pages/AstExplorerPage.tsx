import React, { useState, useEffect } from 'react';
import {
  Search,
  Code2,
  Layers,
  Share2,
  AlertTriangle,
  ChevronRight,
  ShieldAlert,
  Loader2,
  Filter,
  FileCode,
} from 'lucide-react';
import {
  AnalysisStatusResponse,
  AstAnalysisResult,
  FunctionInfo,
  ClassInfo,
  ImportInfo,
  ParsingFailure,
} from '../types';
import { api } from '../services/api';
import { FunctionDetailModal } from '../components/FunctionDetailModal';

interface AstExplorerPageProps {
  currentAnalysis: AnalysisStatusResponse | null;
}

type AstTab = 'functions' | 'classes' | 'imports' | 'failures';

export const AstExplorerPage: React.FC<AstExplorerPageProps> = ({ currentAnalysis }) => {
  const [astData, setAstData] = useState<AstAnalysisResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<AstTab>('functions');
  const [search, setSearch] = useState('');
  const [methodsOnly, setMethodsOnly] = useState<boolean | null>(null);
  const [heuristicsOnly, setHeuristicsOnly] = useState(false);
  const [selectedFunction, setSelectedFunction] = useState<FunctionInfo | null>(null);

  useEffect(() => {
    if (currentAnalysis?.analysis_id) {
      setLoading(true);
      api
        .getAstAnalysis(currentAnalysis.analysis_id)
        .then(setAstData)
        .catch(() => setAstData(null))
        .finally(() => setLoading(false));
    }
  }, [currentAnalysis?.analysis_id, currentAnalysis?.status]);

  if (!currentAnalysis) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500 shadow-sm max-w-xl mx-auto mt-12 space-y-3">
        <Code2 className="w-10 h-10 text-slate-300 mx-auto" />
        <h3 className="text-base font-bold text-slate-800">No Repository Analyzed</h3>
        <p className="text-xs text-slate-500">
          Submit and ingest a repository first in the Repository Analysis tab to explore AST nodes.
        </p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center p-16 space-y-3">
        <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
        <span className="text-xs text-slate-500 font-mono">Fetching extracted AST data...</span>
      </div>
    );
  }

  const functions = astData?.functions || [];
  const classes = astData?.classes || [];
  const imports = astData?.imports || [];
  const failures = astData?.parsing_failures || [];

  // Filter functions
  const filteredFunctions = functions.filter((f) => {
    const matchesSearch =
      f.name.toLowerCase().includes(search.toLowerCase()) ||
      f.qualified_name.toLowerCase().includes(search.toLowerCase()) ||
      f.file_path.toLowerCase().includes(search.toLowerCase());
    const matchesMethod = methodsOnly === null ? true : f.is_method === methodsOnly;
    const matchesHeuristic = heuristicsOnly ? f.heuristic_indicators.length > 0 : true;
    return matchesSearch && matchesMethod && matchesHeuristic;
  });

  // Filter classes
  const filteredClasses = classes.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.file_path.toLowerCase().includes(search.toLowerCase())
  );

  // Filter imports
  const filteredImports = imports.filter(
    (i) =>
      (i.module && i.module.toLowerCase().includes(search.toLowerCase())) ||
      i.names.some((n) => n.toLowerCase().includes(search.toLowerCase())) ||
      i.source_file.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-in fade-in duration-200">
      {/* Header & Tabs */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              AST Static Code Explorer
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Inspect real functions, classes, imports, and syntax failures extracted from{' '}
              <code className="text-slate-700 font-mono font-medium">
                {currentAnalysis.repository?.repo_name}
              </code>
            </p>
          </div>

          {/* Search Box */}
          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search ${activeTab}...`}
              className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
          <button
            onClick={() => setActiveTab('functions')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'functions'
                ? 'bg-blue-50 text-blue-700 shadow-2xs'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            <span>Functions ({functions.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('classes')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'classes'
                ? 'bg-blue-50 text-blue-700 shadow-2xs'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Classes ({classes.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('imports')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'imports'
                ? 'bg-blue-50 text-blue-700 shadow-2xs'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Imports ({imports.length})</span>
          </button>

          {failures.length > 0 && (
            <button
              onClick={() => setActiveTab('failures')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                activeTab === 'failures'
                  ? 'bg-rose-50 text-rose-700 shadow-2xs'
                  : 'text-rose-600 hover:bg-rose-50/50'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5 text-rose-500" />
              <span>Parsing Failures ({failures.length})</span>
            </button>
          )}
        </div>

        {/* Function Filters */}
        {activeTab === 'functions' && (
          <div className="flex flex-wrap items-center gap-2 pt-1 text-2xs">
            <span className="text-slate-400 font-semibold uppercase tracking-wider flex items-center gap-1">
              <Filter className="w-3 h-3" /> Filter:
            </span>

            <button
              onClick={() => setMethodsOnly(null)}
              className={`px-2.5 py-1 rounded-md border font-medium transition-colors ${
                methodsOnly === null
                  ? 'bg-slate-800 text-white border-slate-800'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              All Types
            </button>

            <button
              onClick={() => setMethodsOnly(false)}
              className={`px-2.5 py-1 rounded-md border font-medium transition-colors ${
                methodsOnly === false
                  ? 'bg-slate-800 text-white border-slate-800'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              Standalone Functions
            </button>

            <button
              onClick={() => setMethodsOnly(true)}
              className={`px-2.5 py-1 rounded-md border font-medium transition-colors ${
                methodsOnly === true
                  ? 'bg-slate-800 text-white border-slate-800'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              Class Methods
            </button>

            <button
              onClick={() => setHeuristicsOnly(!heuristicsOnly)}
              className={`px-2.5 py-1 rounded-md border font-medium flex items-center gap-1 transition-colors ${
                heuristicsOnly
                  ? 'bg-amber-600 text-white border-amber-600'
                  : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100/60'
              }`}
            >
              <ShieldAlert className="w-3 h-3" />
              <span>With Heuristics Only</span>
            </button>
          </div>
        )}
      </div>

      {/* Tab 1: Functions Table */}
      {activeTab === 'functions' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          {filteredFunctions.length === 0 ? (
            <div className="p-12 text-center text-xs text-slate-400">
              No functions match your current filter or search criteria.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-2xs font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-4">Function / Qualified Name</th>
                    <th className="py-3 px-4">File Path & Lines</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4">Parameters</th>
                    <th className="py-3 px-4">Heuristics</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono">
                  {filteredFunctions.map((func) => (
                    <tr
                      key={func.id}
                      onClick={() => setSelectedFunction(func)}
                      className="hover:bg-blue-50/40 cursor-pointer transition-colors group"
                    >
                      <td className="py-3 px-4">
                        <span className="font-bold text-slate-900 group-hover:text-blue-600">
                          {func.name}
                        </span>
                        {func.qualified_name !== func.name && (
                          <div className="text-2xs text-slate-400 truncate max-w-xs">
                            {func.qualified_name}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-2xs text-slate-500">
                        <div className="truncate max-w-xs">{func.file_path}</div>
                        <span className="text-slate-400">
                          L{func.start_line} - L{func.end_line}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded text-3xs font-semibold ${
                            func.is_method
                              ? 'bg-purple-50 text-purple-700 border border-purple-200'
                              : func.is_async
                              ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                              : 'bg-blue-50 text-blue-700 border border-blue-200'
                          }`}
                        >
                          {func.is_method ? 'Method' : func.is_async ? 'Async' : 'Func'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-2xs text-slate-600">
                        {func.parameters.length === 0 ? (
                          <span className="text-slate-300">none</span>
                        ) : (
                          <span>
                            {func.parameters.map((p) => p.name).join(', ')}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {func.heuristic_indicators.length > 0 ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 text-3xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 rounded">
                            <ShieldAlert className="w-3 h-3 text-amber-600" />
                            {func.heuristic_indicators.length} Heuristic
                          </span>
                        ) : (
                          <span className="text-3xs text-slate-300">-</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedFunction(func);
                          }}
                          className="px-2.5 py-1 text-2xs font-semibold text-blue-600 bg-white hover:bg-blue-50 border border-slate-200 rounded-md transition-colors"
                        >
                          Inspect
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Classes Grid */}
      {activeTab === 'classes' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredClasses.length === 0 ? (
            <div className="col-span-2 p-12 text-center text-xs text-slate-400 bg-white rounded-2xl border border-slate-200">
              No classes match your search or found in repository.
            </div>
          ) : (
            filteredClasses.map((cls) => (
              <div
                key={cls.id}
                className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-3"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-3xs font-mono font-semibold text-purple-700 bg-purple-50 px-2 py-0.5 rounded border border-purple-200">
                      Class
                    </span>
                    <h3 className="text-sm font-bold font-mono text-slate-900 mt-1">
                      {cls.name}
                    </h3>
                    <p className="text-2xs font-mono text-slate-400">
                      {cls.file_path} : L{cls.start_line} - L{cls.end_line}
                    </p>
                  </div>
                  {cls.base_classes.length > 0 && (
                    <div className="text-2xs font-mono text-slate-500 bg-slate-50 px-2 py-1 rounded border border-slate-200">
                      inherits: {cls.base_classes.join(', ')}
                    </div>
                  )}
                </div>

                {cls.docstring && (
                  <p className="text-xs text-slate-600 italic bg-slate-50/60 p-2.5 rounded-lg border border-slate-100">
                    "{cls.docstring}"
                  </p>
                )}

                <div className="space-y-1.5 pt-1">
                  <span className="text-3xs font-semibold uppercase tracking-wider text-slate-400">
                    Methods ({cls.methods.length})
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {cls.methods.length === 0 ? (
                      <span className="text-2xs text-slate-400 italic">No methods defined</span>
                    ) : (
                      cls.methods.map((m, idx) => (
                        <span
                          key={idx}
                          className="px-2 py-0.5 text-2xs font-mono bg-slate-50 text-slate-700 border border-slate-200 rounded"
                        >
                          .{m}()
                        </span>
                      ))
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab 3: Imports Table */}
      {activeTab === 'imports' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          {filteredImports.length === 0 ? (
            <div className="p-12 text-center text-xs text-slate-400">
              No imports match your search.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-2xs font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-4">Statement</th>
                    <th className="py-3 px-4">Module</th>
                    <th className="py-3 px-4">Imported Names</th>
                    <th className="py-3 px-4">Source File</th>
                    <th className="py-3 px-4">Line</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono">
                  {filteredImports.map((imp, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/60">
                      <td className="py-3 px-4 font-semibold text-slate-800">
                        {imp.statement}
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        {imp.module || '<root>'}
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        {imp.names.join(', ')}
                      </td>
                      <td className="py-3 px-4 text-2xs text-slate-500">
                        {imp.source_file}
                      </td>
                      <td className="py-3 px-4 text-2xs text-slate-400">
                        L{imp.line_number}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab 4: Parsing Failures */}
      {activeTab === 'failures' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div>
            <h3 className="text-sm font-bold text-rose-800 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600" />
              <span>AST Parsing Failures ({failures.length})</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Files that could not be parsed into AST due to syntax or decoding errors.
              Analysis continued for all other files.
            </p>
          </div>

          <div className="space-y-3">
            {failures.map((fail, idx) => (
              <div
                key={idx}
                className="p-4 rounded-xl border border-rose-200 bg-rose-50/50 space-y-1 font-mono text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-rose-900">{fail.file_path}</span>
                  <span className="px-2 py-0.5 text-2xs font-semibold bg-rose-100 text-rose-800 rounded">
                    {fail.error_type} {fail.line_number ? `at line ${fail.line_number}` : ''}
                  </span>
                </div>
                <p className="text-rose-700 text-2xs">{fail.error_message}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Function Detail Modal */}
      {selectedFunction && (
        <FunctionDetailModal
          functionInfo={selectedFunction}
          analysisId={currentAnalysis.analysis_id}
          onClose={() => setSelectedFunction(null)}
          onSelectFunction={(id) => {
            const target = functions.find((f) => f.id === id);
            if (target) setSelectedFunction(target);
          }}
        />
      )}
    </div>
  );
};
