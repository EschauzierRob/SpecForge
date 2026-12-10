export { composeRepository } from "./core/ingest/compose.ts";
export { captureInbox, listInbox, inspectInbox, updateInbox, dispositionInbox, enrichInbox, captureObservation, listObservations, inspectObservation, exportObservations, importObservations, inspectLinks, removeRecord, recordFollowup, adoptFeedback } from "./core/feedback/service.ts";
export { createProposalService, prepareProposal, inspectProposal, promoteProposal, recoverProposal, rejectProposal } from "./core/feedback/proposals.ts";
export { feedbackCapabilities } from "./core/feedback/cli.ts";
export { FeedbackError, digest as feedbackDigest } from "./core/feedback/store.ts";
export type { FeedbackPolicy } from "./core/feedback/store.ts";
export type { InboxRecord, InboxOutcome, Observation, ObservationInput, FeedbackPackage, Followup, FollowupInput, Evidence } from "./core/feedback/types.ts";
export type { ProposalInput, ProposalArtifact, ProposalServiceOptions } from "./core/feedback/proposals.ts";
export { createAuthoringService, loadAuthoringDocument, prepareAuthoring, applyAuthoring, AuthoringError } from "./core/authoring/service.ts";
export { authoringSections } from "./core/authoring/types.ts";
export type { AuthoringOptions, AuthoringServiceOptions } from "./core/authoring/service.ts";
export type { AuthoringDocument, AuthoringFields, AuthoringField, AuthoringOperation, AuthoringIssue, AuthoringReview, AuthoringTarget, AuthoringOutcome, AuthoringWorkspace, PrepareAuthoringResult } from "./core/authoring/types.ts";
export { bootstrapWorkspace } from "./core/ingest/bootstrap.ts";
export { discoverOverlayFiles, discoverRepository } from "./core/ingest/discovery.ts";
export { ingestRepository } from "./core/ingest/ingest.ts";
export { parseRepository } from "./core/ingest/parse.ts";
export { parseSpecFile, mapSectionsToCanonical } from "./core/parser/map.ts";
export { tokenizeSections } from "./core/parser/sections.ts";
export { buildOverlayIndex, composeNodes } from "./core/overlay/compose.ts";
export { loadOverlayFile } from "./core/overlay/loader.ts";
export { rankRecommendedNextWork } from "./core/recommendation/engine.ts";
export { createSpecForgeApiServer, startSpecForgeApiServer } from "./server.ts";
export { validateIngestResult, validateRepository } from "./core/validation/engine.ts";
export type {
  ApiServerHandle,
  ApiServerOptions,
  BlockerStatus,
  CanonicalNode,
  ComposeRepositoryResult,
  ComposedNode,
  CompositionDiagnostic,
  EvidenceAssessment,
  ExecutionSlice,
  ExecutionWorkItem,
  ExecutionWorkType,
  ExternalEvidenceProvenance,
  IngestResult,
  InferenceCandidate,
  InferenceCandidateState,
  InferenceEvidence,
  InferenceRelationship,
  InferenceRelationshipState,
  InferenceResult,
  InferenceStrategyId,
  InferenceVirtualNode,
  InferenceVirtualType,
  OverlayEntry,
  OverlayFacet,
  OverlayFile,
  ObservedEvidence,
  ParseRepositoryResult,
  ParseSpecFileResult,
  ParsedSpecFile,
  PlanningStatus,
  ParserDiagnostic,
  RepositoryDiscovery,
  RequiredEvidence,
  RecommendationEvaluation,
  RecommendationItem,
  RecommendationRationale,
  RecommendationReasonCode,
  RecommendationResult,
  RepositoryAdapterOptions,
  SectionMap,
  SliceBlocker,
  SliceCriterion,
  SliceDecision,
  SliceResolution,
  SliceScope,
  SpecDiscoveryAdapterProfile,
  SpecNodeType,
  ValidationFinding,
  ValidationResult,
  ValidationSummary,
  WorkspaceBootstrapAction,
  WorkspaceBootstrapSummary,
} from "./core/model/types.ts";
