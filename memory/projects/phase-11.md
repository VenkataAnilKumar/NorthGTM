# Phase 11: deleting GTM data

PRD FR-15 and open issue 31
([phase-11.md](../../docs/07-implementation/phases/phase-11.md)).

- Owner answers 2026-12-21: delete one account, selected accounts, one run,
  and a Space's GTM data with the Space; Sessions linked to a deleted
  account are deleted too; **Delete old records** per Space, off by
  default; a deletion log with what, counts, who and when, no content.
- Found: **Delete Space** leaves the Space's GTM data and its mailbox
  password and HubSpot key behind (D-5).
- Requirements D-1 to D-13 written 2026-12-21. Reviewed 2026-12-21: D-1
  names the account playbooks; D-3 also on run pages (owner answer);
  D-4 No Space has no Sessions; D-5 nothing left and Retry if the Brain
  fails; D-7 one log line per account; D-9 unique text; D-10 drafts-folder
  saves and HubSpot imports block; D-11 deleted drafts in use. Spaces
  deleted before Phase 11 keep their records.
- Requirements approved by the owner 2026-12-21.
- Design written and reviewed 2026-12-21: one delete dialog (counts, Deleting
  as, blocked states, Retry); Account actions menu, Delete in the selection
  bar, trash on Activity run rows, Delete run on run pages; Delete old
  records and Deleted records sections in Space settings; No Space log under
  Usage (addition to D-7); a pass when the setting is saved (addition to
  D-6).
- Design approved by the owner 2026-12-21, with both additions.
- Architecture: [ADR 0013](../../docs/architecture/0013-deleting-gtm-data.md),
  written and reviewed 2026-12-21. Review: 19 of 23 tables have `space_id`
  (Space delete reads them from `sqlite_master`); a bulk delete stopped
  between batches by a new run answers 409 with counts so far; Space
  deletion waits for the schedule runner's firing requests in flight.
  Waiting for owner approval.
- Architecture approved by the owner 2026-12-21.
- Implementation built 2026-12-21: Brain a157ab5, app 8dda996, Gtm.test mock fix 760ee51.
- Test stage run 2026-12-21 (phase plan §5). D-2 script: delete of 10,000
  accounts 6.0 s, reads during it 30 ms median. In-app D-1 to D-7 passed in
  both themes, 200% zoom, keyboard and German. Fixed: run_id indexes (90 s
  to 6 s); Phase 10's latest-run query scanned every run (2.2 s to 98 ms,
  new index playbook_runs_domain); a list refresh that read to the end kept
  deleted rows; log cells broke words. Not in app: D-13 (tests only), the
  daily retention pass. Archived Session rows keep their title on the
  server. Test IMAP cert and CA re-issued for 30 days (expired Dec 17).
  Review stage next.
- Review 2026-12-22 (phase plan §6): 5 fixed. Delete Space refuses new runs
  in the Space (`store.closing`), stops import and load first, waits for
  digest firings and drafts-folder saves, 503 if not within 30 s; campaign
  runs start only accounts still waiting; bundle check before GTM delete
  with no Sessions.
- Accepted by the owner 2026-12-22; issue 31 closed. Docs step next.
- Docs step 2026-12-22: new guide docs/guides/deleting-gtm-data.md; API
  reference section Delete GTM data; links from guides README, researching
  accounts, outreach compliance, security and privacy, Space settings;
  troubleshooting Deletion problems; release notes; catalogue, PRD FR-15,
  glossary. ADR 0013 brought in line with the code (409 keeps earlier
  batches, transaction per batch, retention in deletion.py).
