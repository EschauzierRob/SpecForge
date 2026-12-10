import type { SpecNodeType, ComposeRepositoryResult, ValidationResult, RecommendationResult } from "../model/types.ts";

export const authoringSections = {
  summary: "Summary", problemContext: "Problem / Context", goals: "Goals", nonGoals: "Non-goals",
  requirements: "Requirements", acceptanceCriteria: "Acceptance Criteria", dependencies: "Dependencies",
  openQuestions: "Open Questions", notes: "Notes",
} as const;
export type AuthoringField = keyof typeof authoringSections | "title";
export type AuthoringFields = Partial<Record<AuthoringField, string>>;
export type AuthoringOperation =
  | { mode: "create"; type: SpecNodeType; id?: string; parentId?: string; fields: AuthoringFields }
  | { mode: "update"; id: string; revision: string; fields: AuthoringFields };
export interface AuthoringIssue { code: string; message: string; specId?: string; field?: string }
export interface AuthoringDocument {
  id: string; type: SpecNodeType; parentId?: string; path: string; fields: AuthoringFields; revision: string;
}
export interface AuthoringTarget extends AuthoringDocument {
  mode: "create" | "update"; before: string | null; after: string;
}
export interface AuthoringReview {
  reviewId: string; revision: string; expiresAt: string; attribution: string[]; targets: AuthoringTarget[];
}
export type PrepareAuthoringResult = { ok: true; review: AuthoringReview } | { ok: false; issues: AuthoringIssue[] };
export interface AuthoringWorkspace {
  composeResult: ComposeRepositoryResult; validationResult: ValidationResult; recommendationResult: RecommendationResult;
}
export interface AuthoringOutcome {
  status: "not-applied" | "incomplete" | "saved" | "saved-not-refreshed";
  canonicalComplete: boolean; applied: string[]; unapplied: string[]; issues: AuthoringIssue[];
  workspace?: AuthoringWorkspace;
}
