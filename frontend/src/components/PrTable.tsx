'use client';

import React from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  GitPullRequest,
  RefreshCw,
} from 'lucide-react';
import { PullRequest, Repository, ReviewStatus } from '@/types';

interface PrTableProps {
  pullRequests: PullRequest[];
  repositories: Repository[];
  selectedStatus: ReviewStatus | 'ALL';
  selectedRepoId: string;
  loading: boolean;
  error: string | null;
  onStatusChange: (status: ReviewStatus | 'ALL') => void;
  onRepoChange: (repoId: string) => void;
  onRefresh: () => void;
  onSelectPr: (pr: PullRequest) => void;
}

const STATUS_TABS: Array<{ id: ReviewStatus | 'ALL'; label: string }> = [
  { id: 'ALL', label: 'All' },
  { id: 'PENDING', label: 'Pending' },
  { id: 'COMPLETED', label: 'Completed' },
  { id: 'FAILED', label: 'Failed' },
];

function formatRelativeTime(isoDate: string): string {
  const diffSeconds = Math.max(
    1,
    Math.floor((Date.now() - new Date(isoDate).getTime()) / 1000)
  );
  if (diffSeconds < 60) return `${diffSeconds}s ago`;
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
}

function StatusBadge({ status }: { status: ReviewStatus }) {
  if (status === 'COMPLETED') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-mono bg-emerald-500/10 text-emerald-400 border border-emerald-500/25">
        <CheckCircle2 className="w-3 h-3" />
        COMPLETED
      </span>
    );
  }
  if (status === 'FAILED') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-mono bg-red-500/10 text-red-400 border border-red-500/25">
        <AlertCircle className="w-3 h-3" />
        FAILED
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-mono bg-amber-500/10 text-amber-300 border border-amber-500/25">
      <Clock className="w-3 h-3" />
      PENDING
    </span>
  );
}

export function PrTable({
  pullRequests,
  repositories,
  selectedStatus,
  selectedRepoId,
  loading,
  error,
  onStatusChange,
  onRepoChange,
  onRefresh,
  onSelectPr,
}: PrTableProps) {
  return (
    <section
      aria-label="Pull Request Queue"
      className="rounded-lg bg-[var(--bg-surface-1)] border border-[var(--border-subtle)] overflow-hidden"
    >
      {/* Toolbar */}
      <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* Status Filter Pills */}
          <div
            role="tablist"
            aria-label="Filter pull requests by status"
            className="inline-flex items-center p-0.5 rounded-md bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
          >
            {STATUS_TABS.map((tab) => {
              const active = selectedStatus === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => onStatusChange(tab.id)}
                  className={`px-2.5 py-1 rounded text-xs font-medium transition-all duration-150 ${
                    active
                      ? 'bg-[var(--bg-surface-3)] text-white shadow-xs'
                      : 'text-[var(--text-secondary)] hover:text-zinc-200'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Repository Dropdown */}
          <select
            aria-label="Filter by repository"
            value={selectedRepoId}
            onChange={(e) => onRepoChange(e.target.value)}
            className="px-2.5 py-1.5 rounded-md text-xs bg-[var(--bg-surface-2)] text-zinc-200 border border-[var(--border-subtle)] hover:border-[var(--border-strong)] focus:outline-none focus:ring-1 focus:ring-emerald-400"
          >
            <option value="ALL">All Repositories</option>
            {repositories.map((repo) => (
              <option key={repo.id} value={repo.id}>
                {repo.owner}/{repo.name}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium bg-[var(--bg-surface-2)] hover:bg-[var(--bg-surface-3)] text-[var(--text-secondary)] hover:text-white border border-[var(--border-subtle)] transition-all active:scale-[0.98] disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* State 1: Error */}
      {error && !loading && (
        <div className="p-8 text-center">
          <div className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-red-500/10 border border-red-500/25 text-red-400 mb-3">
            <AlertCircle className="w-4 h-4" />
          </div>
          <p className="text-sm font-medium text-zinc-200">
            Unable to load pull requests
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)] max-w-md mx-auto">
            {error}. Verify your Express backend is running on port 4000 with CORS enabled.
          </p>
          <button
            type="button"
            onClick={onRefresh}
            className="mt-4 px-3 py-1.5 rounded-md text-xs font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25 transition-colors"
          >
            Retry Connection
          </button>
        </div>
      )}

      {/* State 2: Loading Skeleton */}
      {loading && (
        <div className="divide-y divide-[var(--border-subtle)]">
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="px-4 py-3.5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 flex-1">
                <div className="h-4 w-10 rounded skeleton-shimmer" />
                <div className="h-4 w-64 rounded skeleton-shimmer" />
              </div>
              <div className="flex items-center gap-4">
                <div className="h-5 w-24 rounded-full skeleton-shimmer" />
                <div className="h-4 w-14 rounded skeleton-shimmer" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* State 3: Empty */}
      {!loading && !error && pullRequests.length === 0 && (
        <div className="py-12 px-4 text-center">
          <div className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-white/[0.04] border border-[var(--border-subtle)] text-[var(--text-muted)] mb-3">
            <GitPullRequest className="w-4 h-4" />
          </div>
          <p className="text-sm font-medium text-zinc-200">
            No pull requests match your filters
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Trigger a GitHub webhook event or reset your status and repository filters.
          </p>
        </div>
      )}

      {/* State 4: Populated Table */}
      {!loading && !error && pullRequests.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                <th className="py-2.5 px-4 w-20">PR</th>
                <th className="py-2.5 px-4">Title</th>
                <th className="py-2.5 px-4">Repository</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4 text-right">Updated</th>
                <th className="py-2.5 px-4 w-24 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] text-xs">
              {pullRequests.map((pr, idx) => (
                <tr
                  key={pr.id}
                  onClick={() => onSelectPr(pr)}
                  style={{ animationDelay: `${idx * 30}ms` }}
                  className="animate-enter group cursor-pointer hover:bg-[var(--bg-surface-2)] transition-colors duration-150"
                >
                  <td className="py-3 px-4 font-mono tabular-nums text-[var(--text-secondary)]">
                    #{pr.prNumber}
                  </td>
                  <td className="py-3 px-4 font-medium text-zinc-100 group-hover:text-white">
                    {pr.title}
                  </td>
                  <td className="py-3 px-4">
                    <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-white/[0.04] text-[var(--text-secondary)] border border-[var(--border-subtle)]">
                      {pr.repository.name}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <StatusBadge status={pr.status} />
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-[var(--text-muted)]">
                    {formatRelativeTime(pr.updatedAt)}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400 opacity-80 group-hover:opacity-100">
                      {pr.status === 'COMPLETED' ? 'Inspect' : 'Review'}
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}