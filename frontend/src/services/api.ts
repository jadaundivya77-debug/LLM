import {
  AnalysisStatusResponse,
  FileInfo,
  FileContentResponse,
  AstAnalysisResult,
  FunctionInfo,
  FunctionDetailResponse,
  CallGraphResponse,
} from '../types';

const BASE_URL = '/api';

export const api = {
  async analyzeRepository(url: string): Promise<AnalysisStatusResponse> {
    const res = await fetch(`${BASE_URL}/repository/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: res.statusText }));
      throw new Error(err.detail || 'Failed to submit repository');
    }
    return res.json();
  },

  async getAnalysisStatus(analysisId: string): Promise<AnalysisStatusResponse> {
    const res = await fetch(`${BASE_URL}/repository/${analysisId}/status`);
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: res.statusText }));
      throw new Error(err.detail || 'Failed to fetch analysis status');
    }
    return res.json();
  },

  async getRepositoryFiles(analysisId: string): Promise<FileInfo[]> {
    const res = await fetch(`${BASE_URL}/repository/${analysisId}/files`);
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: res.statusText }));
      throw new Error(err.detail || 'Failed to fetch repository files');
    }
    return res.json();
  },

  async getFileContent(analysisId: string, path: string): Promise<FileContentResponse> {
    const res = await fetch(
      `${BASE_URL}/repository/${analysisId}/file-content?path=${encodeURIComponent(path)}`
    );
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: res.statusText }));
      throw new Error(err.detail || 'Failed to fetch file content');
    }
    return res.json();
  },

  async getAstAnalysis(analysisId: string): Promise<AstAnalysisResult> {
    const res = await fetch(`${BASE_URL}/repository/${analysisId}/ast`);
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: res.statusText }));
      throw new Error(err.detail || 'Failed to fetch AST analysis');
    }
    return res.json();
  },

  async getFunctions(
    analysisId: string,
    params?: { filePath?: string; search?: string; methodsOnly?: boolean }
  ): Promise<FunctionInfo[]> {
    const query = new URLSearchParams();
    if (params?.filePath) query.set('file_path', params.filePath);
    if (params?.search) query.set('search', params.search);
    if (params?.methodsOnly !== undefined) query.set('methods_only', String(params.methodsOnly));

    const res = await fetch(
      `${BASE_URL}/repository/${analysisId}/functions?${query.toString()}`
    );
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: res.statusText }));
      throw new Error(err.detail || 'Failed to fetch functions');
    }
    return res.json();
  },

  async getFunctionDetail(
    analysisId: string,
    functionId: string
  ): Promise<FunctionDetailResponse> {
    const res = await fetch(
      `${BASE_URL}/repository/${analysisId}/function/${encodeURIComponent(functionId)}`
    );
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: res.statusText }));
      throw new Error(err.detail || 'Failed to fetch function details');
    }
    return res.json();
  },

  async getCallGraph(analysisId: string): Promise<CallGraphResponse> {
    const res = await fetch(`${BASE_URL}/repository/${analysisId}/call-graph`);
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: res.statusText }));
      throw new Error(err.detail || 'Failed to fetch call graph');
    }
    return res.json();
  },

  async getAnalysisHistory(): Promise<AnalysisStatusResponse[]> {
    const res = await fetch(`${BASE_URL}/analyses`);
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: res.statusText }));
      throw new Error(err.detail || 'Failed to fetch history');
    }
    return res.json();
  },

  async deleteAnalysis(analysisId: string): Promise<{ message: string }> {
    const res = await fetch(`${BASE_URL}/repository/${analysisId}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: res.statusText }));
      throw new Error(err.detail || 'Failed to delete analysis');
    }
    return res.json();
  },
};
