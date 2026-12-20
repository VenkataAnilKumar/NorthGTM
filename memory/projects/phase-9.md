# Phase 9: scheduled runs

Phase 5's automations, as their own phase. Requirements reviewed twice and
approved by the owner 2026-12-18; design approved 2026-12-18; architecture (ADR 0011) approved; built 2026-12-18 (server 6965268, Brain a0a7341, app e36630e); tested 2026-12-18 with fixes cc88813 and cf06860 (the server missed every scheduled run on Postgres); reviewed 2026-12-20, six findings fixed (phase plan §6); accepted by the owner 2026-12-20. Open for the owner: S-13 automations list without a Session, S-4 time zone, a firing on a real machine, a scheduled digest with a real HubSpot account
([phase-9.md](../../docs/07-implementation/phases/phase-9.md)). Owner answers 2026-12-17: missed times don't count
toward auto-off; a firing that finds its run busy is skipped, not failed.

- Owner answers 2026-12-17: schedulable runs are a HubSpot pipeline digest
  (load deals from HubSpot, then digest) and a campaign run; a CSV digest
  can't be scheduled. A time missed while NorthGTM was closed is recorded as
  missed, not caught up. Schedules only; webhooks and other signals later. A
  scheduled campaign run covers only accounts without a draft from the
  campaign unless All accounts is chosen; 3 failures in a row turn a
  schedule off and say why.
- Found before requirements: the platform's schedule triggers (server
  Celery beat, Redis, WebSocket to the open app) already have cron, time
  zone, once or recurring, end date, missed executions and auto-disable.
  The app runs each execution with its current model, so no new place holds
  a model key.
- Owner answer 2026-12-18 (architecture review): a "new accounts only"
  campaign firing with no new accounts is skipped, not failed.

## Docs (2026-12-20)

User guide `docs/guides/scheduled-runs.md`; API reference section "Schedule
firings"; troubleshooting "Schedule problems"; release notes; guides and docs
indexes; security (model key held in memory by a scheduled digest); glossaries;
feature map area 20; cross-links from the campaigns and pipeline digest guides.
The guide says times are in the computer's time zone (S-4 open).
