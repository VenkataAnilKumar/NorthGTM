# Phase 13: installers

One download per system, no Docker, terminal or source code. Plan:
[phase-13.md](../../docs/07-implementation/phases/phase-13.md).

- Started by the owner 2026-12-23, after publishing 1.0.0 (source only).
- Owner answers 2026-12-23: Windows, macOS and Linux; unsigned now, ready to
  sign when certificates are added; the installed app starts fresh, apart from
  the source version's data; guide people to Ollama, don't install it or
  download models.
- Requirements I-1 to I-17 written and reviewed 2026-12-23. Found on the way:
  GTM records are in `~/.northgtm` for every way of running, so the installed
  app needs its own folder; Electron 33.4.11 no longer gets security fixes;
  macOS apps can't update themselves unsigned.
- Requirements approved by the owner 2026-12-23.
- Design written 2026-12-23, waiting for owner approval. Finding: Windows 11's
  Smart App Control, where it's on, blocks the unsigned installer.
