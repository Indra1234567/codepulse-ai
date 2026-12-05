'use client';

import React from 'react';
import { DashboardStats } from '@/types';

interface StatsBarProps {
  stats: DashboardStats | null;
  loading: boolean;
}

export function StatsBar({ stats, loading }: StatsBarProps) {
  const items = [
    {
      label: 'Repositories',
      value: stats?.totalRepositories ?? 0,
      accent: 'bg-zinc-400',
    },
    {
      label: 'Total PRs',
      value: stats?.totalPrs ?? 0,
      accent: 'bg-zinc-200',
    },
    {
      label: 'Pending Review',
      value: stats?.pendingPrs ?? 0,
      accent: 'bg-amber-400',
    },
    {
      label: 'Completed',
      value: stats?.completedPrs ?? 0,
      accent: 'bg-emerald-400',
    },
  ];

  return (
    <section
      aria-label="Telemetry Summary"
      className="grid grid-cols-2 lg:grid-cols-4 gap-3"
    >
      {items.map((item, idx) => (
        <div
          key={item.label}
          style={{ animationDelay: `${idx * 30}ms` }}
          className="animate-enter rounded-lg bg-[var(--bg-surface-1)] border border-[var(--border-subtle)] px-4 py-3.5 flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              {item.label}
            </span>
            <span className={`w-1.5 h-1.5 rounded-full ${item.accent}`} />
          </div>

          <div className="mt-2">
            {loading ? (
              <div className="h-7 w-14 rounded skeleton-shimmer" />
            ) : (
              <span className="tabular-nums text-2xl font-semibold tracking-[-0.02em] text-zinc-100">
                {item.value}
              </span>
            )}
          </div>
        </div>
      ))}
    </section>
  );
}