import React, { useState, useEffect } from 'react';
import {
  Search,
  GitBranch,
  Play,
  Loader2,
  AlertCircle,
  FileCode,
  FolderGit2,
  CheckCircle2,
  Clock,
  Layers,
  FileCheck,
  Code2,
  Network,
  Share2,
} from 'lucide-react';
import {
  AnalysisStatusResponse,
  FileInfo,
  FileContentResponse,
} from '../types';
import { api } from '../services/api';
import { StatusBadge } from '../components/StatusBadge';
import { CodeViewer } from '../components/CodeViewer';

interface RepositoryAnalysisPageProps {
  currentAnalysis: AnalysisStatusResponse | null;
  onAnalysisStarted: (analysisId: string) => void;
  prefillUrl?: string;
}

export const RepositoryAnalysisPage: React.FC<RepositoryAnalysisPageProps> = ({
  currentAnalysis,
  onAnalysisStarted,
  prefillUrl = '',
}) => {
  const [repoUrl, setRepoUrl] = useState(prefillUrl || '');
  const [urlError, setUrlError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // File explorer state
  const [files, setFiles] = useState<FileInfo[]>([]);
  const [fileSearch, setFileSearch] = useState('');
  const [selectedFilePath, setSelectedFilePath] = useState<string | null>(null);
  const [selectedFileContent, setSelectedFileContent] = useState<FileContentResponse | null>(null);
  const [loadingFile, setLoadingFile] = useState(false);

  // Sync prefillUrl if passed
  useEffect(() => {
    if (prefillUrl) {
      setRepoUrl(prefillUrl);
      validateUrl(prefillUrl);
    }
  }, [prefillUrl]);

  // Load files when analysis completes or has files
  useEffect(() => {
    if (currentAnalysis?.analysis_id) {
      api
        .getRepositoryFiles(currentAnalysis.analysis_id)
        .then((data) => {
          setFiles(data);
          if (data.length > 0 && !selectedFilePath) {
            setSelectedFilePath(data[0].path);
          }
        })
        .catch(() => setFiles([]));
    }
  }, [currentAnalysis?.analysis_id, currentAnalysis?.status]);

  // Load file content when a file is selected
  useEffect(() => {
    if (currentAnalysis?.analysis_id && selectedFilePath) {
      setLoadingFile(true);
      api
        .getFileContent(currentAnalysis.analysis_id, selectedFilePath)
        .then(setSelectedFileContent)
        .catch(() => setSelectedFileContent(null))
        .finally(() => setLoadingFile(false));
    }
  }, [currentAnalysis?.analysis_id, selectedFilePath]);

  const validateUrl = (url: string): boolean => {
    if (!url.trim()) {
      setUrlError('Please enter a GitHub repository URL.');
      return false;
    }
    const githubRegex = /^https?:\/\/github\.com\/[a-zA-Z0-9_\-\.]+\/[a-zA-Z0-9_\-\.]+(?:\.git)?\/?$/;
    if (!githubRegex.test(url.trim())) {
      setUrlError('Invalid GitHub URL format. Example: https://github.com/owner/repository');
      return false;
    }
    setUrlError(null);
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateUrl(repoUrl)) return;

    setIsSubmitting(true);
    try {
      const res = await api.analyzeRepository(repoUrl.trim());
      onAnalysisStarted(res.analysis_id);
      setSelectedFilePath(null);
      setSelectedFileContent(null);
    } catch (err: any) {
      setUrlError(err.message || 'Failed to submit repository');
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredFiles = files.filter((f) =>
    f.path.toLowerCase().includes(fileSearch.toLowerCase())
  );

  const stats = currentAnalysis?.summary_stats;

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-in fade-in duration-200">
      {/* Repository Submission Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <div className="max-w-3xl space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Submit GitHub Repository
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Enter any public Python GitHub repository. Ingestion performs a shallow git clone
              and extracts real AST structures without executing code.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <input
                  type="text"
                  value={repoUrl}
                  onChange={(e) => {
                    setRepoUrl(e.target.value);
                    if (urlError) validateUrl(e.target.value);
                  }}
                  placeholder="https://github.com/owner/repository"
                  className={`w-full px-4 py-2.5 bg-slate-50 border rounded-xl text-xs font-mono placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:bg-white transition-all ${
                    urlError
                      ? 'border-rose-300 focus:ring-rose-200 focus:border-rose-400'
                      : 'border-slate-200 focus:ring-blue-100 focus:border-blue-500'
                  }`}
                  disabled={isSubmitting}
                />
              </div>

              <button
                type="submit"
                disabled={Boolean(isSubmitting || (currentAnalysis && currentAnalysis.status !== 'completed' && currentAnalysis.status !== 'failed'))}
                className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 flex-shrink-0"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Submitting...</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 fill-white" />
                    <span>Analyze Repository</span>
                  </>
                )}
              </button>
            </div>

            {urlError && (
              <div className="flex items-center gap-1.5 text-xs text-rose-600">
                <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                <span>{urlError}</span>
              </div>
            )}
          </form>
        </div>
      </div>

      {/* Real-Time Progress Tracker (3 Stages) */}
      {currentAnalysis && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <h3 className="text-sm font-bold text-slate-900">
                Pipeline Execution Status
              </h3>
              <StatusBadge status={currentAnalysis.status} />
            </div>
            <span className="text-xs font-mono text-slate-500">
              {currentAnalysis.progress}% Completed
            </span>
          </div>

          {/* Progress Bar */}
          <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-500 ${
                currentAnalysis.status === 'failed'
                  ? 'bg-rose-500'
                  : currentAnalysis.status === 'completed'
                  ? 'bg-emerald-500'
                  : 'bg-blue-600'
              }`}
              style={{ width: `${currentAnalysis.progress}%` }}
            />
          </div>

          {/* Current Step Description */}
          <div className="text-xs text-slate-600 font-mono flex items-center gap-2">
            <span className="text-slate-400">Current Step:</span>
            <span className="font-semibold text-slate-800">
              {currentAnalysis.current_step}
            </span>
          </div>

          {/* 3 Stages Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
            {Object.entries(currentAnalysis.stages).map(([key, stage]) => (
              <div
                key={key}
                className="p-4 rounded-xl border border-slate-200/90 bg-slate-50/60 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">{stage.name}</span>
                  <StatusBadge status={stage.status} size="sm" />
                </div>
                <p className="text-xs text-slate-500 leading-normal">
                  {stage.message || 'Waiting...'}
                </p>
                {stage.duration_ms && (
                  <div className="text-3xs text-slate-400 font-mono flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    <span>{stage.duration_ms} ms</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 6 Real Statistics Cards (backed by API) */}
      {currentAnalysis && stats && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-2xs space-y-1">
            <span className="text-3xs uppercase tracking-wider font-semibold text-slate-400 flex items-center gap-1">
              <FileCode className="w-3.5 h-3.5 text-blue-500" />
              Total Python Files
            </span>
            <p className="text-xl font-bold font-mono text-slate-900">
              {stats.total_python_files ?? 0}
            </p>
            <span className="text-3xs text-slate-400">Discovered</span>
          </div>

          <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-2xs space-y-1">
            <span className="text-3xs uppercase tracking-wider font-semibold text-slate-400 flex items-center gap-1">
              <FileCheck className="w-3.5 h-3.5 text-emerald-500" />
              Parsed Files
            </span>
            <p className="text-xl font-bold font-mono text-slate-900">
              {stats.parsed_python_files ?? 0}
            </p>
            <span className="text-3xs text-emerald-600 font-medium">Valid AST</span>
          </div>

          <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-2xs space-y-1">
            <span className="text-3xs uppercase tracking-wider font-semibold text-slate-400 flex items-center gap-1">
              <Code2 className="w-3.5 h-3.5 text-indigo-500" />
              Functions Extracted
            </span>
            <p className="text-xl font-bold font-mono text-slate-900">
              {stats.total_functions ?? 0}
            </p>
            <span className="text-3xs text-slate-400">Methods & standalone</span>
          </div>

          <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-2xs space-y-1">
            <span className="text-3xs uppercase tracking-wider font-semibold text-slate-400 flex items-center gap-1">
              <Layers className="w-3.5 h-3.5 text-purple-500" />
              Classes Extracted
            </span>
            <p className="text-xl font-bold font-mono text-slate-900">
              {stats.total_classes ?? 0}
            </p>
            <span className="text-3xs text-slate-400">ClassDef nodes</span>
          </div>

          <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-2xs space-y-1">
            <span className="text-3xs uppercase tracking-wider font-semibold text-slate-400 flex items-center gap-1">
              <Share2 className="w-3.5 h-3.5 text-amber-500" />
              Imports Discovered
            </span>
            <p className="text-xl font-bold font-mono text-slate-900">
              {stats.total_imports ?? 0}
            </p>
            <span className="text-3xs text-slate-400">Import & ImportFrom</span>
          </div>

          <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-2xs space-y-1">
            <span className="text-3xs uppercase tracking-wider font-semibold text-slate-400 flex items-center gap-1">
              <Network className="w-3.5 h-3.5 text-blue-600" />
              Resolved Calls
            </span>
            <p className="text-xl font-bold font-mono text-slate-900">
              {stats.resolved_call_edges ?? 0}
            </p>
            <span className="text-3xs text-blue-600 font-medium">
              {stats.resolved_percentage ?? 0}% resolution rate
            </span>
          </div>
        </div>
      )}

      {/* Discovered Repository Files Explorer */}
      {currentAnalysis && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Discovered Python Files Explorer
              </h3>
              <p className="text-xs text-slate-500">
                Select any discovered Python source file to view its actual contents and AST parse status.
              </p>
            </div>
            <div className="relative w-64">
              <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                value={fileSearch}
                onChange={(e) => setFileSearch(e.target.value)}
                placeholder="Filter files..."
                className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </div>

          {files.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200">
              {currentAnalysis.status === 'completed'
                ? 'No Python files found in this repository.'
                : 'Discovering files...'}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Files List (5 columns) */}
              <div className="lg:col-span-5 border border-slate-200 rounded-xl overflow-hidden max-h-[580px] flex flex-col">
                <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 text-2xs font-semibold uppercase tracking-wider text-slate-500 flex items-center justify-between">
                  <span>File Path ({filteredFiles.length})</span>
                  <span>Lines</span>
                </div>
                <div className="overflow-y-auto divide-y divide-slate-100 flex-1">
                  {filteredFiles.map((file) => {
                    const isSelected = selectedFilePath === file.path;
                    return (
                      <button
                        key={file.path}
                        onClick={() => setSelectedFilePath(file.path)}
                        className={`w-full text-left px-3.5 py-2.5 transition-colors flex items-center justify-between text-xs font-mono group ${
                          isSelected
                            ? 'bg-blue-50/80 text-blue-900 font-medium'
                            : 'hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        <div className="truncate flex items-center gap-2 pr-2">
                          <FileCode
                            className={`w-4 h-4 flex-shrink-0 ${
                              file.parse_status === 'syntax_error'
                                ? 'text-rose-500'
                                : isSelected
                                ? 'text-blue-600'
                                : 'text-slate-400'
                            }`}
                          />
                          <span className="truncate">{file.path}</span>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0 text-2xs text-slate-400">
                          {file.parse_status === 'syntax_error' && (
                            <span className="text-3xs text-rose-600 bg-rose-50 px-1 py-0.5 rounded border border-rose-200">
                              Error
                            </span>
                          )}
                          <span>{file.total_lines} L</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Code Viewer (7 columns) */}
              <div className="lg:col-span-7">
                {loadingFile ? (
                  <div className="flex items-center justify-center h-80 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-400">
                    <Loader2 className="w-5 h-5 animate-spin mr-2 text-blue-500" />
                    <span>Loading file content...</span>
                  </div>
                ) : selectedFileContent ? (
                  <CodeViewer
                    code={selectedFileContent.content}
                    filePath={selectedFileContent.file_path}
                    parseStatus={selectedFileContent.parse_status}
                    errorMessage={selectedFileContent.error_message}
                    maxHeight="580px"
                  />
                ) : (
                  <div className="flex items-center justify-center h-80 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-400">
                    Select a Python file from the list to view its source code.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
