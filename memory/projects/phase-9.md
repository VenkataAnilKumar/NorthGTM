# Phase 9: scheduled runs

Phase 5's automations, as their own phase. Requirements not written yet; the
README rebuild came first (owner, 2026-12-17).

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
