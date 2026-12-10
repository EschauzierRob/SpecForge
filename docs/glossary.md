# Glossary

## Spec

A structured source-of-truth artifact describing product intent, requirements, and acceptance criteria.

## Overlay

A separate metadata layer containing planning state and execution-oriented signals linked to specs by stable IDs.

## Canonical Model

Normalized in-memory hierarchy (Epic → Feature → Story → Task) used by SpecForge for traversal, validation, and UI projections.

## Parser

Component that discovers and extracts structured information from source spec files.

## Composer

Component that merges canonical spec data with overlay metadata into runtime view models without mutating sources.

## Validation

Rule-based analysis that identifies structural and metadata problems and emits actionable findings.

## Next Work

Ranked list of actionable story-sized items produced from overlay signals (status, rank, block state, dependencies) and inherited epic/feature hierarchy context.

## Drift Compensation

Future capability to reconcile specs and overlay when IDs, paths, or structures change over time.

## Local-First

Operational mode where repositories and metadata are read from local filesystem sources before any remote integrations.

## Improvement Inbox

A planned generic project store for potential improvements outside canonical specs. Capturing, expanding, or incorporating an item into specs does not establish implemented work or verified benefit.

## Specification Proposal

A reviewable coherent set of new and modified canonical nodes, prepared by a human or agent outside canonical storage until explicitly confirmed. Shared refinement and promotion own the transition to canonical content.

## Usage Observation

A locally retained factual experience of using SpecForge, with optional evidence and separately identified interpretation. It can describe friction, missing support, or a successful practice; it is not automatically a proposal or execution evidence.

## Usage Follow-up

A later assessment of whether a delivered change addressed its original usage problem: resolved, partially resolved, still present, or not retested. It remains separate from implementation slice closure.
