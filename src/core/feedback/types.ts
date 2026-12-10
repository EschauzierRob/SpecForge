export interface Evidence { kind: "excerpt" | "reference" | "unavailable"; text: string }
export interface InboxOutcome {
  kind: "incorporated" | "associated" | "merged" | "rejected" | "no-development";
  reason: string; specIds?: string[]; sliceIds?: string[]; mergedInto?: string;
  proposalId?: string; reviewedRevision?: number;
}
export interface InboxRecord {
  formatVersion: "1"; id: string; title: string; description: string;
  context?: string; category?: string; createdAt: string; updatedAt: string; revision: number;
  disposition: "captured" | "reviewed" | "deferred" | "resolved"; reason?: string;
  relatedItems: string[]; sourceObservations: string[];
  analyses: { rationale: string; observationIds: string[]; at: string }[];
  activities: { proposalId: string; inputRevision: number; at: string }[];
  outcomes: InboxOutcome[];
  history: { disposition: string; reason?: string; at: string; outcome?: InboxOutcome }[];
}
export interface ObservationInput {
  behavior: string; capability: string; sourceAlias?: string;
  eventTime?: string; runtimeVersion?: string; toolingVersion?: string; environment?: string;
  expectedBehavior?: string; category?: string; impact?: string; reproduction?: string; workaround?: string;
  interpretation?: string; suggestion?: string; evidence?: Evidence[];
}
export interface Observation extends ObservationInput {
  formatVersion: "1"; id: string; recordedAt: string; sourceAlias: string;
}
export interface FeedbackPackage { formatVersion: "1"; kind: "specforge-observations"; observations: Observation[] }
export interface FollowupInput {
  observationIds: string[]; inboxIds: string[]; specIds: string[]; sliceIds: string[];
  result: "resolved" | "partially-resolved" | "still-present" | "not-retested";
  description: string; runtimeVersion?: string; toolingVersion?: string; environment?: string; evidence?: Evidence[];
}
export interface Followup extends FollowupInput { formatVersion: "1"; id: string; recordedAt: string; evidence: Evidence[] }
