'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  FileCode2,
  Loader2,
  Search,
  Sparkles,
  Upload,
} from 'lucide-react';
import { api } from '@/lib/api';
import { Repository } from '@/types';

interface RagExplorerProps {
  repositories: Repository[];
  initialRepoId?: string;
}

interface SearchMatch {
  id?: string;
  filePath: string;
  content: string;
  similarity: number;
}

export function RagExplorer({
  repositories,
  initialRepoId,
}: RagExplorerProps) {
  const [selectedRepoId, setSelectedRepoId] = useState<string>(
    initialRepoId || repositories[0]?.id || ''
  );

  useEffect(() => {
    if (initialRepoId) {
      setSelectedRepoId(initialRepoId);
    } else if (!selectedRepoId && repositories.length > 0) {
      setSelectedRepoId(repositories[0].id);
    }
  }, [initialRepoId, repositories, selectedRepoId]);

  const activeRepo = repositories.find((r) => r.id === selectedRepoId);

  // Left Pane: Indexer State
  const [filePath, setFilePath] = useState('');
  const [fileContent, setFileContent] = useState('');
  const [indexing, setIndexing] = useState(false);
  const [indexSuccess, setIndexSuccess] = useState<string | null>(null);
  const [indexError, setIndexError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Right Pane: Semantic Search State
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState<number>(4);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [matches, setMatches] = useState<SearchMatch[]>([]);
  const [hasSearched, setHasSearched] = useState(false);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!filePath.trim()) {
      setFilePath(file.name);
    }
    const reader = new FileReader();
    reader.onload = () => {
      setFileContent(typeof reader.result === 'string' ? reader.result : '');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleIndexSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRepoId || !filePath.trim() || !fileContent.trim()) return;

    setIndexing(true);
    setIndexError(null);
    setIndexSuccess(null);

    try {
      const res = await api.indexRepository(selectedRepoId, [
        { filePath: filePath.trim(), content: fileContent },
      ]);
      const count =
        typeof res === 'object' && res !== null && 'chunksIndexed' in res
          ? ` (${(res as { chunksIndexed?: number }).chunksIndexed} chunks)`
          : '';
      setIndexSuccess(`Indexed ${filePath.trim()}${count} into pgvector.`);
      setFilePath('');
      setFileContent('');
    } catch (err) {
      setIndexError(
        err instanceof Error ? err.message : 'Failed to index file'
      );
    } finally {
      setIndexing(false);
    }
  };

  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRepo || !query.trim()) return;

    setSearching(true);
    setSearchError(null);
    setHasSearched(true);

    try {
      const res = await api.searchCode(activeRepo.name, query.trim(), limit);
      const rawResults = Array.isArray(res)
        ? res
        : (res as { matches?: SearchMatch[]; results?: SearchMatch[] })?.matches ??
          (res as { results?: SearchMatch[] })?.results ??
          [];
      setMatches(rawResults);
    } catch (err) {
      setSearchError(
        err instanceof Error ? err.message : 'Semantic search failed'
      );
      setMatches([]);
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="space-y-5 animate-enter">
      {/* Header & Target Repository Selector */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-base font-semibold tracking-[-0.02em] text-zinc-100">
            RAG Knowledge Base
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Chunk and embed repository files into PostgreSQL pgvector and test cosine similarity retrieval.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label
            htmlFor="rag-repo-select"
            className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]"
          >
            Target Repo
          </label>
          <select
            id="rag-repo-select"
            value={selectedRepoId}
            onChange={(e) => {
              setSelectedRepoId(e.target.value);
              setMatches([]);
              setHasSearched(false);
            }}
            className="px-3 py-1.5 rounded-md text-xs font-mono bg-[var(--bg-surface-2)] text-zinc-100 border border-[var(--border-subtle)] hover:border-[var(--border-strong)] focus:outline-none focus:ring-1 focus:ring-emerald-400"
          >
            {repositories.length === 0 && (
              <option value="">No repositories found</option>
            )}
            {repositories.map((repo) => (
              <option key={repo.id} value={repo.id}>
                {repo.owner}/{repo.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Split-Pane Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        {/* LEFT PANE: Vector Indexer */}
        <section
          aria-label="Index Source File"
          className="rounded-lg bg-[var(--bg-surface-1)] border border-[var(--border-subtle)] overflow-hidden"
        >
          <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-emerald-400" />
              <h2 className="text-xs font-semibold text-zinc-100">
                1. Index Repository File
              </h2>
            </div>

            <div>
              <input
                ref={fileInputRef}
                type="file"
                onChange={handleFileUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-medium bg-[var(--bg-surface-2)] hover:bg-[var(--bg-surface-3)] text-[var(--text-secondary)] hover:text-white border border-[var(--border-subtle)] transition-colors"
              >
                <Upload className="w-3 h-3" />
                <span>Load Local File</span>
              </button>
            </div>
          </div>

          <form onSubmit={handleIndexSubmit} className="p-4 space-y-3.5">
            <div>
              <label
                htmlFor="rag-file-path"
                className="block text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)] mb-1.5"
              >
                Repository File Path
              </label>
              <input
                id="rag-file-path"
                type="text"
                value={filePath}
                onChange={(e) => setFilePath(e.target.value)}
                placeholder="e.g. src/middleware/verifyToken.ts"
                spellCheck={false}
                className="w-full px-3 py-2 rounded-md bg-[var(--bg-canvas)] border border-[var(--border-subtle)] focus:border-emerald-500/50 text-xs font-mono text-zinc-100 placeholder:text-[var(--text-muted)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="rag-file-content"
                className="block text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)] mb-1.5"
              >
                Source Code Content
              </label>
              <textarea
                id="rag-file-content"
                rows={12}
                value={fileContent}
                onChange={(e) => setFileContent(e.target.value)}
                placeholder="Paste source code here to split into chunks and generate Gemini embeddings..."
                spellCheck={false}
                className="w-full p-3 rounded-md bg-[var(--bg-canvas)] border border-[var(--border-subtle)] focus:border-emerald-500/50 text-xs font-mono leading-5 text-zinc-200 placeholder:text-[var(--text-muted)] focus:outline-none"
              />
            </div>

            {indexError && (
              <div className="rounded-md bg-red-500/10 border border-red-500/25 px-3 py-2 flex items-center gap-2 text-xs text-red-300">
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                <span>{indexError}</span>
              </div>
            )}

            {indexSuccess && (
              <div className="rounded-md bg-emerald-500/10 border border-emerald-500/25 px-3 py-2 flex items-center gap-2 text-xs text-emerald-300">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{indexSuccess}</span>
              </div>
            )}

            <div className="flex items-center justify-between pt-1">
              <span className="text-[11px] text-[var(--text-muted)] font-mono">
                gemini-embedding-001 · 1536d
              </span>
              <button
                type="submit"
                disabled={
                  indexing ||
                  !selectedRepoId ||
                  !filePath.trim() ||
                  !fileContent.trim()
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-medium bg-emerald-500 hover:bg-emerald-400 text-zinc-950 transition-all active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none"
              >
                {indexing ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Embedding Chunks...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Generate &amp; Store Embeddings</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </section>

        {/* RIGHT PANE: Semantic Search Sandbox */}
        <section
          aria-label="Semantic Code Search"
          className="rounded-lg bg-[var(--bg-surface-1)] border border-[var(--border-subtle)] overflow-hidden"
        >
          <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Search className="w-4 h-4 text-emerald-400" />
              <h2 className="text-xs font-semibold text-zinc-100">
                2. Semantic Similarity Search
              </h2>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-[var(--text-muted)]">Top-K</span>
              <select
                aria-label="Top K results"
                value={limit}
                onChange={(e) => setLimit(Number(e.target.value))}
                className="px-2 py-0.5 rounded text-xs font-mono tabular-nums bg-[var(--bg-surface-2)] text-zinc-200 border border-[var(--border-subtle)] focus:outline-none"
              >
                <option value={2}>2</option>
                <option value={4}>4</option>
                <option value={6}>6</option>
                <option value={8}>8</option>
              </select>
            </div>
          </div>

          <div className="p-4 space-y-4">
            <form onSubmit={handleSearchSubmit} className="flex gap-2">
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Query codebase context (e.g. JWT auth middleware or Prisma schema)..."
                className="flex-1 px-3 py-2 rounded-md bg-[var(--bg-canvas)] border border-[var(--border-subtle)] focus:border-emerald-500/50 text-xs text-zinc-100 placeholder:text-[var(--text-muted)] focus:outline-none"
              />
              <button
                type="submit"
                disabled={searching || !activeRepo || !query.trim()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-medium bg-[var(--bg-surface-3)] hover:bg-white/[0.12] text-white border border-[var(--border-strong)] transition-all active:scale-[0.98] disabled:opacity-50"
              >
                {searching ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Search className="w-3.5 h-3.5 text-emerald-400" />
                )}
                <span>Search</span>
              </button>
            </form>

            {searchError && (
              <div className="rounded-md bg-red-500/10 border border-red-500/25 px-3 py-2 flex items-center gap-2 text-xs text-red-300">
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                <span>{searchError}</span>
              </div>
            )}

            {!hasSearched && !searching && (
              <div className="rounded-lg border border-dashed border-[var(--border-subtle)] py-12 px-4 text-center">
                <Search className="w-5 h-5 text-[var(--text-muted)] mx-auto mb-2" />
                <p className="text-xs font-medium text-zinc-300">
                  Test how Gemini retrieves context for PRs
                </p>
                <p className="mt-1 text-xs text-[var(--text-secondary)] max-w-sm mx-auto">
                  Enter a code snippet or architectural question to see which indexed chunks score highest in cosine similarity.
                </p>
              </div>
            )}

            {searching && (
              <div className="space-y-3">
                {[0, 1].map((n) => (
                  <div
                    key={n}
                    className="rounded-md bg-[var(--bg-canvas)] border border-[var(--border-subtle)] p-3.5 space-y-2"
                  >
                    <div className="h-4 w-48 rounded skeleton-shimmer" />
                    <div className="h-20 w-full rounded skeleton-shimmer" />
                  </div>
                ))}
              </div>
            )}

            {hasSearched && !searching && matches.length === 0 && !searchError && (
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-10 px-4 text-center">
                <p className="text-xs font-medium text-zinc-200">
                  No matching chunks found for {activeRepo?.name}
                </p>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  Index at least one source file on the left pane first, then re-run your search.
                </p>
              </div>
            )}

            {!searching && matches.length > 0 && (
              <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
                {matches.map((match, idx) => (
                  <div
                    key={match.id ?? `${match.filePath}-${idx}`}
                    className="rounded-md bg-[var(--bg-canvas)] border border-[var(--border-subtle)] overflow-hidden"
                  >
                    <div className="px-3 py-2 bg-[var(--bg-surface-2)] border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-mono text-xs text-zinc-200 truncate">
                        <FileCode2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span className="truncate">{match.filePath}</span>
                      </span>
                      <span className="tabular-nums shrink-0 text-[11px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-500/25">
                        {Math.round(match.similarity * 100)}% match
                      </span>
                    </div>
                    <pre className="p-3 text-[11px] font-mono leading-5 text-zinc-300 overflow-x-auto">
                      <code>{match.content}</code>
                    </pre>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}