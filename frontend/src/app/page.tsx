'use client';

import { useCallback, useEffect, useState } from 'react';
import { AppShell, WorkspaceTab } from '@/components/layout/AppShell';
import { StatsBar } from '@/components/StatsBar';
import { PrTable } from '@/components/PrTable';
import { ReviewDrawer } from '@/components/ReviewDrawer';
import { RagExplorer } from '@/components/RagExplorer';
import { RepositoriesView } from '@/components/RepositoriesView';
import { api } from '@/lib/api';
import {
  DashboardStats,
  PullRequest,
  Repository,
  ReviewStatus,
} from '@/types';

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('reviews');

  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [repositories, setRepositories] = useState<Repository[]>([]);
  const [pullRequests, setPullRequests] = useState<PullRequest[]>([]);

  const [selectedStatus, setSelectedStatus] = useState<ReviewStatus | 'ALL'>('ALL');
  const [selectedRepoId, setSelectedRepoId] = useState<string>('ALL');
  const [ragTargetRepoId, setRagTargetRepoId] = useState<string | undefined>(undefined);
  const [selectedPr, setSelectedPr] = useState<PullRequest | null>(null);

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboardData = useCallback(
    async (silent = false) => {
      if (!silent) {
        setLoading(true);
        setError(null);
      }
      try {
        const [statsData, reposData, prsData] = await Promise.all([
          api.getStats(),
          api.getRepositories(),
          api.getPullRequests({
            status: selectedStatus,
            repoId: selectedRepoId,
          }),
        ]);
        setStats(statsData);
        setRepositories(reposData);
        setPullRequests(prsData);
      } catch (err) {
        if (!silent) {
          setError(err instanceof Error ? err.message : 'Failed to connect to API');
        }
      } finally {
        if (!silent) {
          setLoading(false);
        }
      }
    },
    [selectedStatus, selectedRepoId]
  );

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  // Silent background polling every 15s when tab is active
  useEffect(() => {
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadDashboardData(true);
      }
    }, 15000);
    return () => clearInterval(interval);
  }, [loadDashboardData]);

  const handleReviewCompleted = (updatedPr: PullRequest) => {
    setSelectedPr(updatedPr);
    setPullRequests((prev) =>
      prev.map((item) => (item.id === updatedPr.id ? updatedPr : item))
    );
    api.getStats().then(setStats).catch(() => {});
  };

  return (
    <AppShell
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onOpenCommandSearch={() => setActiveTab('rag')}
      pendingCount={stats?.pendingPrs ?? 0}
    >
      {activeTab === 'reviews' && (
        <div className="space-y-5">
          <div>
            <h1 className="text-base font-semibold tracking-[-0.02em] text-zinc-100">
              Pull Request Command Center
            </h1>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Monitor incoming webhook events and inspect RAG-grounded Gemini code reviews.
            </p>
          </div>

          <StatsBar stats={stats} loading={loading} />

          <PrTable
            pullRequests={pullRequests}
            repositories={repositories}
            selectedStatus={selectedStatus}
            selectedRepoId={selectedRepoId}
            loading={loading}
            error={error}
            onStatusChange={setSelectedStatus}
            onRepoChange={setSelectedRepoId}
            onRefresh={() => loadDashboardData(false)}
            onSelectPr={(pr) => setSelectedPr(pr)}
          />

          <ReviewDrawer
            pullRequest={selectedPr}
            onClose={() => setSelectedPr(null)}
            onReviewCompleted={handleReviewCompleted}
          />
        </div>
      )}

      {activeTab === 'rag' && (
        <RagExplorer
          repositories={repositories}
          initialRepoId={ragTargetRepoId}
        />
      )}

      {activeTab === 'repositories' && (
        <RepositoriesView
          repositories={repositories}
          loading={loading}
          onRefresh={() => loadDashboardData(false)}
          onFilterPrsByRepo={(repoId) => {
            setSelectedRepoId(repoId);
            setActiveTab('reviews');
          }}
          onIndexRepo={(repoId) => {
            setRagTargetRepoId(repoId);
            setActiveTab('rag');
          }}
        />
      )}
    </AppShell>
  );
}