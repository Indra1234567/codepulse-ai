import { GoogleGenAI, Type } from "@google/genai";
import { z } from "zod";
import { prisma } from "../config/db";
import { searchSimilarCode } from "./rag.service";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const GITHUB_HEADERS: Record<string, string> = {
  "User-Agent": "CodePulseAI-Reviewer",
  ...(process.env.GITHUB_TOKEN
    ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` }
    : {}),
};

const IGNORED_FILE_PATTERNS = [
  /package-lock\.json$/i,
  /pnpm-lock\.yaml$/i,
  /yarn\.lock$/i,
  /\.lock$/i,
  /\.min\.(js|css)$/i,
  /dist\//i,
  /build\//i,
];

async function generateWithRetry(
  params: Parameters<typeof ai.models.generateContent>[0],
  maxRetries = 3,
) {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await ai.models.generateContent(params);
    } catch (err: any) {
      const status = err?.status ?? err?.code;
      const isTransient = status === 503 || status === 429;
      if (!isTransient || attempt === maxRetries) {
        throw err;
      }
      const delayMs = 1500 * attempt;
      console.warn(
        `[Gemini] ${status} on attempt ${attempt}/${maxRetries}. Retrying in ${delayMs}ms...`,
      );
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw new Error("Unreachable retry loop");
}

async function fetchGitHubPrDiff(
  owner: string,
  repo: string,
  prNumber: number,
): Promise<string | null> {
  // Primary: GitHub REST API with v3.diff media type
  try {
    const apiUrl = `https://api.github.com/repos/${owner}/${repo}/pulls/${prNumber}`;
    const res = await fetch(apiUrl, {
      headers: {
        ...GITHUB_HEADERS,
        Accept: "application/vnd.github.v3.diff",
      },
    });
    if (res.ok) {
      const text = (await res.text()).trim();
      console.log(
        `[GitHub] Fetched diff via API for ${owner}/${repo}#${prNumber} (${text.length} chars)`,
      );
      if (text) return text;
    } else {
      console.warn(
        `[GitHub] API diff failed for #${prNumber}: ${res.status} ${res.statusText}`,
      );
    }
  } catch (err) {
    console.warn(`[GitHub] API diff error for #${prNumber}:`, err);
  }

  // Fallback: public .diff URL
  try {
    const res = await fetch(
      `https://github.com/${owner}/${repo}/pull/${prNumber}.diff`,
      {
        headers: {
          "User-Agent": "CodePulseAI-Reviewer",
          Accept: "text/plain",
        },
        redirect: "follow",
      },
    );
    if (res.ok) {
      const text = (await res.text()).trim();
      console.log(
        `[GitHub] Fetched diff via .diff URL for ${owner}/${repo}#${prNumber} (${text.length} chars)`,
      );
      if (text) return text;
    } else {
      console.warn(
        `[GitHub] .diff URL failed for #${prNumber}: ${res.status} ${res.statusText}`,
      );
    }
  } catch (err) {
    console.warn(`[GitHub] .diff URL error for #${prNumber}:`, err);
  }

  return null;
}

async function fetchChangedFileContents(
  owner: string,
  repo: string,
  prNumber: number,
  maxFiles = 5,
  maxCharsPerFile = 6000,
): Promise<string> {
  try {
    const filesRes = await fetch(
      `https://api.github.com/repos/${owner}/${repo}/pulls/${prNumber}/files`,
      {
        headers: {
          ...GITHUB_HEADERS,
          Accept: "application/vnd.github+json",
        },
      },
    );

    if (!filesRes.ok) {
      console.warn(
        `[GitHub] Failed to list changed files for #${prNumber}: ${filesRes.status} ${filesRes.statusText}`,
      );
      return "";
    }

    const files = (await filesRes.json()) as Array<{
      filename: string;
      status: string;
      raw_url?: string;
    }>;

    const targetFiles = files
      .filter(
        (f) =>
          f.status !== "removed" &&
          Boolean(f.raw_url) &&
          !IGNORED_FILE_PATTERNS.some((pattern) => pattern.test(f.filename)),
      )
      .slice(0, maxFiles);

    const contents = await Promise.all(
      targetFiles.map(async (file) => {
        try {
          const rawRes = await fetch(file.raw_url!, { headers: GITHUB_HEADERS });
          if (!rawRes.ok) {
            console.warn(
              `[GitHub] Raw fetch failed for ${file.filename}: ${rawRes.status}`,
            );
            return "";
          }
          const rawText = await rawRes.text();
          const clipped = rawText.slice(0, maxCharsPerFile);
          const truncatedNote =
            rawText.length > maxCharsPerFile ? "\n/* ...truncated... */" : "";
          return `### Full File: \`${file.filename}\`\n\`\`\`\n${clipped}${truncatedNote}\n\`\`\``;
        } catch (err) {
          console.warn(`[GitHub] Raw fetch error for ${file.filename}:`, err);
          return "";
        }
      }),
    );

    const combined = contents.filter(Boolean).join("\n\n");
    console.log(
      `[GitHub] Loaded ${contents.filter(Boolean).length}/${targetFiles.length} full file snapshot(s) for #${prNumber}`,
    );
    return combined;
  } catch (err) {
    console.warn(`[GitHub] Changed files fetch error for #${prNumber}:`, err);
    return "";
  }
}

export interface ReviewInput {
  pullRequestId: string;
  diff?: string;
}

const CodeSuggestionSchema = z.object({
  filePath: z.string(),
  lineNumber: z.number().int().nonnegative(),
  severity: z.enum(["HIGH", "MEDIUM", "LOW"]),
  title: z.string(),
  reason: z.string(),
  originalCode: z.string(),
  suggestedCode: z.string(),
  ragSource: z.string().nullable().optional(),
});

const StructuredReviewSchema = z.object({
  summary: z.string(),
  suggestions: z.array(CodeSuggestionSchema),
});

export type CodeSuggestion = z.infer<typeof CodeSuggestionSchema>;

export async function generatePullRequestReview({
  pullRequestId,
  diff,
}: ReviewInput) {
  const pr = await prisma.pullRequest.findUnique({
    where: { id: pullRequestId },
    include: { repository: true },
  });

  if (!pr) {
    throw new Error("PULL_REQUEST_NOT_FOUND");
  }

  try {
    // 1. Resolve diff (manual override or live fetch from GitHub)
    const manualDiff = diff?.trim();
    const fetchedDiff = manualDiff
      ? null
      : await fetchGitHubPrDiff(
        pr.repository.owner,
        pr.repository.name,
        pr.prNumber,
      );

    const effectiveDiff = manualDiff || fetchedDiff;
    if (!effectiveDiff) {
      throw new Error(
        `Could not fetch diff for ${pr.repository.owner}/${pr.repository.name}#${pr.prNumber}. Ensure the repository is public or configure GITHUB_TOKEN.`,
      );
    }

    // 2. Fetch full snapshots of changed files when reviewing automatically
    const changedFilesBlock = manualDiff
      ? ""
      : await fetchChangedFileContents(
        pr.repository.owner,
        pr.repository.name,
        pr.prNumber,
      );

    // 3. Retrieve relevant codebase chunks from pgvector for RAG grounding
    const searchQuery = `${pr.title}\n${effectiveDiff.slice(0, 1500)}`;
    const relatedChunks = await searchSimilarCode(
      pr.repository.name,
      searchQuery,
      4,
    );

    const contextBlock =
      relatedChunks.length > 0
        ? relatedChunks
          .map(
            (chunk, idx) =>
              `### Context ${idx + 1}: \`${chunk.filePath}\` (similarity: ${chunk.similarity.toFixed(2)})\n\`\`\`typescript\n${chunk.content}\n\`\`\``,
          )
          .join("\n\n")
        : "No indexed codebase context available yet.";

    const prUrl = pr.repository.url
      ? `${pr.repository.url}/pull/${pr.prNumber}`
      : `PR #${pr.prNumber}`;

    // 4. Prompt Gemini for structured line-by-line diff suggestions
    const prompt = `You are a Principal Software Engineer conducting a pull request review for "${pr.repository.owner}/${pr.repository.name}".

## Pull Request Metadata
- **PR #${pr.prNumber}:** ${pr.title}
- **URL:** ${prUrl}

## Existing Codebase Context (Retrieved via Vector Search)
${contextBlock}

## Full Content of Changed Files (Surrounding Context)
${changedFilesBlock || "No full file snapshots loaded."}

## Pull Request Diff / Changes
\`\`\`diff
${effectiveDiff}
\`\`\`

## Instructions
1. Write a concise Markdown \`summary\` (2-4 sentences covering overall impact, security posture, and architectural fit).
2. Thoroughly audit every changed line and return concrete, line-level \`suggestions\` for:
   - Type safety (e.g., usage of \`any\`, unsafe casts)
   - Reliability & resilience (e.g., missing \`fetch\` timeouts / \`AbortSignal.timeout\`, linear vs. exponential backoff with jitter, silent catches)
   - Security & validation (e.g., missing env validation, unvalidated external JSON, sensitive data in logs)
   - Edge cases & maintainability (e.g., hardcoded limits, duplicate logic, missing cleanup)
   Each suggestion must include:
   - \`filePath\`: exact relative path from the diff (e.g., "backend/src/services/review.service.ts").
   - \`lineNumber\`: starting line number in the new version of the file (use 0 if unknown).
   - \`severity\`: "HIGH" (security/crash/data loss), "MEDIUM" (bug/performance/reliability), or "LOW" (type safety/readability/cleanup).
   - \`title\`: short 4-8 word issue headline.
   - \`reason\`: clear explanation of why this change is needed.
   - \`originalCode\`: exact snippet from the PR diff being replaced (without leading '+' diff markers).
   - \`suggestedCode\`: clean, drop-in replacement code matching the repository's style.
   - \`ragSource\`: file path from the Retrieved Context above if that context informed the suggestion, otherwise null.
3. Only return an empty \`suggestions\` array if the PR contains zero executable code changes (e.g., typo/README-only). For real code changes, aim to return 2–5 actionable suggestions ordered by severity.`;

    const response = await generateWithRetry({
      model: "gemini-3.5-flash-lite",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING },
            suggestions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  filePath: { type: Type.STRING },
                  lineNumber: { type: Type.INTEGER },
                  severity: {
                    type: Type.STRING,
                    enum: ["HIGH", "MEDIUM", "LOW"],
                  },
                  title: { type: Type.STRING },
                  reason: { type: Type.STRING },
                  originalCode: { type: Type.STRING },
                  suggestedCode: { type: Type.STRING },
                  ragSource: { type: Type.STRING, nullable: true },
                },
                required: [
                  "filePath",
                  "lineNumber",
                  "severity",
                  "title",
                  "reason",
                  "originalCode",
                  "suggestedCode",
                ],
              },
            },
          },
          required: ["summary", "suggestions"],
        },
      },
    });

    const rawJson = response.text?.trim();
    if (!rawJson) {
      throw new Error("Empty response returned from Gemini");
    }

    const parsed = StructuredReviewSchema.parse(JSON.parse(rawJson));

    // 5. Persist structured suggestions + summary and mark PR as COMPLETED
    const updatedPr = await prisma.pullRequest.update({
      where: { id: pr.id },
      data: {
        status: "COMPLETED",
        aiSummary: parsed.summary,
        suggestions: parsed.suggestions,
      },
      include: {
        repository: true,
      },
    });

    return {
      pullRequest: updatedPr,
      suggestions: parsed.suggestions,
      retrievedContext: relatedChunks.map((c) => ({
        filePath: c.filePath,
        similarity: c.similarity,
      })),
    };
  } catch (error) {
    await prisma.pullRequest.update({
      where: { id: pr.id },
      data: { status: "FAILED" },
    });
    throw error;
  }
}