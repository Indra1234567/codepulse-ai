'use client';

import React, { useEffect, useState } from 'react';
import {
  Activity,
  Database,
  FolderGit2,
  GitPullRequest,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
} from 'lucide-react';

export type WorkspaceTab = 'reviews' | 'rag' | 'repositories';

interface AppShellProps {
  activeTab: WorkspaceTab;
  onTabChange: (tab: WorkspaceTab) => void;
  onOpenCommandSearch: () => void;
  pendingCount?: number;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{
  id: WorkspaceTab;
  label: string;
  shortcut: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'reviews', label: 'Pull Requests', shortcut: '1', icon: GitPullRequest },
  { id: 'rag', label: 'RAG Knowledge Base', shortcut: '2', icon: Database },
  { id: 'repositories', label: 'Repositories', shortcut: '3', icon: FolderGit2 },
];

export function AppShell({
  activeTab,
  onTabChange,
  onOpenCommandSearch,
  pendingCount = 0,
  children,
}: AppShellProps) {
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onOpenCommandSearch();
        return;
      }

      if (isInput) return;

      if (e.key === '[') {
        setCollapsed((prev) => !prev);
      } else if (e.key === '1') {
        onTabChange('reviews');
      } else if (e.key === '2') {
        onTabChange('rag');
      } else if (e.key === '3') {
        onTabChange('repositories');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onOpenCommandSearch, onTabChange]);

  const activeNav = NAV_ITEMS.find((item) => item.id === activeTab);

  return (
    <div className="min-h-screen flex bg-[var(--bg-canvas)] text-[var(--text-primary)] selection:bg-emerald-500/20 selection:text-emerald-300">
      {/* Collapsible Left Sidebar */}
      <aside
        aria-label="Primary Navigation"
        className={`sticky top-0 h-screen flex flex-col justify-between bg-[var(--bg-surface-1)] border-r border-[var(--border-subtle)] transition-[width] duration-200 ease-out shrink-0 ${
          collapsed ? 'w-16' : 'w-60'
        }`}
      >
        <div>
          {/* Brand Header */}
          <div className="h-12 px-3.5 flex items-center justify-between border-b border-[var(--border-subtle)]">
            <div className="flex items-center gap-2.5 overflow-hidden">
              <div className="w-7 h-7 rounded-md bg-emerald-500/12 border border-emerald-500/30 flex items-center justify-center shrink-0">
                <Activity className="w-4 h-4 text-emerald-400" />
              </div>
              {!collapsed && (
                <div className="flex items-center gap-2 truncate">
                  <span className="font-semibold text-sm tracking-[-0.02em]">
                    CodePulse
                  </span>
                  <span className="text-[10px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded bg-white/[0.05] text-[var(--text-secondary)] border border-[var(--border-subtle)]">
                    AI
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="p-2 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onTabChange(item.id)}
                  title={collapsed ? `${item.label} (${item.shortcut})` : undefined}
                  className={`w-full group flex items-center justify-between px-2.5 py-2 rounded-md text-xs font-medium transition-all duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald-400 ${
                    isActive
                      ? 'bg-white/[0.07] text-white border border-[var(--border-strong)]'
                      : 'text-[var(--text-secondary)] hover:text-white hover:bg-white/[0.04] border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon
                      className={`w-4 h-4 shrink-0 transition-colors ${
                        isActive
                          ? 'text-emerald-400'
                          : 'text-[var(--text-muted)] group-hover:text-zinc-300'
                      }`}
                    />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </span>

                  {!collapsed && (
                    <span className="flex items-center gap-1.5">
                      {item.id === 'reviews' && pendingCount > 0 && (
                        <span className="tabular-nums text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-amber-400/15 text-amber-300 border border-amber-400/25">
                          {pendingCount}
                        </span>
                      )}
                      <kbd className="text-[10px] font-mono text-[var(--text-muted)] px-1 rounded bg-white/[0.03]">
                        {item.shortcut}
                      </kbd>
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer */}
        <div className="p-2 border-t border-[var(--border-subtle)] space-y-1">
          {!collapsed && (
            <div className="px-2.5 py-2 rounded-md bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span className="text-[11px] text-[var(--text-secondary)]">
                  pgvector + Gemini
                </span>
              </div>
              <span className="text-[10px] font-mono text-[var(--text-muted)]">
                1536d
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs text-[var(--text-muted)] hover:text-zinc-200 hover:bg-white/[0.04] transition-colors"
          >
            <span className="flex items-center gap-2">
              {collapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <>
                  <PanelLeftClose className="w-4 h-4" />
                  <span>Collapse</span>
                </>
              )}
            </span>
            {!collapsed && (
              <kbd className="text-[10px] font-mono px-1 rounded bg-white/[0.04]">
                [
              </kbd>
            )}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Command Bar */}
        <header className="sticky top-0 z-20 h-12 px-6 bg-[var(--bg-canvas)]/85 backdrop-blur-md border-b border-[var(--border-subtle)] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs">
            <span className="text-[var(--text-muted)]">Workspace</span>
            <span className="text-[var(--text-muted)]">/</span>
            <span className="font-medium text-zinc-100 tracking-[-0.01em]">
              {activeNav?.label}
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenCommandSearch}
            className="flex items-center justify-between gap-6 px-3 py-1.5 rounded-md bg-[var(--bg-surface-2)] hover:bg-[var(--bg-surface-3)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-xs text-[var(--text-secondary)] transition-all duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald-400"
          >
            <span className="flex items-center gap-2">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)]" />
              <span>Semantic code search...</span>
            </span>
            <kbd className="text-[10px] font-mono text-[var(--text-muted)] px-1.5 py-0.5 rounded bg-black/40 border border-[var(--border-subtle)]">
              ⌘K
            </kbd>
          </button>
        </header>

        {/* Primary Workspace Canvas */}
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-6 py-6">
          {children}
        </main>
      </div>
    </div>
  );
}