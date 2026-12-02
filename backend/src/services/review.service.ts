import { GoogleGenAI } from "@google/genai";
import { prisma } from "../config/db";
import { searchSimilarCode } from "./rag.service";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export interface ReviewInput {
  pullRequestId: string;
  diff?: string;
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

  // Fallback diff when testing locally without a raw git diff payload
  const effectiveDiff =
    diff?.trim() ||
    `PR #${pr.prNumber}: ${pr.title}\n(No raw git diff provided; review based on PR intent and existing repository architecture.)`;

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
    // 2. Prompt Gemini with PR metadata, diff, and retrieved repository context
    const prompt = `You are a Principal Software Engineer conducting a thorough, constructive pull request review for the repository "${pr.repository.owner}/${pr.repository.name}".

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
Provide a clear, actionable code review in Markdown using these exact sections:
1. **Summary** — 2–3 sentences explaining what this PR changes and how it fits the existing codebase.
2. **Security & Edge Cases** — Check for auth flaws, injection risks, missing validation, or race conditions.
3. **Code Quality & Architecture** — Check consistency with existing patterns shown in the codebase context.
4. **Actionable Recommendations** — Bullet points with concrete code fixes or improvements (or state "LGTM — ready to merge" if none).`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: prompt,
    });

    const markdownReview = response.text?.trim();
    if (!markdownReview) {
      throw new Error("Empty response returned from Gemini");
    }

    // 3. Persist review report and mark PR as COMPLETED
    const updatedPr = await prisma.pullRequest.update({
      where: { id: pr.id },
      data: {
        status: "COMPLETED",
        aiSummary: markdownReview,
      },
      include: {
        repository: true,
      },
    });

    return {
      pullRequest: updatedPr,
      retrievedContext: relatedChunks.map((c) => ({
        filePath: c.filePath,
        similarity: c.similarity,
      })),
    };
  } catch (error) {
    // Mark PR as FAILED so the dashboard reflects the error state cleanly
    await prisma.pullRequest.update({
      where: { id: pr.id },
      data: { status: "FAILED" },
    });
    throw error;
  }
}
