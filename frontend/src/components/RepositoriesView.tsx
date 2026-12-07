'use client';

import React from 'react';
import {
  Database,
  FolderGit2,
  GitPullRequest,
  RefreshCw,
} from 'lucide-react';
import { Repository } from '@/types';

interface RepositoriesViewProps {
  repositories: Repository[];
  loading: boolean;
  onRefresh: () => void;
  onFilterPrsByRepo: (repoId: string) => void;
  onIndexRepo: (repoId: string) => void;
}

export function RepositoriesView({
  repositories,
  loading,
  onRefresh,
  onFilterPrsByRepo,
  onIndexRepo,
}: RepositoriesViewProps) {
  return (
    <div className="space-y-5 animate-enter">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-base font-semibold tracking-[-0.02em] text-zinc-100">
            Connected Repositories
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Repositories automatically registered via GitHub Pull Request webhooks.
          </p>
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

      {repositories.length === 0 && !loading ? (
        <div className="rounded-lg bg-[var(--bg-surface-1)] border border-[var(--border-subtle)] py-14 px-4 text-center">
          <FolderGit2 className="w-6 h-6 text-[var(--text-muted)] mx-auto mb-2.5" />
          <p className="text-sm font-medium text-zinc-200">
            No repositories registered yet
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)] max-w-md mx-auto">
            Send a GitHub Pull Request webhook event to your backend to register your first repository automatically.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {repositories.map((repo) => (
            <div
              key={repo.id}
              className="rounded-lg bg-[var(--bg-surface-1)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] p-4 flex flex-col justify-between gap-4 transition-colors"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-xs font-mono text-[var(--text-secondary)]">
                    <FolderGit2 className="w-4 h-4 text-emerald-400" />
                    <span>{repo.owner}</span>
                  </span>
                  <span className="tabular-nums text-[10px] font-mono px-2 py-0.5 rounded bg-white/[0.04] text-[var(--text-muted)] border border-[var(--border-subtle)]">
                    ID {repo.githubId}
                  </span>
                </div>

                <h2 className="mt-2 text-sm font-semibold tracking-[-0.01em] text-zinc-100">
                  {repo.name}
                </h2>
              </div>

              <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onFilterPrsByRepo(repo.id)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium bg-[var(--bg-surface-2)] hover:bg-[var(--bg-surface-3)] text-zinc-200 border border-[var(--border-subtle)] transition-colors"
                >
                  <GitPullRequest className="w-3.5 h-3.5 text-zinc-400" />
                  <span>View PRs</span>
                </button>

                <button
                  type="button"
                  onClick={() => onIndexRepo(repo.id)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium bg-emerald-500/12 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/25 transition-colors"
                >
                  <Database className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Index Code</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}