import React from 'react';
import {
  GitBranch,
  FileCode2,
  Network,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Terminal,
  Zap,
} from 'lucide-react';

interface OverviewPageProps {
  onNavigateToAnalysis: (sampleUrl?: string) => void;
}

export const OverviewPage: React.FC<OverviewPageProps> = ({ onNavigateToAnalysis }) => {
  const sampleRepos = [
    {
      name: 'bottlepy/bottle',
      url: 'https://github.com/bottlepy/bottle',
      description: 'Fast and simple micro-framework for Python (single-file web framework)',
      files: '~1 file, ~3,500 lines',
    },
    {
      name: 'pallets/click',
      url: 'https://github.com/pallets/click',
      description: 'Composable command-line utility toolkit with modular subpackages',
      files: '~20 files, ~10,000 lines',
    },
    {
      name: 'psf/requests',
      url: 'https://github.com/psf/requests',
      description: 'Standard Python HTTP library with sessions, models, and adapters',
      files: '~15 files, ~5,000 lines',
    },
  ];

  return (
    <div className="max-w-6xl mx-auto space-y-8 animate-in fade-in duration-200">
      {/* Hero Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-sm">
        <div className="max-w-2xl space-y-3">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-blue-50 text-blue-700 text-xs font-semibold rounded-full border border-blue-200">
            <Zap className="w-3.5 h-3.5 text-blue-600" />
            <span>Production-Minded Real-World MVP</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            AI Security Scaffolding: Static Analysis & Call Graph Pipeline
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            CodeScope ingests real Python repositories, performs AST static extraction
            without code execution, and constructs a verifiable function call graph using
            NetworkX. No simulated data, no dummy mocks, and strictly grounded in real source code.
          </p>
          <div className="pt-2">
            <button
              onClick={() => onNavigateToAnalysis()}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors"
            >
              <span>Analyze a Repository</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* 3 Pipeline Stages Grid */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
            Foundational MVP Pipeline (Strictly 3 Stages)
          </h2>
          <span className="text-xs text-slate-400">Strictly Non-Fabricated Results</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Stage 1 */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600">
              <GitBranch className="w-5 h-5" />
            </div>
            <div>
              <span className="text-3xs uppercase tracking-wider font-bold text-blue-600">
                Stage 1
              </span>
              <h3 className="text-base font-bold text-slate-900 mt-0.5">
                GitHub Ingestion
              </h3>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              Safe shallow cloning (<code className="bg-slate-100 px-1 py-0.5 rounded text-slate-800">depth 1</code>),
              strict GitHub URL validation, command injection prevention, and recursive
              discovery of actual <code className="bg-slate-100 px-1 py-0.5 rounded text-slate-800">.py</code> files
              while excluding caches and virtual environments.
            </p>
            <div className="pt-2 border-t border-slate-100 space-y-1.5 text-xs text-slate-600">
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>Zero code execution</span>
              </div>
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>Isolated temp workspaces</span>
              </div>
            </div>
          </div>

          {/* Stage 2 */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-600">
              <FileCode2 className="w-5 h-5" />
            </div>
            <div>
              <span className="text-3xs uppercase tracking-wider font-bold text-indigo-600">
                Stage 2
              </span>
              <h3 className="text-base font-bold text-slate-900 mt-0.5">
                AST Static Analysis
              </h3>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              Extracts functions, classes, parameters, annotations, decorators, and imports
              using Python's native <code className="bg-slate-100 px-1 py-0.5 rounded text-slate-800">ast</code> module.
              Handles syntax errors gracefully without crashing the analysis session.
            </p>
            <div className="pt-2 border-t border-slate-100 space-y-1.5 text-xs text-slate-600">
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>Actual source code snippets</span>
              </div>
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>Syntax error reporting</span>
              </div>
            </div>
          </div>

          {/* Stage 3 */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
              <Network className="w-5 h-5" />
            </div>
            <div>
              <span className="text-3xs uppercase tracking-wider font-bold text-emerald-600">
                Stage 3
              </span>
              <h3 className="text-base font-bold text-slate-900 mt-0.5">
                Function Call Graph
              </h3>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              Inspects AST Call nodes to map callers to callees in same-file and cross-file
              contexts. Distinguishes resolved calls from external built-ins and third-party
              calls with NetworkX graph metrics.
            </p>
            <div className="pt-2 border-t border-slate-100 space-y-1.5 text-xs text-slate-600">
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>Entry point identification</span>
              </div>
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>Interactive React Flow graph</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Launch with Sample Repositories */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Test with Real Public Python Repositories
            </h3>
            <p className="text-xs text-slate-500">
              Select any of these verified open-source repositories or input your own GitHub URL.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {sampleRepos.map((repo) => (
            <div
              key={repo.name}
              className="p-4 rounded-xl border border-slate-200 hover:border-blue-300 bg-slate-50/50 hover:bg-blue-50/30 transition-all flex flex-col justify-between"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-slate-900">
                    {repo.name}
                  </span>
                  <span className="text-3xs text-slate-500">{repo.files}</span>
                </div>
                <p className="text-xs text-slate-500 leading-normal">
                  {repo.description}
                </p>
              </div>

              <div className="pt-3">
                <button
                  onClick={() => onNavigateToAnalysis(repo.url)}
                  className="w-full flex items-center justify-center gap-1.5 py-1.5 text-xs font-semibold text-blue-600 bg-white hover:bg-blue-50 border border-slate-200 hover:border-blue-200 rounded-lg shadow-2xs transition-colors"
                >
                  <span>Analyze This Repo</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
