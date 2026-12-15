# Phase 4.5 plan: edit before approving

Status: Requirements written and reviewed 2026-12-15, waiting for owner approval · Updated: 2026-12-15

Phase 4.5 builds [US-14](../../04-specs/user-stories.md): a person edits an
item in **Review** before approving it. It comes before Phase 5, because an
approved email will then leave NorthGTM. It follows the
[six stages](../phase-process.md).

## 1. Requirements

Today a reviewer can only approve or reject. A draft that is right except for
one sentence has to be rejected and researched again, which takes 5 to 20
minutes with a local model and may not come back better.

### Requirements

| ID   | Requirement                                                                                                                                                                                                                                                                                                                                                                                                                    | Source          |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------- |
| E-1  | A pending item of every kind (draft, sequence, battlecard, launch kit) can be edited in **Review**. An approved or rejected item can't. The account page and run page show the current version, with **Edited by {name}**, and keep **Open in Review** as the way to edit. _(Revised in review: was "and on its account or run page".)_                                                                                        | US-14, owner    |
| E-2  | Draft: the body, and the subject for an email draft (a LinkedIn draft has none). Sequence: each email's subject and body; the 3 emails and their days stay. The contact can't change, so an edit can't make **Recipient not human-owned** pass.                                                                                                                                                                                | US-14           |
| E-3  | Battlecard: remove claims from **Overview**, **Products and pricing** and **Who they sell to** (cited facts: no text edits, no adding or moving). **Recent changes** shows the brief's signals and isn't edited. Positioning points and objections can be edited, added or removed, including each Offer quote; the editor sees the Offer the battlecard was checked against, which may differ from the Space's current Offer. | Owner, P-11     |
| E-4  | Launch kit: the email's subject and body; the one-pager's title and paragraphs; slide titles and bullets. Paragraphs, slides and bullets can be added and removed.                                                                                                                                                                                                                                                             | Owner           |
| E-5  | Every edited piece that cites claims (email, paragraph, bullet, positioning point, objection) has a claim list the editor sets, starting from the model's list. Only the brief's supported claims can be picked; a person can't add a claim, a source or a signal.                                                                                                                                                             | Owner, US-14    |
| E-6  | Saving an edit runs the same checks as the model's output for that kind, against the run's stored brief and contact, the Space's current send policy and, for a battlecard, its stored Offer. **Approve** stays blocked until they pass, as today.                                                                                                                                                                             | US-14, FR-2     |
| E-7  | Editing needs a name in **Reviewing as**; that name is recorded as the editor. Anyone can approve an edited item once its checks pass, including the editor.                                                                                                                                                                                                                                                                   | Owner           |
| E-8  | The record keeps the model's original, the latest saved edit, the editor and the time. Each save replaces the previous edit; the original is never changed.                                                                                                                                                                                                                                                                    | US-14, FR-3     |
| E-9  | An edited item shows **Edited by {name}** wherever it is shown, and the reviewer can view the original beside it. Claims in an edited piece still link to their sources; edited text carries no source link of its own.                                                                                                                                                                                                        | US-14           |
| E-10 | **Discard edit** returns a pending item to the model's original and reruns its checks.                                                                                                                                                                                                                                                                                                                                         | Review          |
| E-11 | A save is refused, with a message, if the item was decided or saved by someone else after the editor opened it. **Approve** is refused the same way if the item was edited after the reviewer loaded it, so nobody approves text they haven't seen.                                                                                                                                                                            | Review          |
| E-12 | After approval, **Copy** and **Download** use the edited version. The battlecard `.md` names the editor beside the approver and escapes edited text as it does model text; the `.pptx` uses the edited slides, and its **Sources** slide lists the sources of the claims the edited version uses.                                                                                                                              | P-17, P-18      |
| E-13 | A policy change rechecks the edited version of a pending item, not the original.                                                                                                                                                                                                                                                                                                                                               | Phase 4 recheck |
| E-14 | Stored items without edits load and show as today.                                                                                                                                                                                                                                                                                                                                                                             | Compatibility   |
| E-15 | A save is refused, naming the field, when a field the model must fill is empty: a body, an email subject, a title, a paragraph, a bullet, a point, an objection or its answer.                                                                                                                                                                                                                                                 | Libraries       |
| E-16 | Counts are checked as for the model, not blocked in the form: more than 3 points or objections, fewer than 5 or more than 8 slides, or more than 4 bullets fails **Length** and blocks **Approve**.                                                                                                                                                                                                                            | P-11, P-13      |
| E-17 | Pending counts on Home and the Review list are unchanged by an edit; an edited item stays where it is in **Review**.                                                                                                                                                                                                                                                                                                           | Review          |

### Not in Phase 4.5

- Editing the research brief: claims, quotes, sources, signals or unknowns.
- Typing a new claim or source.
- Editing an approved or rejected item.
- A history of every save; only the original and the latest edit are kept.
- Formatting (bold, links) in edited text.
- Editing on the account page or run page.
- Editing **Recent changes**, which shows the brief's signals.

### Exit criteria

- Library tests: an edit of each kind reruns its checks; an edit that cites a
  claim not in the brief, or an unsupported one, fails **Claims cited**; a
  battlecard edit with an Offer quote not in the stored Offer fails; the
  original is kept.
- Brain tests: save, discard, an empty field (E-15), the E-11 conflicts for
  save and approve, approval of an edited item,
  export of the edited version, and recheck of the edited version.
- In the app: editing each kind, a failing edit blocking **Approve**, viewing
  the original, and discarding an edit, in light and dark themes, at 200% zoom,
  by keyboard and in German.
- `account-outreach` and Phase 4 tests pass unchanged.

### Owner decisions (2026-12-15)

- Every kind in **Review** can be edited, not only emails.
- The editor picks the claims an edited piece uses.
- Anyone can approve an edited item once its checks pass, the editor included.
