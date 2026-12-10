'use client';

import React, { useEffect, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Copy,
  Database,
  FileCode2,
  Loader2,
  Sparkles,
  X,
} from 'lucide-react';
import { api } from '@/lib/api';
import { CodeSuggestion, PullRequest } from '@/types';

interface ReviewDrawerProps {
  pullRequest: PullRequest | null;
  onClose: () => void;
  onReviewCompleted: (updatedPr: PullRequest) => void;
}

const SEVERITY_STYLES: Record<
  CodeSuggestion['severity'],
  { badge: string; border: string }
> = {
  HIGH: {
    badge: 'bg-red-500/15 text-red-300 border-red-500/30',
    border: 'border-red-500/25',
  },
  MEDIUM: {
    badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    border: 'border-amber-500/25',
  },
  LOW: {
    badge: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    border: 'border-[var(--border-subtle)]',
  },
};

export function ReviewDrawer({
  pullRequest,
  onClose,
  onReviewCompleted,
}: ReviewDrawerProps) {
  const [diffInput, setDiffInput] = useState('');
  const [showDiffInput, setShowDiffInput] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [copiedSuggestionIdx, setCopiedSuggestionIdx] = useState<number | null>(
    null
  );
  const [retrievedContext, setRetrievedContext] = useState<
    Array<{ filePath: string; similarity: number }>
  >([]);

  useEffect(() => {
    setDiffInput('');
    setShowDiffInput(pullRequest?.status === 'PENDING');
    setError(null);
    setCopied(false);
    setCopiedSuggestionIdx(null);
    setRetrievedContext([]);
  }, [pullRequest?.id, pullRequest?.status]);

  useEffect(() => {
    if (!pullRequest) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pullRequest, onClose]);

  if (!pullRequest) return null;

  const suggestions: CodeSuggestion[] = Array.isArray(pullRequest.suggestions)
    ? pullRequest.suggestions
    : [];

  const handleTriggerReview = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const response = await api.triggerReview(pullRequest.id, diffInput);
      setRetrievedContext(response.retrievedContext || []);
      onReviewCompleted(response.pullRequest);
      setShowDiffInput(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to generate AI review'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyMarkdown = async () => {
    if (!pullRequest.aiSummary) return;
    await navigator.clipboard.writeText(pullRequest.aiSummary);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleCopySuggestionCode = async (code: string, index: number) => {
    await navigator.clipboard.writeText(code);
    setCopiedSuggestionIdx(index);
    setTimeout(() => setCopiedSuggestionIdx(null), 2000);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-pr-title"
      className="fixed inset-0 z-50 flex justify-end"
    >
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-black/65 backdrop-blur-xs transition-opacity"
      />

      {/* Slide-Over Panel */}
      <div className="animate-drawer relative z-10 w-full max-w-2xl h-full bg-[var(--bg-surface-1)] border-l border-[var(--border-strong)] flex flex-col shadow-2xl">
        <div className="h-[2px] w-full bg-gradient-to-r from-emerald-500/80 via-emerald-400/40 to-transparent" />

        {/* Drawer Header */}
        <div className="px-6 py-4 border-b border-[var(--border-subtle)] flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-mono text-[var(--text-secondary)]">
              <span>#{pullRequest.prNumber}</span>
              <span>·</span>
              <span className="px-1.5 py-0.5 rounded bg-white/[0.04] border border-[var(--border-subtle)]">
                {pullRequest.repository.owner}/{pullRequest.repository.name}
              </span>
              {pullRequest.status === 'COMPLETED' && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/25">
                  <CheckCircle2 className="w-3 h-3" />
                  COMPLETED
                </span>
              )}
              {pullRequest.status === 'PENDING' && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] bg-amber-500/10 text-amber-300 border border-amber-500/25">
                  <Clock className="w-3 h-3" />
                  PENDING
                </span>
              )}
              {pullRequest.status === 'FAILED' && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] bg-red-500/10 text-red-400 border border-red-500/25">
                  <AlertCircle className="w-3 h-3" />
                  FAILED
                </span>
              )}
            </div>

            <h2
              id="drawer-pr-title"
              className="mt-1.5 text-base font-semibold tracking-[-0.02em] text-zinc-100 truncate"
            >
              {pullRequest.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close inspector"
            className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-white hover:bg-white/[0.06] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {retrievedContext.length > 0 && (
            <div className="rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] p-3.5">
              <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)] mb-2">
                Retrieved Vector Context (pgvector)
              </div>
              <div className="flex flex-wrap gap-2">
                {retrievedContext.map((ctx) => (
                  <span
                    key={ctx.filePath}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-mono bg-emerald-500/10 text-emerald-300 border border-emerald-500/25"
                  >
                    <FileCode2 className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{ctx.filePath}</span>
                    <span className="tabular-nums text-[11px] text-emerald-400/80">
                      ({Math.round(ctx.similarity * 100)}%)
                    </span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Collapsible Diff Input & Trigger Bar */}
          <div className="rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] overflow-hidden">
            <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setShowDiffInput((prev) => !prev)}
                className="flex items-center gap-1.5 text-xs font-medium text-zinc-200 hover:text-white"
              >
                {showDiffInput ? (
                  <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                )}
                <span>Custom Git Diff Payload</span>
                <span className="text-[11px] text-[var(--text-muted)] font-normal">
                  (optional)
                </span>
              </button>

              <button
                type="button"
                onClick={handleTriggerReview}
                disabled={submitting}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-emerald-500 hover:bg-emerald-400 text-zinc-950 transition-all active:scale-[0.98] disabled:opacity-60 disabled:pointer-events-none"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Analyzing with Gemini...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>
                      {pullRequest.aiSummary ? 'Re-run AI Review' : 'Run AI Review'}
                    </span>
                  </>
                )}
              </button>
            </div>

            {showDiffInput && (
              <div className="px-3.5 pb-3.5 pt-1 border-t border-[var(--border-subtle)]">
                <textarea
                  rows={5}
                  value={diffInput}
                  onChange={(e) => setDiffInput(e.target.value)}
                  placeholder="Paste raw unified git diff here, or leave blank to auto-fetch the live GitHub PR diff..."
                  spellCheck={false}
                  className="w-full rounded-md bg-[var(--bg-canvas)] border border-[var(--border-subtle)] focus:border-emerald-500/50 p-2.5 text-xs font-mono text-zinc-200 placeholder:text-[var(--text-muted)] focus:outline-none"
                />
              </div>
            )}
          </div>

          {error && (
            <div className="rounded-lg bg-red-500/10 border border-red-500/25 p-3.5 flex items-start gap-2.5 text-xs text-red-300">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-red-200">Review execution failed</p>
                <p className="mt-0.5 text-red-300/85">{error}</p>
              </div>
            </div>
          )}

          {/* Structured Line-by-Line Diff Suggestions */}
          {suggestions.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                  Line-by-Line Code Suggestions ({suggestions.length})
                </span>
              </div>

              <div className="space-y-3">
                {suggestions.map((item, idx) => {
                  const style =
                    SEVERITY_STYLES[item.severity] || SEVERITY_STYLES.LOW;
                  const originalLines = item.originalCode
                    ? item.originalCode.split('\n')
                    : [];
                  const suggestedLines = item.suggestedCode
                    ? item.suggestedCode.split('\n')
                    : [];

                  return (
                    <div
                      key={`${item.filePath}-${item.lineNumber}-${idx}`}
                      className={`rounded-lg bg-[var(--bg-canvas)] border ${style.border} overflow-hidden`}
                    >
                      {/* Suggestion Card Header */}
                      <div className="px-3.5 py-2.5 bg-[var(--bg-surface-2)] border-b border-[var(--border-subtle)] flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold border ${style.badge}`}
                          >
                            {item.severity}
                          </span>
                          <span className="inline-flex items-center gap-1 text-xs font-mono text-zinc-200 truncate">
                            <FileCode2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            <span className="truncate">{item.filePath}</span>
                            {item.lineNumber > 0 && (
                              <span className="text-[var(--text-muted)]">
                                :{item.lineNumber}
                              </span>
                            )}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          {item.ragSource && (
                            <span
                              title={`Grounded by RAG context: ${item.ragSource}`}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-500/10 text-emerald-300 border border-emerald-500/20"
                            >
                              <Database className="w-2.5 h-2.5" />
                              <span className="truncate max-w-[140px]">
                                {item.ragSource}
                              </span>
                            </span>
                          )}

                          <button
                            type="button"
                            onClick={() =>
                              handleCopySuggestionCode(item.suggestedCode, idx)
                            }
                            className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium text-[var(--text-secondary)] hover:text-white bg-white/[0.04] hover:bg-white/[0.08] border border-[var(--border-subtle)] transition-colors"
                          >
                            {copiedSuggestionIdx === idx ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-400" />
                                <span className="text-emerald-400">
                                  Copied Fix
                                </span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span>Copy Fix</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>

                      {/* Explanation */}
                      <div className="px-3.5 py-2.5 border-b border-[var(--border-subtle)]">
                        <p className="text-xs font-semibold text-zinc-100">
                          {item.title}
                        </p>
                        <p className="mt-1 text-xs leading-5 text-[var(--text-secondary)]">
                          {item.reason}
                        </p>
                      </div>

                      {/* Red / Green Unified Git Diff Block */}
                      <div className="font-mono text-[11px] leading-5 overflow-x-auto divide-y divide-white/[0.03]">
                        {originalLines.length > 0 && (
                          <div className="bg-red-950/35 py-1.5">
                            {originalLines.map((line, lineIdx) => (
                              <div
                                key={`orig-${lineIdx}`}
                                className="px-3.5 flex gap-3 text-red-200/90 whitespace-pre"
                              >
                                <span className="select-none text-red-400 font-semibold">
                                  -
                                </span>
                                <span>{line}</span>
                              </div>
                            ))}
                          </div>
                        )}

                        {suggestedLines.length > 0 && (
                          <div className="bg-emerald-950/35 py-1.5">
                            {suggestedLines.map((line, lineIdx) => (
                              <div
                                key={`sugg-${lineIdx}`}
                                className="px-3.5 flex gap-3 text-emerald-200 whitespace-pre"
                              >
                                <span className="select-none text-emerald-400 font-semibold">
                                  +
                                </span>
                                <span>{line}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* AI Review Summary Report */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                {suggestions.length > 0
                  ? 'Executive Summary'
                  : 'AI Code Review Report'}
              </span>

              {pullRequest.aiSummary && (
                <button
                  type="button"
                  onClick={handleCopyMarkdown}
                  className="inline-flex items-center gap-1.5 px-2 py-1 rounded text-[11px] font-medium text-[var(--text-secondary)] hover:text-white bg-white/[0.04] hover:bg-white/[0.08] border border-[var(--border-subtle)] transition-colors"
                >
                  {copied ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-400" />
                      <span className="text-emerald-400">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copy Markdown</span>
                    </>
                  )}
                </button>
              )}
            </div>

            {pullRequest.aiSummary ? (
              <div className="rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] p-5 text-xs leading-relaxed text-zinc-300 space-y-3">
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  components={{
                    h1: ({ children }) => (
                      <h1 className="text-base font-semibold text-white tracking-[-0.02em] pt-2 pb-1 border-b border-[var(--border-subtle)]">
                        {children}
                      </h1>
                    ),
                    h2: ({ children }) => (
                      <h2 className="text-sm font-semibold text-zinc-100 tracking-[-0.01em] pt-3 pb-1">
                        {children}
                      </h2>
                    ),
                    h3: ({ children }) => (
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-400 pt-2.5">
                        {children}
                      </h3>
                    ),
                    p: ({ children }) => (
                      <p className="text-xs leading-6 text-zinc-300">{children}</p>
                    ),
                    ul: ({ children }) => (
                      <ul className="list-disc pl-5 space-y-1.5 text-zinc-300">
                        {children}
                      </ul>
                    ),
                    ol: ({ children }) => (
                      <ol className="list-decimal pl-5 space-y-1.5 text-zinc-300">
                        {children}
                      </ol>
                    ),
                    li: ({ children }) => (
                      <li className="leading-relaxed">{children}</li>
                    ),
                    strong: ({ children }) => (
                      <strong className="font-semibold text-white">
                        {children}
                      </strong>
                    ),
                    code: ({ className, children, ...props }) => {
                      const isBlock = Boolean(className);
                      if (isBlock) {
                        return (
                          <code
                            className="block overflow-x-auto rounded-md bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] p-3 font-mono text-[11px] leading-5 text-emerald-200 my-2"
                            {...props}
                          >
                            {children}
                          </code>
                        );
                      }
                      return (
                        <code
                          className="px-1.5 py-0.5 rounded bg-white/[0.07] font-mono text-[11px] text-emerald-300"
                          {...props}
                        >
                          {children}
                        </code>
                      );
                    },
                  }}
                >
                  {pullRequest.aiSummary}
                </ReactMarkdown>
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-[var(--border-strong)] p-8 text-center">
                <Sparkles className="w-5 h-5 text-emerald-400/70 mx-auto mb-2" />
                <p className="text-xs font-medium text-zinc-200">
                  No AI review generated yet
                </p>
                <p className="mt-1 text-xs text-[var(--text-secondary)] max-w-sm mx-auto">
                  Click{' '}
                  <span className="text-emerald-400 font-medium">
                    Run AI Review
                  </span>{' '}
                  above to retrieve relevant repository chunks from pgvector and
                  generate a Gemini code review.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}