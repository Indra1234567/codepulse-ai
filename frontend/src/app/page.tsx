'use client';

import { useCallback, useEffect, useState } from 'react';
import { AppShell, WorkspaceTab } from '@/components/layout/AppShell';
import {StatsBar} from '@/components/StatsBar';
import { PrTable } from '@/components/PrTable';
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
  const [selectedPr, setSelectedPr] = useState<PullRequest | null>(null);

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboardData = useCallback(async () => {
    setLoading(true);
    setError(null);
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
      setError(err instanceof Error ? err.message : 'Failed to connect to API');
    } finally {
      setLoading(false);
    }
  }, [selectedStatus, selectedRepoId]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  return (
    <AppShell
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onOpenCommandSearch={() => setActiveTab('rag')}
      pendingCount={stats?.pendingPrs ?? 0}
    >
      {activeTab === 'reviews' && (
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-base font-semibold tracking-[-0.02em] text-zinc-100">
                Pull Request Command Center
              </h1>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Monitor incoming webhook events and inspect RAG-grounded Gemini code reviews.
              </p>
            </div>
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
            onRefresh={loadDashboardData}
            onSelectPr={(pr) => setSelectedPr(pr)}
          />

          {selectedPr && (
            <div className="text-xs text-emerald-400 font-mono">
              Selected PR #{selectedPr.prNumber}: {selectedPr.title} (Review Drawer coming in Step 4)
            </div>
          )}
        </div>
      )}

      {activeTab !== 'reviews' && (
        <div className="animate-enter rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-1)] p-6">
          <p className="text-xs text-[var(--text-secondary)]">
            <span className="uppercase font-mono text-emerald-400">{activeTab}</span> view will be added in Step 5.
          </p>
        </div>
      )}
    </AppShell>
  );
}