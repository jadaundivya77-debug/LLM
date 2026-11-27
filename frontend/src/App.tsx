import React, { useState, useEffect, useCallback } from 'react';
import { Sidebar, ActiveTab } from './components/Sidebar';
import { Header } from './components/Header';
import { OverviewPage } from './pages/OverviewPage';
import { RepositoryAnalysisPage } from './pages/RepositoryAnalysisPage';
import { AstExplorerPage } from './pages/AstExplorerPage';
import { CallGraphPage } from './pages/CallGraphPage';
import { HistoryPage } from './pages/HistoryPage';
import { AnalysisStatusResponse } from './types';
import { api } from './services/api';

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [currentAnalysisId, setCurrentAnalysisId] = useState<string | null>(null);
  const [currentAnalysis, setCurrentAnalysis] = useState<AnalysisStatusResponse | null>(null);
  const [prefillUrl, setPrefillUrl] = useState<string>('');
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Poll analysis status when in progress
  const fetchStatus = useCallback(async (id: string) => {
    try {
      const statusData = await api.getAnalysisStatus(id);
      setCurrentAnalysis(statusData);
      return statusData;
    } catch (err) {
      console.error('Failed to poll status:', err);
      return null;
    }
  }, []);

  useEffect(() => {
    if (!currentAnalysisId) return;

    let intervalId: any = null;

    // Fetch immediately
    fetchStatus(currentAnalysisId);

    // Set polling if analysis is running
    intervalId = setInterval(async () => {
      const data = await fetchStatus(currentAnalysisId);
      if (data && (data.status === 'completed' || data.status === 'failed')) {
        if (intervalId) clearInterval(intervalId);
      }
    }, 1500);

    return () => {
      if (intervalId) clearInterval(intervalId);
    };
  }, [currentAnalysisId, fetchStatus]);

  const handleRefresh = async () => {
    if (!currentAnalysisId) return;
    setIsRefreshing(true);
    await fetchStatus(currentAnalysisId);
    setTimeout(() => setIsRefreshing(false), 400);
  };

  const handleAnalysisStarted = (analysisId: string) => {
    setCurrentAnalysisId(analysisId);
    setActiveTab('analysis');
  };

  const handleNavigateFromOverview = (sampleUrl?: string) => {
    if (sampleUrl) {
      setPrefillUrl(sampleUrl);
    }
    setActiveTab('analysis');
  };

  const handleSelectFromHistory = (analysisId: string) => {
    setCurrentAnalysisId(analysisId);
    setActiveTab('analysis');
  };

  return (
    <div className="flex h-screen bg-[#F8FAFC] text-slate-900 font-sans overflow-hidden">
      {/* Clean White Left Sidebar */}
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        currentAnalysis={currentAnalysis}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Minimalistic Header */}
        <Header
          currentAnalysis={currentAnalysis}
          onRefresh={handleRefresh}
          isRefreshing={isRefreshing}
        />

        {/* Viewport Content */}
        <main className="flex-1 overflow-y-auto p-6 md:p-8">
          {activeTab === 'overview' && (
            <OverviewPage onNavigateToAnalysis={handleNavigateFromOverview} />
          )}

          {activeTab === 'analysis' && (
            <RepositoryAnalysisPage
              currentAnalysis={currentAnalysis}
              onAnalysisStarted={handleAnalysisStarted}
              prefillUrl={prefillUrl}
            />
          )}

          {activeTab === 'ast' && (
            <AstExplorerPage currentAnalysis={currentAnalysis} />
          )}

          {activeTab === 'callgraph' && (
            <CallGraphPage currentAnalysis={currentAnalysis} />
          )}

          {activeTab === 'history' && (
            <HistoryPage onSelectAnalysis={handleSelectFromHistory} />
          )}
        </main>
      </div>
    </div>
  );
};

export default App;
