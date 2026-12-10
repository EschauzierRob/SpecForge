# SpecForge Local CLI

This directory contains the vendored SpecForge CLI runtime for this repository.

Use the launchers in `specforge/bin/`:

- `specforge/bin/specforge parse .`
- `specforge/bin/specforge compose .`
- `specforge/bin/specforge validate .`

The runtime is bootstrapped by SpecForge and should not be edited by hand.

The manifest records hashes for managed artifacts. SpecForge upgrades recognized generated versions automatically, repairs missing trusted files, and preserves customized files with a skipped-upgrade report.

Run `specforge/bin/specforge capabilities` to inspect installed version and operations. CLI 0.3.0 adds local `inbox` and `feedback` operations (JSON input via `--input <file>`). Run `feedback adopt .` for optional guidance; existing instructions are preserved. Upgrade old consumers explicitly with the current source CLI: `feedback adopt <consumerPath>`. Customized, unknown and future artifacts require review. Proposal review/promotion uses the source CLI or exported shared service; it is not included in this standalone consumer runtime.
