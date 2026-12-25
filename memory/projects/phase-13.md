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
- Design approved by the owner 2026-12-23. Finding: Windows 11's
  Smart App Control, where it's on, blocks the unsigned installer.
- Architecture: ADR 0015 approved by the owner 2026-12-23.
  PostgreSQL 18.7 built from source, one server process with in-memory Redis
  and its own scheduler, two Pythons run in place, data in
  `~/.northgtm-desktop`, one workflow. Prototyped on Linux only.
- Implementation 2026-12-24: the `.deb` built, installed, used, updated and
  removed on Ubuntu 24.04. `installers.yml` built all four installers and
  passed on Windows, both Macs, Ubuntu 22.04 and 24.04 (run 51642351083). It
  can be started by hand once it's on `main`.
- Test 2026-12-24: passed on Ubuntu 24.04 by hand and on GitHub's five
  machines; two small fixes (page language, search button at 200%). qwen2.5
  3B failed `cal.com` three times on the brief's format, then finished
  `sentry.io`; 7B is too slow in this container.
- Review 2026-12-25: 11 findings, all fixed. The largest: an agent's command
  could reach `server/secrets.json` through `cd`; a part that died during
  start-up could leave the app stuck; **Settings** > **Cookies** opened no
  window in the installed app.
- Accepted by the owner 2026-12-25; docs step done the same day. Open for a
  person (owner checks 11 and 12): a real
  Windows computer and Mac.
- Free signing (SignPath Foundation) can be applied for after the first
  unsigned release; Windows would show their name as publisher.
