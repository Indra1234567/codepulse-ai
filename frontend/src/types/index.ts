export type ReviewStatus = 'PENDING' | 'COMPLETED' | 'FAILED';

export interface Repository {
  id: string;
  githubId: number;
  name: string;
  owner: string;
  url: string | null;
  createdAt: string;
  _count?: {
    pullRequests: number;
  };
}

export interface PullRequest {
  id: string;
  prNumber: number;
  title: string;
  status: ReviewStatus;
  aiSummary: string | null;
  repositoryId: string;
  repository: Repository;
  createdAt: string;
  suggestions?: CodeSuggestion[];
  updatedAt: string;
}

export interface DashboardStats {
  totalRepositories: number;
  totalPrs: number;
  pendingPrs: number;
  completedPrs: number;
  failedPrs: number;
}

export interface RetrievedChunk {
  id: string;
  filePath: string;
  content: string;
  similarity: number;
}

export interface CodeFileInput {
  filePath: string;
  content: string;
}

export interface IndexRepositoryResponse {
  message: string;
  repositoryId: string;
  repoName: string;
  indexedChunks: number;
}

export interface SearchCodeResponse {
  repoName: string;
  query: string;
  matches: RetrievedChunk[];
}

export interface ReviewResponse {
  pullRequest: PullRequest;
  retrievedContext: Array<{
    filePath: string;
    similarity: number;
  }>;
  suggestions?: CodeSuggestion[];
}

export interface CodeSuggestion {
  filePath: string;
  lineNumber: number;
  severity: 'HIGH' | 'MEDIUM' | 'LOW';
  title: string;
  reason: string;
  originalCode: string;
  suggestedCode: string;
  ragSource?: string | null;
}