import { GoogleGenAI, Type } from "@google/genai";
import { z } from "zod";
import { prisma } from "../config/db";
import { searchSimilarCode } from "./rag.service";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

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

async function fetchGitHubPrDiff(
  owner: string,
  repo: string,
  prNumber: number,
): Promise<string | null> {
  try {
    const res = await fetch(
      `https://github.com/${owner}/${repo}/pull/${prNumber}.diff`,
      { headers: { Accept: "text/plain" } },
    );
    if (!res.ok) return null;
    const text = await res.text();
    return text.trim() || null;
  } catch {
    return null;
  }
}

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

  // Fetch live diff from GitHub if not explicitly supplied
  const fetchedDiff =
    diff?.trim() ||
    (await fetchGitHubPrDiff(
      pr.repository.owner,
      pr.repository.name,
      pr.prNumber,
    ));

  const effectiveDiff =
    fetchedDiff ||
    `PR #${pr.prNumber}: ${pr.title}\n(No raw git diff available; review based on PR intent and existing repository architecture.)`;

  try {
    // 1. Retrieve relevant codebase chunks from pgvector for RAG grounding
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

    // 2. Prompt Gemini for structured line-by-line diff suggestions
    const prompt = `You are a Principal Software Engineer conducting a pull request review for "${pr.repository.owner}/${pr.repository.name}".

## Pull Request Metadata
- **PR #${pr.prNumber}:** ${pr.title}
- **URL:** ${prUrl}

## Existing Codebase Context (Retrieved via Vector Search)
${contextBlock}

## Pull Request Diff / Changes
\`\`\`diff
${effectiveDiff}
\`\`\`

## Instructions
1. Write a concise Markdown \`summary\` (2-4 sentences covering overall impact, security posture, and architectural fit).
2. Return a list of concrete, line-level \`suggestions\` for any bugs, security flaws, edge cases, or optimizations found in the diff:
   - \`filePath\`: exact relative path from the diff (e.g., "backend/src/server.ts").
   - \`lineNumber\`: starting line number in the new version of the file (use 0 if unknown).
   - \`severity\`: "HIGH" (security/crash/data loss), "MEDIUM" (bug/performance/validation), or "LOW" (readability/cleanup).
   - \`title\`: short 4-8 word issue headline.
   - \`reason\`: clear explanation of why this change is needed.
   - \`originalCode\`: exact snippet from the PR diff being replaced (without leading '+' diff markers).
   - \`suggestedCode\`: clean, drop-in replacement code matching the repository's style.
   - \`ragSource\`: file path from the Retrieved Context above if that context informed the suggestion, otherwise null.
3. If the code is clean and has no issues, return an empty \`suggestions\` array.`;

    const response = await ai.models.generateContent({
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

    // 3. Persist structured suggestions + summary and mark PR as COMPLETED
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