import React, { useState } from 'react';
import { Copy, Check, FileCode, AlertTriangle } from 'lucide-react';

interface CodeViewerProps {
  code: string;
  filePath: string;
  startLine?: number;
  highlightLines?: number[];
  parseStatus?: string;
  errorMessage?: string | null;
  maxHeight?: string;
}

export const CodeViewer: React.FC<CodeViewerProps> = ({
  code,
  filePath,
  startLine = 1,
  highlightLines = [],
  parseStatus,
  errorMessage,
  maxHeight = '600px',
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const lines = code.split('\n');

  return (
    <div className="flex flex-col bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
      {/* File Header */}
      <div className="flex items-center justify-between px-4 py-2.5 bg-slate-50/80 border-b border-slate-200">
        <div className="flex items-center gap-2 text-xs font-mono text-slate-700 truncate">
          <FileCode className="w-4 h-4 text-slate-500 flex-shrink-0" />
          <span className="font-semibold text-slate-800">{filePath}</span>
          <span className="text-slate-400">({lines.length} lines)</span>
        </div>
        <button
          onClick={handleCopy}
          className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-md hover:bg-slate-50 hover:text-slate-900 transition-colors shadow-2xs"
          title="Copy code"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-600" />
              <span className="text-emerald-700">Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5 text-slate-500" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>

      {/* Parse Error Notice if any */}
      {parseStatus === 'syntax_error' && (
        <div className="flex items-start gap-2.5 px-4 py-2.5 bg-amber-50/80 border-b border-amber-200/80 text-xs text-amber-800">
          <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold">AST Parse Failure:</span>{' '}
            {errorMessage || 'Python syntax error detected in source code.'}
          </div>
        </div>
      )}

      {/* Code Text with Line Numbers */}
      <div
        className="overflow-auto text-xs font-mono leading-relaxed bg-white selection:bg-blue-100"
        style={{ maxHeight }}
      >
        <div className="flex min-w-full">
          {/* Line Numbers */}
          <div className="flex-shrink-0 py-3 pr-3 pl-4 text-right select-none text-slate-400 bg-slate-50/50 border-r border-slate-100 font-mono">
            {lines.map((_, i) => {
              const lineNum = startLine + i;
              const isHighlighted = highlightLines.includes(lineNum);
              return (
                <div
                  key={i}
                  className={`px-1 ${
                    isHighlighted ? 'text-blue-600 font-bold bg-blue-50/80 rounded' : ''
                  }`}
                >
                  {lineNum}
                </div>
              );
            })}
          </div>

          {/* Source Code Content */}
          <div className="flex-1 py-3 px-4 overflow-x-auto">
            {lines.map((line, i) => {
              const lineNum = startLine + i;
              const isHighlighted = highlightLines.includes(lineNum);
              return (
                <div
                  key={i}
                  className={`whitespace-pre ${
                    isHighlighted
                      ? 'bg-blue-50/60 -mx-4 px-4 font-medium text-slate-900 border-l-2 border-blue-500'
                      : 'text-slate-800'
                  }`}
                >
                  {line || ' '}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
