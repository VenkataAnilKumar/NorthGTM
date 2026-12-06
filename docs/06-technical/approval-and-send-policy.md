# Approval and send policy

Status: Draft · Updated: 2026-12-06

This document explains how NorthGTM keeps a person in control of every
outreach draft. It covers the send policy, each draft check and what fails it,
the approve and reject rules the Brain enforces, and what an approval does and
does not mean today. It is written for engineers and reviewers who need to
know exactly what the code guarantees. Terms are defined in the
[glossary](../04-specs/glossary.md).

## Summary

| Rule                                                                       | Where it is enforced                                               | Status  |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------ | ------- |
| Every playbook's send policy is `human_approval`; no other value validates | `Playbook.send_policy` in `libs/gtm/src/northgtm_gtm/playbooks.py` | Built   |
| A completed run creates one review item, always pending                    | `run_playbook()` and `GtmStore.finish_run()`                       | Built   |
| A failed run creates no review item                                        | `run_playbook()`                                                   | Built   |
| Every draft is checked by five draft checks                                | `check_draft()` in `libs/gtm/src/northgtm_gtm/outreach.py`         | Built   |
| Approval is blocked while any check fails (HTTP 409)                       | `approve()` in `libs/gtm/src/northgtm_gtm/review.py`               | Built   |
| Approve and reject need a named reviewer                                   | `approve()`, `reject()`, request body validation                   | Built   |
| Reject needs a reason                                                      | `reject()`, request body validation                                | Built   |
| Decisions are final; a second decision returns HTTP 409                    | `_require_pending()` and `GtmStore.decide()`                       | Built   |
| Send policy values come from the Space                                     | Nothing reads them from a Space yet                                | Planned |
| Edit a draft before approving                                              | No edit endpoint                                                   | Planned |
| Send an approved draft                                                     | No sending code exists                                             | Planned |

## Why nothing is sent without a person

NorthGTM drafts outreach with language models. Models can state facts they
never checked, use the wrong tone, or write to someone who should hear from a
person. So the product keeps sending a human decision:

- Agents in a GTM run get read-only tools only. The Researcher gets the
  `fetch_url` tool, which makes GET requests. The Writer gets no tools. The
  CAMEL adapter documents that a tool runs the moment the model calls it, so
  nothing that sends or writes outside the system may be registered there.
- The playbook runner never sends and never approves. The most it produces is
  a pending review item.
- Approving a review item records a decision. No code path in the repository
  sends an email, a LinkedIn message or a CRM change.

## Send policy

"Send policy" covers two separate things in the code.

### Playbook send policy

Each playbook file declares `send_policy`. The model type is
`Literal["human_approval"]`, so `human_approval` is the only accepted value
and also the default. A playbook that declares anything else fails to load.
A playbook cannot opt out of review.

```yaml
send_policy: human_approval
```

### Draft check policy

`SendPolicy` holds the thresholds the draft checks use. The run request takes
it as `send_policy`; if it is left out, the defaults apply.

| Field              | Type                                                            | Default      | Used by                     |
| ------------------ | --------------------------------------------------------------- | ------------ | --------------------------- |
| `max_words`        | integer, greater than 0                                         | `90`         | `length`                    |
| `banned_phrases`   | list of strings                                                 | `[]` (empty) | `no_banned_phrases`         |
| `human_owned_from` | seniority: `individual`, `manager`, `director`, `vp`, `c_level` | `vp`         | `recipient_not_human_owned` |

Schema: [`send-policy.schema.json`](../../libs/contracts/schemas/send-policy.schema.json).

**Status: Partial.** The model's docstring says the values come from Space
context, but nothing reads them from a Space today. The desktop UI sends
`"send_policy": {}`, so every run from the UI uses the defaults and the banned
phrase list is empty. Per-Space settings are planned (PRD FR-5).

The Writer's prompt also states the word limit and the banned phrases. The
checks do not trust that: they run on the draft the model returns.

## Draft checks

`check_draft()` runs five checks on every draft and returns them in this
order, which is the order the reviewer sees. Each result has a `name`, a
`passed` flag and a `detail` string.

| Check (`name`)              | UI label                  | Passes when                                                                                               | Fails when                                                                       | Example `detail`                                                              |
| --------------------------- | ------------------------- | --------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `claims_cited`              | Claims cited              | The draft lists at least one claim id, and every listed claim is in the brief and has at least one source | `claim_ids` is empty; a claim id is not in the brief; a claim has no source      | `1 of 1 cited`; `c2 has no source`; `the draft relies on no researched claim` |
| `no_banned_phrases`         | No banned phrases         | No banned phrase appears in the subject or body                                                           | A banned phrase appears, compared case-insensitively as a substring              | `0 matches`; `found: circle back`                                             |
| `merge_fields_filled`       | Merge fields filled       | No merge field is left in the subject or body                                                             | Text matches `{{ name }}` (letters, digits, `_`, `.`, `-` inside double braces)  | `all filled`; `unfilled: {{first_name}}`                                      |
| `recipient_not_human_owned` | Recipient not human owned | The contact's seniority is below `human_owned_from`                                                       | Seniority is at or above it. With the default `vp`, VP and C-level contacts fail | `manager`; `vp is human-owned`                                                |
| `length`                    | Length                    | The body has at most `max_words` words                                                                    | The body has more. Words are split on whitespace; the subject is not counted     | `62 words (limit 90)`                                                         |

Notes:

- `claims_cited` depends on the evidence rules. A web source the Researcher
  never opened is removed from the brief before drafting, so a claim that
  relied only on it has no source and this check fails. See the
  [evidence and citation model](./evidence-and-citation-model.md).
- `check_draft()` raises an error, instead of returning results, when the
  draft is for a different account than the brief or a different contact than
  the run's contact. The run then fails at the `draft` step and creates no
  review item.
- Passing every check makes a draft eligible for approval. It does not
  approve or send anything.

## Review items

A completed run stores one review item in the same database transaction as
the run result.

| Field        | Meaning                                                                                     |
| ------------ | ------------------------------------------------------------------------------------------- |
| `id`         | `{run_id}:review`                                                                           |
| `action`     | `send_email` or `send_linkedin`, from the draft's channel. A label only; nothing acts on it |
| `subject_id` | The draft id, `{run_id}:draft`                                                              |
| `checks`     | The draft check results                                                                     |
| `status`     | `pending`, `approved` or `rejected`                                                         |
| `decided_by` | The reviewer name, once decided                                                             |
| `decided_at` | The decision time (UTC), once decided                                                       |
| `reason`     | The rejection reason; empty for approvals                                                   |

`ActionKind` also defines `crm_write`, but nothing creates a review item with
it. Schema: [`review-item.schema.json`](../../libs/contracts/schemas/review-item.schema.json).

### Review item states

```mermaid
stateDiagram-v2
    [*] --> pending: run completes (review item created)
    pending --> pending: approve with failing checks (409)
    pending --> pending: blank reviewer or reason (rejected request)
    pending --> approved: approve, named reviewer, all checks pass
    pending --> rejected: reject, named reviewer and reason
    approved --> approved: any further decision (409)
    rejected --> rejected: any further decision (409)
    approved --> [*]
    rejected --> [*]
```

A pending item stays pending until someone decides it. There is no expiry and
no way to edit the draft or re-run its checks.

## Approve and reject rules

The rules live in `approve()` and `reject()` in `libs/gtm`. The Brain applies
them inside one SQLite `BEGIN IMMEDIATE` transaction (`GtmStore.decide()`),
so two reviewers cannot both decide the same item. If a rule fails, nothing
is written.

### Approve

`POST /gtm/review-items/{item_id}/approve` with `{"reviewer": "<name>"}`.

| Condition                                                         | Result                                                                         |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Item not found                                                    | HTTP 404, `{"detail": "review item not found"}`                                |
| Item already approved or rejected                                 | HTTP 409, message `review item '<id>' is already approved` (or `rejected`)     |
| `reviewer` missing, empty, only whitespace or over 200 characters | Request validation error (see [errors](./gtm-api-reference.md#errors))         |
| Any check failed                                                  | HTTP 409, message `checks failing: <names>`, with `failed_checks`              |
| Otherwise                                                         | HTTP 200, the item with `status` `approved`, `decided_by` and `decided_at` set |

The request body strips surrounding whitespace from `reviewer` (and
`reason`) and then requires at least one character, so a name of only spaces
never reaches the review rules. `approve()` and `reject()` in `libs/gtm` still
refuse a blank name or reason (as a 409) for callers that skip the request
model. The checks are tested in this order: already decided, reviewer name,
failing checks. Every 409 body has this shape:

```json
{
  "detail": {
    "message": "checks failing: claims_cited",
    "failed_checks": [
      { "name": "claims_cited", "passed": false, "detail": "c1 has no source" }
    ]
  }
}
```

`failed_checks` lists the item's failing checks whatever the reason for the
409, so it can be non-empty on an "already decided" conflict too.

### Reject

`POST /gtm/review-items/{item_id}/reject` with
`{"reviewer": "<name>", "reason": "<why>"}`.

| Condition                                                                                                       | Result                                                                                   |
| --------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Item not found                                                                                                  | HTTP 404                                                                                 |
| Item already approved or rejected                                                                               | HTTP 409                                                                                 |
| `reviewer` or `reason` missing, empty or only whitespace; `reviewer` over 200 or `reason` over 2,000 characters | Request validation error                                                                 |
| Otherwise                                                                                                       | HTTP 200, the item with `status` `rejected`, `decided_by`, `decided_at` and `reason` set |

A draft with failing checks can be rejected. That is the only way to close
it, because it cannot be approved and cannot be edited.

### Decisions are final

Once an item is approved or rejected, every later approve or reject returns
HTTP 409. There is no undo endpoint.

## Reviewer name

The reviewer is a typed name, not an authenticated identity.

- The UI asks for it once under **Reviewing as**, keeps it on the device, and
  disables **Approve** and **Reject** until it is set.
- The API stores the `reviewer` string as `decided_by`. It does not check it
  against the caller. The `/gtm` routes require the desktop control
  capability or Brain authentication, but the decision records the typed
  name, not the authenticated principal.
- Reviewer identity from the signed-in user is **Planned**.

## What "approved" means today

| Approved means                                                | Approved does not mean                                                                    |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| A named person accepted this draft at a recorded time         | The draft was sent. Sending is not built                                                  |
| Every draft check passed when the run finished                | The checks were re-run at approval time. They are stored with the item and not recomputed |
| Each cited claim had at least one opened web source           | A person verified the facts. The reviewer is expected to read the evidence                |
| The decision is final and stored in `~/.northgtm/gtm.sqlite3` | The draft was written to a CRM or a mailbox                                               |

The UI states this on the account page and in Review: "Nothing is sent.
Approving records your decision only; sending isn't connected yet."

Sending through a connected mailbox is **Planned** (PRD FR-10). When it is
built, it must require an approved review item and must never send a draft
whose checks failed.

## Tests

| Behaviour                                                                                                                 | Test                                                                         |
| ------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Each check passes and fails as described                                                                                  | `libs/gtm/tests/test_outreach.py`                                            |
| Approve and reject rules, finality, named reviewer                                                                        | `libs/gtm/tests/test_review.py`                                              |
| Whitespace-only reviewer or reason is a request validation error                                                          | `backend/tests/app/gtm/test_controller.py`                                   |
| Only `human_approval` validates; failed runs create no item                                                               | `libs/gtm/tests/test_playbooks.py`, `libs/gtm/tests/test_playbook_runner.py` |
| Atomic, final decisions in SQLite; failing items can be rejected but not approved                                         | `backend/tests/app/gtm/test_store.py`                                        |
| End-to-end through the Brain: 409 on failing checks and second decisions, reject needs a reason, queue survives a restart | `backend/tests/e2e_scripted/test_gtm_review.py`                              |
