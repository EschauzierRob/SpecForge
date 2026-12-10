import type {
  ApiContext,
  ComposeRepositoryResult,
  ParseRepositoryResult,
  RecommendationResult,
  ValidationResult,
} from "./contracts";
import type { AuthoringDocument, AuthoringOperation, AuthoringOutcome, PrepareAuthoringResult } from "../../../src/core/authoring/types";

interface ApiErrorPayload {
  error?: {
    code?: string;
    message?: string;
  };
}

async function requestJson<T>(input: string, init?: RequestInit): Promise<T> {
  const response = await fetch(input, init);

  if (!response.ok) {
    let message = `Request failed with status ${response.status}.`;

    try {
      const payload = await response.json() as ApiErrorPayload;
      if (payload.error?.message) {
        message = payload.error.message;
      }
      if (response.status === 404 && payload.error?.code === "not-found" && payload.error.message?.startsWith("No API route matches /api/authoring/")) {
        message = "The running API does not include canonical authoring. Restart the API with npm run ui:server, then reopen authoring.";
      }
    } catch {
      // Ignore secondary parsing failures and keep the fallback message.
    }

    throw new Error(message);
  }

  return response.json() as Promise<T>;
}

export function fetchContext(): Promise<ApiContext> {
  return requestJson<ApiContext>("/api/context");
}

function postRepoPath<T>(endpoint: string, repoPath: string): Promise<T> {
  return requestJson<T>(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ repoPath }),
  });
}

export function fetchParse(repoPath: string): Promise<ParseRepositoryResult> {
  return postRepoPath<ParseRepositoryResult>("/api/parse", repoPath);
}

export function fetchCompose(repoPath: string): Promise<ComposeRepositoryResult> {
  return postRepoPath<ComposeRepositoryResult>("/api/compose", repoPath);
}

export function fetchValidate(repoPath: string): Promise<ValidationResult> {
  return postRepoPath<ValidationResult>("/api/validate", repoPath);
}

export function fetchRecommend(repoPath: string): Promise<RecommendationResult> {
  return postRepoPath<RecommendationResult>("/api/recommend", repoPath);
}

function postAuthoring<T>(endpoint: string, payload: unknown): Promise<T> {
  return requestJson<T>(`/api/authoring/${endpoint}`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
  });
}
export const fetchAuthoringDocument = (repoPath: string, id: string): Promise<AuthoringDocument> => postAuthoring("document", { repoPath, id });
export const previewAuthoring = (repoPath: string, operations: AuthoringOperation[]): Promise<PrepareAuthoringResult> => postAuthoring("preview", { repoPath, operations });
export const applyAuthoringReview = (repoPath: string, reviewId: string): Promise<AuthoringOutcome> => postAuthoring("apply", { repoPath, reviewId, confirmed: true });
