import {
  CodeFileInput,
  DashboardStats,
  IndexRepositoryResponse,
  PullRequest,
  Repository,
  ReviewResponse,
  ReviewStatus,
  SearchCodeResponse,
} from '@/types';

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...init?.headers,
    },
    cache: 'no-store',
  });

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new ApiError(
      response.status,
      payload.error || `Request failed with status ${response.status}`
    );
  }

  return payload as T;
}

export const api = {
  getStats: () => request<DashboardStats>('/stats'),

  getRepositories: async (): Promise<Repository[]> => {
    const res = await request<{ repositories: Repository[] }>('/repositories');
    return res.repositories;
  },

  getPullRequests: async (filters?: {
    status?: ReviewStatus | 'ALL';
    repoId?: string;
  }): Promise<PullRequest[]> => {
    const params = new URLSearchParams();
    if (filters?.status && filters.status !== 'ALL') {
      params.set('status', filters.status);
    }
    if (filters?.repoId && filters.repoId !== 'ALL') {
      params.set('repoId', filters.repoId);
    }
    const qs = params.toString();
    const res = await request<{ data: PullRequest[] }>(
      `/pull-requests${qs ? `?${qs}` : ''}`
    );
    return res.data;
  },

  indexRepository: (repoId: string, files: CodeFileInput[]) =>
    request<IndexRepositoryResponse>(`/repositories/${repoId}/index`, {
      method: 'POST',
      body: JSON.stringify({ files }),
    }),

  searchCode: (repoName: string, query: string, limit = 4) =>
    request<SearchCodeResponse>('/search/code', {
      method: 'POST',
      body: JSON.stringify({ repoName, query, limit }),
    }),

  triggerReview: (pullRequestId: string, diff?: string) =>
    request<ReviewResponse>(`/pull-requests/${pullRequestId}/review`, {
      method: 'POST',
      body: JSON.stringify(diff?.trim() ? { diff } : {}),
    }),
};