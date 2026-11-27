import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  ReactFlow,
  MiniMap,
  Controls,
  Background,
  useNodesState,
  useEdgesState,
  Node,
  Edge,
  MarkerType,
  Position,
  Handle,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import {
  Network,
  Search,
  Filter,
  Info,
  Layers,
  ChevronRight,
  ShieldAlert,
  ArrowRight,
  Code2,
  FileCode,
  HelpCircle,
  X,
  Loader2,
} from 'lucide-react';
import {
  AnalysisStatusResponse,
  CallGraphResponse,
  FunctionInfo,
  CallEdge,
  UnresolvedCall,
} from '../types';
import { api } from '../services/api';
import { FunctionDetailModal } from '../components/FunctionDetailModal';

// Custom Call Graph Node Component
interface FunctionNodeData {
  func: FunctionInfo;
  isEntryPoint: boolean;
  isLeaf: boolean;
  isSelected: boolean;
  onSelect: (func: FunctionInfo) => void;
}

const FunctionNode: React.FC<{ data: FunctionNodeData }> = ({ data }) => {
  const { func, isEntryPoint, isLeaf, isSelected, onSelect } = data;

  return (
    <div
      onClick={() => onSelect(func)}
      className={`px-3.5 py-2.5 rounded-xl bg-white border cursor-pointer transition-all shadow-xs min-w-[190px] max-w-[240px] ${
        isSelected
          ? 'border-blue-600 ring-2 ring-blue-100 shadow-sm'
          : 'border-slate-200 hover:border-blue-300 hover:shadow-sm'
      }`}
    >
      <Handle type="target" position={Position.Top} className="!w-2 !h-2 !bg-blue-400 !border-white" />
      <div className="space-y-1">
        <div className="flex items-center justify-between">
          <span
            className={`text-3xs font-semibold px-1.5 py-0.5 rounded font-mono ${
              func.is_method
                ? 'bg-purple-50 text-purple-700 border border-purple-200'
                : 'bg-blue-50 text-blue-700 border border-blue-200'
            }`}
          >
            {func.is_method ? 'method' : 'func'}
          </span>
          {isEntryPoint && (
            <span className="text-3xs font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
              Entry
            </span>
          )}
        </div>

        <div className="font-bold text-xs font-mono text-slate-900 truncate">
          {func.name}
        </div>

        <div className="text-3xs text-slate-400 font-mono truncate">
          {func.file_path.split('/').pop()} : L{func.start_line}
        </div>

        {func.heuristic_indicators.length > 0 && (
          <div className="flex items-center gap-1 text-3xs font-semibold text-amber-700 pt-0.5">
            <ShieldAlert className="w-2.5 h-2.5 text-amber-600" />
            <span>{func.heuristic_indicators.length} Heuristic</span>
          </div>
        )}
      </div>
      <Handle type="source" position={Position.Bottom} className="!w-2 !h-2 !bg-blue-500 !border-white" />
    </div>
  );
};

const nodeTypes = {
  functionNode: FunctionNode,
};

interface CallGraphPageProps {
  currentAnalysis: AnalysisStatusResponse | null;
}

export const CallGraphPage: React.FC<CallGraphPageProps> = ({ currentAnalysis }) => {
  const [callGraphData, setCallGraphData] = useState<CallGraphResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedFunc, setSelectedFunc] = useState<FunctionInfo | null>(null);
  const [showUnresolvedModal, setShowUnresolvedModal] = useState(false);

  // Filters
  const [search, setSearch] = useState('');
  const [selectedFileFilter, setSelectedFileFilter] = useState<string>('all');
  const [onlyEntryPoints, setOnlyEntryPoints] = useState(false);
  const [onlyLeaves, setOnlyLeaves] = useState(false);

  useEffect(() => {
    if (currentAnalysis?.analysis_id) {
      setLoading(true);
      api
        .getCallGraph(currentAnalysis.analysis_id)
        .then(setCallGraphData)
        .catch(() => setCallGraphData(null))
        .finally(() => setLoading(false));
    }
  }, [currentAnalysis?.analysis_id, currentAnalysis?.status]);

  // Extract unique file paths for filter
  const uniqueFiles = useMemo(() => {
    if (!callGraphData) return [];
    const set = new Set(callGraphData.nodes.map((n) => n.file_path));
    return Array.from(set).sort();
  }, [callGraphData]);

  // Filter nodes
  const filteredNodesList = useMemo(() => {
    if (!callGraphData) return [];
    return callGraphData.nodes.filter((node) => {
      const matchesSearch =
        node.name.toLowerCase().includes(search.toLowerCase()) ||
        node.qualified_name.toLowerCase().includes(search.toLowerCase());
      const matchesFile =
        selectedFileFilter === 'all' || node.file_path === selectedFileFilter;
      const matchesEntry = onlyEntryPoints
        ? callGraphData.entry_points.includes(node.id)
        : true;
      const matchesLeaf = onlyLeaves
        ? callGraphData.leaf_functions.includes(node.id)
        : true;
      return matchesSearch && matchesFile && matchesEntry && matchesLeaf;
    });
  }, [callGraphData, search, selectedFileFilter, onlyEntryPoints, onlyLeaves]);

  const filteredNodeIds = useMemo(
    () => new Set(filteredNodesList.map((n) => n.id)),
    [filteredNodesList]
  );

  // Layout calculation for React Flow nodes (grid or hierarchical placement)
  const initialNodes: Node[] = useMemo(() => {
    if (!callGraphData) return [];

    // Group nodes by file or level for organized aesthetic layout
    const nodesByFile: Record<string, FunctionInfo[]> = {};
    filteredNodesList.forEach((n) => {
      nodesByFile[n.file_path] = nodesByFile[n.file_path] || [];
      nodesByFile[n.file_path].push(n);
    });

    const flowNodes: Node[] = [];
    let fileXOffset = 40;

    Object.entries(nodesByFile).forEach(([filePath, funcs]) => {
      let fileYOffset = 40;
      funcs.forEach((f) => {
        flowNodes.push({
          id: f.id,
          type: 'functionNode',
          position: { x: fileXOffset, y: fileYOffset },
          data: {
            func: f,
            isEntryPoint: callGraphData.entry_points.includes(f.id),
            isLeaf: callGraphData.leaf_functions.includes(f.id),
            isSelected: selectedFunc?.id === f.id,
            onSelect: setSelectedFunc,
          },
        });
        fileYOffset += 115;
      });
      fileXOffset += 280;
    });

    return flowNodes;
  }, [filteredNodesList, callGraphData, selectedFunc]);

  const initialEdges: Edge[] = useMemo(() => {
    if (!callGraphData) return [];
    return callGraphData.edges
      .filter(
        (e) => filteredNodeIds.has(e.caller_id) && filteredNodeIds.has(e.callee_id)
      )
      .map((edge) => {
        const isConnectedToSelected =
          selectedFunc &&
          (edge.caller_id === selectedFunc.id || edge.callee_id === selectedFunc.id);

        return {
          id: edge.id,
          source: edge.caller_id,
          target: edge.callee_id,
          type: 'smoothstep',
          animated: isConnectedToSelected ? true : false,
          label: `L${edge.line_number}`,
          labelStyle: { fontSize: 10, fill: '#64748b', fontFamily: 'monospace' },
          labelBgStyle: { fill: '#ffffff', fillOpacity: 0.8 },
          style: {
            stroke: isConnectedToSelected ? '#2563eb' : '#94a3b8',
            strokeWidth: isConnectedToSelected ? 2.5 : 1.5,
          },
          markerEnd: {
            type: MarkerType.ArrowClosed,
            color: isConnectedToSelected ? '#2563eb' : '#94a3b8',
            width: 16,
            height: 16,
          },
        };
      });
  }, [callGraphData, filteredNodeIds, selectedFunc]);

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  // Sync state when nodes/edges recalculate
  useEffect(() => {
    setNodes(initialNodes);
  }, [initialNodes, setNodes]);

  useEffect(() => {
    setEdges(initialEdges);
  }, [initialEdges, setEdges]);

  if (!currentAnalysis) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500 shadow-sm max-w-xl mx-auto mt-12 space-y-3">
        <Network className="w-10 h-10 text-slate-300 mx-auto" />
        <h3 className="text-base font-bold text-slate-800">No Call Graph Generated</h3>
        <p className="text-xs text-slate-500">
          Submit and ingest a repository first in the Repository Analysis tab.
        </p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center p-16 space-y-3">
        <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
        <span className="text-xs text-slate-500 font-mono">
          Resolving caller-callee relationships with NetworkX...
        </span>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-in fade-in duration-200">
      {/* Header & Controls Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <span>Interactive Function Call Graph</span>
              <span className="text-xs px-2 py-0.5 rounded font-mono font-medium bg-blue-50 text-blue-700 border border-blue-200">
                NetworkX DiGraph
              </span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Directed edges depict verified caller-to-callee relationships extracted from AST Call nodes.
            </p>
          </div>

          {/* Resolution Limitations & Transparency Pill */}
          {callGraphData && (
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono">
                <span className="text-slate-500">Resolution:</span>
                <span className="font-bold text-blue-600">
                  {callGraphData.total_edges} resolved
                </span>
                <span className="text-slate-300">/</span>
                <span className="text-slate-500">
                  {callGraphData.total_unresolved} unresolved
                </span>
                <span className="text-xs font-bold text-slate-700">
                  ({callGraphData.resolved_percentage}%)
                </span>
              </div>

              <button
                onClick={() => setShowUnresolvedModal(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl transition-colors shadow-2xs"
              >
                <HelpCircle className="w-3.5 h-3.5 text-slate-400" />
                <span>Resolution Limitations</span>
              </button>
            </div>
          )}
        </div>

        {/* Filter Controls Row */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
          {/* Search Box */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search function name..."
              className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>

          {/* File Filter Dropdown */}
          <div>
            <select
              value={selectedFileFilter}
              onChange={(e) => setSelectedFileFilter(e.target.value)}
              className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono focus:outline-none focus:ring-2 focus:ring-blue-100 text-slate-700"
            >
              <option value="all">All Files ({uniqueFiles.length})</option>
              {uniqueFiles.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </div>

          {/* Toggle Entry Points Only */}
          <button
            onClick={() => setOnlyEntryPoints(!onlyEntryPoints)}
            className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors flex items-center justify-center gap-1.5 ${
              onlyEntryPoints
                ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <span>Entry Points Only ({callGraphData?.entry_points.length || 0})</span>
          </button>

          {/* Toggle Leaf Functions */}
          <button
            onClick={() => setOnlyLeaves(!onlyLeaves)}
            className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors flex items-center justify-center gap-1.5 ${
              onlyLeaves
                ? 'bg-indigo-50 text-indigo-800 border-indigo-300'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <span>Leaf Functions Only ({callGraphData?.leaf_functions.length || 0})</span>
          </button>
        </div>
      </div>

      {/* Graph Canvas Container */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden h-[620px] relative">
        {filteredNodesList.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full p-8 text-center space-y-2">
            <Network className="w-10 h-10 text-slate-300" />
            <h4 className="text-sm font-bold text-slate-800">
              No Functions Match Current Filters
            </h4>
            <p className="text-xs text-slate-500 max-w-sm">
              Adjust your search keywords or file filters above to display graph nodes.
            </p>
          </div>
        ) : (
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            nodeTypes={nodeTypes}
            fitView
            attributionPosition="bottom-left"
          >
            <Background color="#cbd5e1" gap={20} size={1} />
            <Controls showInteractive={false} />
            <MiniMap
              nodeColor={(n) => (n.data?.isEntryPoint ? '#10b981' : '#3b82f6')}
              maskColor="rgba(241, 245, 249, 0.7)"
              className="!bottom-4 !right-4 !border !border-slate-200 !rounded-xl !overflow-hidden !shadow-xs"
            />
          </ReactFlow>
        )}
      </div>

      {/* Selected Function Details Modal / Drawer */}
      {selectedFunc && (
        <FunctionDetailModal
          functionInfo={selectedFunc}
          analysisId={currentAnalysis.analysis_id}
          onClose={() => setSelectedFunc(null)}
          onSelectFunction={(id) => {
            const target = callGraphData?.nodes.find((n) => n.id === id);
            if (target) setSelectedFunc(target);
          }}
        />
      )}

      {/* Unresolved Calls & Limitations Transparency Modal */}
      {showUnresolvedModal && callGraphData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="flex flex-col w-full max-w-3xl max-h-[85vh] bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
            <div className="flex items-start justify-between p-6 bg-slate-50/80 border-b border-slate-200">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <HelpCircle className="w-4 h-4 text-blue-600" />
                  <span>Call Resolution Limitations & Transparency</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Static analysis cannot resolve dynamic dispatch or external modules without executing code.
                  Here are all detected unresolved calls:
                </p>
              </div>
              <button
                onClick={() => setShowUnresolvedModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 overflow-y-auto flex-1">
              <div className="grid grid-cols-3 gap-3 text-xs">
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-slate-400 text-3xs uppercase tracking-wider font-semibold">
                    Total Detected Calls
                  </span>
                  <p className="text-base font-bold text-slate-900 mt-0.5">
                    {callGraphData.total_edges + callGraphData.total_unresolved}
                  </p>
                </div>
                <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200">
                  <span className="text-emerald-700 text-3xs uppercase tracking-wider font-semibold">
                    Resolved Internal Calls
                  </span>
                  <p className="text-base font-bold text-emerald-800 mt-0.5">
                    {callGraphData.total_edges}
                  </p>
                </div>
                <div className="p-3 bg-amber-50 rounded-xl border border-amber-200">
                  <span className="text-amber-800 text-3xs uppercase tracking-wider font-semibold">
                    Unresolved / External
                  </span>
                  <p className="text-base font-bold text-amber-900 mt-0.5">
                    {callGraphData.total_unresolved}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <span className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                  Unresolved Calls Breakdown
                </span>
                <div className="border border-slate-200 rounded-xl overflow-hidden max-h-80 overflow-y-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-2xs font-semibold uppercase tracking-wider text-slate-500">
                        <th className="py-2.5 px-3">Caller</th>
                        <th className="py-2.5 px-3">Callee Expression</th>
                        <th className="py-2.5 px-3">File : Line</th>
                        <th className="py-2.5 px-3">Reason</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-mono text-2xs">
                      {callGraphData.unresolved_calls.slice(0, 100).map((u, i) => (
                        <tr key={i} className="hover:bg-slate-50">
                          <td className="py-2 px-3 font-semibold text-slate-800">
                            {u.caller_name}
                          </td>
                          <td className="py-2 px-3 text-blue-600 font-bold">
                            {u.callee_name}()
                          </td>
                          <td className="py-2 px-3 text-slate-400">
                            {u.caller_file.split('/').pop()}:L{u.line_number}
                          </td>
                          <td className="py-2 px-3">
                            <span className="px-1.5 py-0.5 bg-slate-100 text-slate-700 rounded border border-slate-200">
                              {u.reason}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
