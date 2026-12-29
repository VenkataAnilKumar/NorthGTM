# Draft checks and approval

Status: Reference · Updated: 2026-12-23

Every draft a playbook run writes is checked by six automatic checks and then
waits in **Review** for a person. A failing check blocks **Approve**. Approving
records a decision; GTM runs never send anything. An approved email can be
saved to a mailbox's drafts folder, and a person sends it. Terms are defined in the
[glossary](../04-specs/glossary.md).

## Draft checks

`check_draft()` in `libs/gtm/src/northgtm_gtm/outreach.py` runs the checks in
this order, which is also the order Review shows them. Each result has a
`name`, a `passed` flag and a `detail` string.

| UI label                  | `name`                      | Fails when                                                                                            | Default threshold         | Example `detail`                                              |
| ------------------------- | --------------------------- | ----------------------------------------------------------------------------------------------------- | ------------------------- | ------------------------------------------------------------- |
| Claims cited              | `claims_cited`              | `claim_ids` is empty, a listed id is not in the brief, or a listed claim has no source                | None                      | `1 of 1 cited`, `c2 has no source`                            |
| No banned phrases         | `no_banned_phrases`         | A banned phrase appears in the subject or body (case-insensitive substring match)                     | Empty list                | `0 matches`, `found: circle back`                             |
| Merge fields filled       | `merge_fields_filled`       | The subject or body still contains `{{ name }}` (letters, digits, `_`, `.`, `-` inside double braces) | None                      | `all filled`, `unfilled: {{first_name}}`                      |
| Recipient not human-owned | `recipient_not_human_owned` | The contact's seniority is at or above `human_owned_from`                                             | `vp`: VP and C-level fail | `director`, `vp is human-owned`                               |
| Recipient not suppressed  | `recipient_not_suppressed`  | The contact's address, or its `@domain`, is on the Space's suppression list                           | Empty list                | `not on the list`, `@acme.example is on the suppression list` |
| Length                    | `length`                    | The body has more than `max_words` words, split on whitespace. The subject is not counted             | 90 words                  | `62 words (limit 90)`                                         |

- **Claims cited** depends on the source rules: a web source the agent never
  opened is removed before drafting, so a claim that relied only on it has no
  source. See [sources and citations](./evidence-and-citation-model.md).
- No check reads the draft text against the claims. A draft can state a fact
  that no listed claim supports; the reviewer compares the draft with
  **Evidence**.
- If the draft names a different account than the brief, or a different
  contact than the run, `check_draft()` raises instead. The run fails at the
  `draft` step and no review item is created.

## Send policy

`SendPolicy` holds the check thresholds. A run in a Space uses the Space's
policy; a run without a Space uses the request's `send_policy`, and any field
left out uses its default. The desktop app never sends `send_policy`.

| Field              | Type                                                   | Default |
| ------------------ | ------------------------------------------------------ | ------- |
| `max_words`        | integer, greater than 0                                | `90`    |
| `banned_phrases`   | list of strings                                        | `[]`    |
| `human_owned_from` | `individual`, `manager`, `director`, `vp` or `c_level` | `vp`    |
| `suppressed`       | set of addresses and `@domains`                        | empty   |

Schema: [`send-policy.schema.json`](../../libs/contracts/schemas/send-policy.schema.json).

Each Space saves its own send policy on the **GTM** tab of the Space page
(desktop app only), as **Word limit**, **Banned phrases** and **Write by hand
from**. A Space with nothing saved uses the defaults above. There the word
limit is 10 to 500, and banned phrases are up to 100, each up to 200
characters. A request that names a Space and also sends `send_policy` is
refused.

A pending draft is checked again against its Space's current policy when the
policy is saved and when the run is moved into the Space. A run in a Space is
checked against the policy as saved when the run finishes.

`suppressed` is never saved with the settings or sent in a request
(`exclude=True`): the Brain fills it from the Space's suppression list, its own
table, before each check. Adding or removing entries checks the Space's
pending drafts again.

`human_owned_from` is the lowest seniority that fails, so `c_level` lets VP
drafts pass and C-level contacts always fail **Recipient not human-owned**. Approved and
rejected items keep the checks they were decided on. Details:
[ADR 0002](../architecture/0002-space-gtm-settings.md).

The Writer's prompt also states the word limit and banned phrases, but the
checks run on the draft the model returns.

## Save to drafts

An approved email draft or sequence can be saved to the drafts folder of the
Space's mailbox over IMAP (`backend/app/gtm/drafts_folder.py`). The Brain
refuses unless the item is approved, the Space has a mailbox and an
unsubscribe line, every check passes again with the current policy and
suppression list, and the recipient isn't suppressed. Each email is plain
text, ends with the Space's `unsubscribe_line`, and carries a
`List-Unsubscribe: <mailto:{sender}?subject=unsubscribe>` header. Every
attempt is recorded with saver, approver, mailbox, recipient, folder, time and
`Message-ID`. The Brain has no SMTP or other sending code; a test fails if one
appears. Details:
[ADR 0007](../architecture/0007-save-to-drafts.md).

Separately, every playbook declares `send_policy: human_approval`. The field
is typed `Literal["human_approval"]`, so a playbook with any other value fails
to load. A playbook cannot opt out of review.

## Review items

A completed run stores one pending review item in the same SQLite transaction
as the run result. A failed run stores none.

| Field        | Meaning                                                                                |
| ------------ | -------------------------------------------------------------------------------------- |
| `id`         | `{run_id}:review`                                                                      |
| `action`     | `send_email` or `send_linkedin`, from the draft's channel. A label; nothing acts on it |
| `subject_id` | The draft id, `{run_id}:draft`                                                         |
| `checks`     | The check results from the run                                                         |
| `status`     | `pending`, `approved` or `rejected`                                                    |
| `decided_by` | The typed reviewer name                                                                |
| `decided_at` | Decision time, UTC                                                                     |
| `reason`     | The rejection reason; `null` for approvals                                             |

Schema: [`review-item.schema.json`](../../libs/contracts/schemas/review-item.schema.json).
Check results are stored with the item. A pending item's checks run again
only for the Space send-policy changes above; approved and rejected items keep
theirs. A pending item never expires. There is no way to edit a draft: reject it and research again.

## Approve

`POST /gtm/review-items/{item_id}/approve` with `{"reviewer": "<name>"}`
([reference](./gtm-api-reference.md#approve-a-review-item)). Approval sets
`status` to `approved` and stores `decided_by` and `decided_at`. Nothing else
happens.

`approve()` and `reject()` in `libs/gtm/src/northgtm_gtm/review.py` hold the
rules. `GtmStore.decide()` applies them inside one `BEGIN IMMEDIATE`
transaction, so two reviewers cannot both decide an item; if a rule fails,
nothing is written. Conditions are checked in this order:

| Condition                                        | Result                                                       |
| ------------------------------------------------ | ------------------------------------------------------------ |
| `reviewer` missing, blank or over 200 characters | 200 with `{"code": 100}` (request validation)                |
| Item not found                                   | 404 `review item not found`                                  |
| Item already approved or rejected                | 409 `review item '<id>' is already approved` (or `rejected`) |
| Any check failed                                 | 409 `checks failing: <names>`                                |
| Otherwise                                        | 200, the updated item                                        |

Every 409 has this body. `failed_checks` lists the item's failing checks
whatever caused the 409:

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

## Reject

`POST /gtm/review-items/{item_id}/reject` with
`{"reviewer": "<name>", "reason": "<why>"}`. Rejection sets `status` to
`rejected` and stores `decided_by`, `decided_at` and `reason`.

| Condition                                                                                      | Result                   |
| ---------------------------------------------------------------------------------------------- | ------------------------ |
| `reviewer` or `reason` missing or blank; `reviewer` over 200 or `reason` over 2,000 characters | 200 with `{"code": 100}` |
| Item not found                                                                                 | 404                      |
| Item already approved or rejected                                                              | 409                      |
| Otherwise                                                                                      | 200, the updated item    |

A draft with failing checks can be rejected; that is the only way to close it.
Decisions are final: there is no undo endpoint.

## Who can approve

The reviewer is a typed name, not an authenticated user.

- Review asks for it under **Reviewing as** (**Reviewer name**), keeps it on
  the device, and disables **Approve** and **Reject draft** until it is set.
- The API strips surrounding whitespace and stores the string as
  `decided_by`. It doesn't compare it with the caller. Anyone who can call
  `/gtm`, which means the desktop app, can decide under any name.
- An agent connected to the [MCP server](mcp-server-reference.md) can't
  decide: no tool approves, rejects or edits. Items from a run it started say
  "Started by an MCP agent." in **Review**.

## Sending

GTM runs never send anything. `/gtm` has no send endpoint, and the `action`
on a review item is only a label. To use an approved draft, copy it into your
mail client or LinkedIn and send it yourself. Mailbox sending is on the
[roadmap](../07-implementation/roadmap.md).

Open-ended Sessions are different: their agents can send through connectors.

- **Which tools.** An agent gets a built-in connector's tools only when the
  agent is configured with that toolkit and its credentials exist (for
  example `SLACK_BOT_TOKEN`, `GMAIL_CREDENTIALS_PATH` or a saved LinkedIn
  token); see `backend/app/agent/tools.py`. MCP servers the user installs go
  to the Session's MCP agent.
- **Every call is gated.** Connector and MCP tools are not on the safe-read
  allowlist in `backend/app/run_runtime/tool_checkpoint.py`, so each call is
  a write that the Space's **Approval mode** decides
  (`backend/app/permission_policy/engine.py`):

| Approval mode              | Preset             | A send, post, notify or invite call                                               |
| -------------------------- | ------------------ | --------------------------------------------------------------------------------- |
| **Read only**              | `read_only`        | Denied                                                                            |
| **Ask me first** (default) | `request_approval` | Asks you first                                                                    |
| **Approve for me**         | `auto_reviewer`    | Asks you first; the automatic reviewer can't approve calls tagged `external_send` |
| **Full access**            | `full_access`      | Runs without asking                                                               |

A Space with no saved profile uses **Ask me first**. **Approve for me** and
**Full access** fall back to **Ask me first** for any task attempt the run
journal doesn't record as trusted for that profile.

### Account Sessions

A Session started from an account page is linked to the account before its
first task starts. The Brain checks the link on every tool call
(`backend/app/permission_policy/account_session.py`):

- The Session runs in **Ask me first**, or **Read only** when the Space is.
  The composer shows the mode without a menu.
- A tool that can send a message to another person always asks you first,
  for that one call only. **Full access**, the automatic reviewer and saved
  **Always allow** rules don't apply to it; a deny rule still does.
- Searches and other safe reads run without asking.

| Toolkit             | Tools that ask first                                                                            |
| ------------------- | ----------------------------------------------------------------------------------------------- |
| Gmail               | `send_email`, `create_filter` (a filter can forward mail)                                       |
| Slack               | `send_slack_message`                                                                            |
| WhatsApp            | `send_message`                                                                                  |
| Lark                | `lark_send_message`                                                                             |
| Twitter             | `create_tweet`                                                                                  |
| LinkedIn            | `create_post`                                                                                   |
| Google Calendar     | `create_event`, `update_event`, `delete_event` (attendees get an email)                         |
| GitHub              | `github_create_pull_request`                                                                    |
| MCP and other tools | A name with send, reply, forward, invite, notify, publish, broadcast, tweet, retweet, DM or SMS |
| MCP and other tools | A name that posts or creates a message, comment, email, post or reply                           |
| Terminal            | A command that posts data, such as `curl -d`                                                    |

The Reddit toolkit only reads. If the Brain can't read the links, it treats
the Session as an account Session.

## Tests

`libs/gtm/tests/test_outreach.py` (checks), `libs/gtm/tests/test_review.py`
(decision rules), `libs/gtm/tests/test_playbooks.py` and
`libs/gtm/tests/test_playbook_runner.py` (`human_approval` only, no item for
failed runs), `backend/tests/app/gtm/test_store.py` (atomic decisions),
`backend/tests/app/gtm/test_controller.py` (blank reviewer or reason) and
`backend/tests/e2e_scripted/test_gtm_review.py` (409s and restart through a
real Brain).
