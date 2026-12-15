# Phase 4.5 plan: edit before approving

Status: Built, tested and reviewed 2026-12-15; accepted by the owner 2026-12-15 · Updated: 2026-12-15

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
- Requirements approved as revised in review: editing only in **Review**;
  only the original and the latest edit are kept; only supported claims can
  be picked.
- Design approved after review, with the fixes marked in it: no checks beside
  the original, fixed-size text fields, and unsaved text lost on leaving
  **Review**.
- Architecture (ADR 0006) approved.

## 2. Design

Follows the [design system](../../design-system/design.md) and
[product terminology](../../product-terminology.md). Editing happens on the
existing review card in **Review**; no new screen, primitive, token or
exception. Reused: `Card`, `Button`, `Input`, `Textarea` (`outlined`),
`Checkbox`, `ToggleGroup`, `AlertDialog`, `Alert`, `Tag`, `DsText`, `DsIcon`.
English copy below is exact and is translated into all 11 locales.

### Review card, pending

- A pending card gets **Edit** (`Button variant="secondary" size="md"`) after
  **Approve** and **Reject**. Without a name in **Reviewing as** it is disabled
  and its reason, shown as the Approve reason is today, reads "Enter your name
  in Reviewing as to edit." (E-7)
- **Edit** turns the card's output into a form in place. The checks and the
  **Evidence** section stay below it, so the brief's claims are visible while
  editing. **Approve**, **Reject** and **Edit** are replaced by **Save edit**
  (`primary`) and **Cancel** (`ghost`). Focus moves to the first field.
- **Cancel** with no changes closes the form. With changes it asks first
  (`AlertDialog`): title "Discard your changes?", body "Your changes to this
  item haven't been saved.", actions **Discard** and **Keep editing**. Focus
  returns to **Edit** after the form closes.
- The form starts from the current version: the latest edit if there is one,
  otherwise the model's original.
- **Review** refreshes its list every few seconds. An open form keeps your
  text through a refresh; a change someone else made shows up as the conflict
  below when you save. Leaving **Review**, switching Space, or the item
  dropping out of the current filter closes the form without asking, and
  unsaved text is lost. _(Added in review.)_

### The form, by kind

Every text field has a visible label. Single-line fields use `Input`;
multi-line fields use `Textarea variant="outlined"` at its default size and
scroll inside when the text is longer (the primitive has no auto-grow, and
adding one is out of scope). Enter in a single-line field doesn't save.

| Kind       | Fields                                                                                                                                                                                                                                                                                                                                          |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Draft      | **Subject** (email only), **Body**, claims                                                                                                                                                                                                                                                                                                      |
| Sequence   | A group per email headed **Day 1**, **Day 4**, **Day 8**, each with **Subject**, **Body** and claims                                                                                                                                                                                                                                            |
| Battlecard | **Overview**, **Products and pricing**, **Who they sell to**: each claim as a row with an icon button "Remove claim from {section}". **Recent changes** shown read-only. **How we position against them**: per point **Point {n}**, **Offer quote**, claims. **Objections and answers**: **Objection {n}**, **Answer**, **Offer quote**, claims |
| Launch kit | **Announcement email**: **Subject**, **Body**, claims. **One-pager**: **Title**, then **Paragraph {n}** with claims. **Slides**: a group per slide headed **Slide {n}** with **Title**, then **Bullet {n}** with claims                                                                                                                         |

- **Claims.** Each piece that cites claims has a disclosure button showing
  "Claims used: {count}" (existing wording). It expands a list of checkboxes,
  one per supported claim in the brief, labelled with the claim's full text,
  which wraps. It starts with the piece's current claims ticked. Claims marked
  **No source** aren't listed (E-5).
- **Offer.** Above the battlecard's positioning points, a read-only block
  headed **Offer this battlecard is checked against** shows the stored Offer
  in full (E-3).
- **Adding and removing.** **Add point**, **Add objection**, **Add paragraph**,
  **Add slide** and **Add bullet** are `Button variant="ghost" size="sm"`
  with a `Plus` icon, after the last item of their list. Each item has an
  icon-only `ghost` button with the `Trash2` icon named "Remove point {n}",
  "Remove objection {n}", "Remove paragraph {n}", "Remove slide {n}" or
  "Remove bullet {n}". After a removal, focus moves to the next item's first
  field, or to the list's **Add** button. Counts aren't limited in the form
  (E-16); a count over the limit fails **Length** after saving.

### Saving

- **Save edit** shows "Saving" and is disabled while it runs.
- An empty required field blocks the save. The field shows "Enter
  {label}." (existing wording) in its validation state, and focus moves to
  the first such field (E-15).
- On success the form closes, the card shows the edited version and its new
  checks, and a polite live region says "Edit saved. Checks ran again."
  Focus returns to **Edit**.
- If the item was decided, or saved by someone else, after the form opened,
  the save is refused. An `Alert tone="error"` in the card says "This item
  changed after you opened it. Reload to see the current version." with a
  **Reload** button; the form keeps your text so it can be copied (E-11).
- Any other failure shows "Couldn't save: {message}" in the same place.

### Review card, edited

- The card's header gains a `Tag` "Edited" (`tone="neutral"`,
  `variant="outline"`), and under the header a meta line "Edited by {name},
  {time}".
- Above the output, a `ToggleGroup` labelled "Version" with **Edited** and
  **Original** switches what is shown. It starts on **Edited**. **Original**
  shows the model's version read-only, without checks: only the edited version
  is checked and rechecked (E-13), so checks shown beside the original would be
  out of date. **Approve** always acts on the edited version (E-9).
- **Discard edit** (`Button variant="outline" size="md"`) appears beside
  **Edit**. It asks first: title "Discard this edit?", body "The item goes
  back to what the model wrote, and its checks run again.", actions **Discard
  edit** and **Cancel**. Afterwards the card shows the original and focus
  returns to **Edit** (E-10).
- If **Approve** is refused because the item was edited after the page loaded,
  the card shows the same "This item changed after you opened it…" alert with
  **Reload** (E-11).
- A decided card that was edited keeps the "Edited" tag, the meta line and the
  **Version** toggle, without **Edit** or **Discard edit**.

### Elsewhere

- **Account page and run page:** the output shows the current version with
  the meta line "Edited by {name}, {time}" under its heading. **Open in
  Review** stays the way to edit (E-1).
- **Battlecard `.md`:** after the approval line, "Edited by {name} on
  {date}." (E-12).
- **Copy** and **Download** use the edited version, with no change to their
  labels.

### New copy

| Key purpose               | English                                                                                                                        |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Edit button               | Edit                                                                                                                           |
| Edit needs a name         | Enter your name in Reviewing as to edit.                                                                                       |
| Save                      | Save edit                                                                                                                      |
| Saving                    | Saving                                                                                                                         |
| Saved (live region)       | Edit saved. Checks ran again.                                                                                                  |
| Save failed               | Couldn't save: {message}                                                                                                       |
| Conflict                  | This item changed after you opened it. Reload to see the current version.                                                      |
| Cancel with changes       | Discard your changes? / Your changes to this item haven't been saved.                                                          |
| Cancel actions            | Discard / Keep editing                                                                                                         |
| Edited tag, meta          | Edited / Edited by {name}, {time}                                                                                              |
| Version toggle            | Version / Edited / Original                                                                                                    |
| Discard edit              | Discard edit / Discard this edit? / The item goes back to what the model wrote, and its checks run again.                      |
| Field labels              | Subject, Body, Title, Paragraph {n}, Bullet {n}, Point {n}, Objection {n}, Answer, Offer quote                                 |
| Offer block               | Offer this battlecard is checked against                                                                                       |
| Add                       | Add point, Add objection, Add paragraph, Add slide, Add bullet                                                                 |
| Remove (accessible names) | Remove point {n}, Remove objection {n}, Remove paragraph {n}, Remove slide {n}, Remove bullet {n}, Remove claim from {section} |

Reused as is: **Cancel**, **Reload**, "Enter {label}.", "Claims used:
{count}", **Day 1/4/8**, **Slide {n}**, the battlecard section names.

### To check in the test stage

Each kind's form in light and dark themes, at 200% zoom (no sideways scroll)
and in German; keyboard only: Tab order through fields, claim disclosures,
add and remove buttons, the two confirm dialogs, focus after save, cancel,
remove and discard; an empty field; a conflict; a launch kit with 8 slides of
4 bullets; reduced motion for the claim disclosures.

## 3. Architecture

Recorded in [ADR 0006: edit before approving](../../architecture/0006-edit-before-approving.md).

- **Storage:** `PlaybookRun.edit` holds the edited output, the editor and the
  time beside the untouched original; `current_output` picks the edit when
  there is one, and every check, recheck and export uses it.
- **Rules:** `libs/gtm/edit.py` builds the edit from the original with only
  the editable fields replaced, refuses empty fields and added fact-section
  claims, and runs the kind's checks.
- **Conflicts:** `ReviewItem.revision` rises on every save and discard; save,
  discard, approve and reject carry the revision the app loaded and are
  refused on a mismatch, in one transaction.
- **Brain:** `PUT /gtm/review-items/{id}/edit` and `POST …/edit/discard`; approve and reject
  bodies gain `revision`; `ReviewItemView` gains `original`, `edited_by` and
  `edited_at`.
- **No new table or dependency.** Stored runs and items load unchanged.

**Build order:** libraries and contracts, then the Brain, then the app.

## 4. Implementation

Built 2026-12-15 on `claude/happy-hawking-in70cq`, in the order above:

- **Libraries** (03a2698): `edit.py` (`apply_edit`, `discard_edit`,
  `EditError` naming the field), `PlaybookRun.edit`, `current_output`,
  `ReviewItem.revision` and `require_revision`; regenerated contracts.
- **Brain** (232d734): `GtmStore.save_edit` in one transaction, `decide` with
  a revision, the two edit endpoints (409 for a decided or stale item, 422
  naming the field), approve and reject bodies with `revision`, edited
  exports with "Edited by {name} on {date}.".
- **App** (f8681fd): **Edit**, the form for each kind (`EditForm.tsx`),
  **Save edit**, **Cancel**, **Discard edit**, the **Edited** tag and
  "Edited by" line, **Version**, the conflict alert with **Reload**, the
  edited version on the account and run pages; 41 strings in 11 languages.
- Buttons are `size="sm"` like the existing Review buttons, not `md` as the
  design said.

## 5. Test

Run 2026-12-15 in this container.

| Criterion                                                                                                                                         | Result | Evidence                                                                                                                                                                                                                      |
| ------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Library tests: each kind rechecked; unknown or unsupported claim fails **Claims cited**; Offer quote not in the stored Offer fails; original kept | Passed | `libs/gtm/tests/test_edit.py`, 11 tests; libraries 224 passed, 1 skipped                                                                                                                                                      |
| Brain tests: save, discard, empty field, save and approve conflicts, approval of an edit, edited export, recheck of the edit                      | Passed | `tests/e2e_scripted/test_gtm_edit.py`, 4 tests                                                                                                                                                                                |
| In the app: each kind edited, a failing edit blocks **Approve**, the original shown, an edit discarded                                            | Passed | Live: a draft saved, its original viewed and the edit discarded by keyboard; a sequence, a battlecard and an 8-slide launch kit opened in the form; a 9th slide failed **Length**; a battlecard fixed by edits, then approved |
| Light and dark themes, 200% zoom, keyboard, German                                                                                                | Passed | No sideways scroll at 720 × 450; Tab order through fields, claim lists, add and remove buttons; focus after save, cancel, remove and discard; German labels                                                                   |
| `account-outreach` and Phase 4 tests pass unchanged                                                                                               | Passed | App GTM and API 504 passed; Brain GTM and scripted end-to-end 290 passed, 2 skipped                                                                                                                                           |

The sequence and launch kit edited live were test fixtures: copies of runs
`508416d9002b` and `403d18840ce4` in the local test store, stored through the
real code, because no live 3B sequence or launch kit has completed. The
battlecard was live run `403d18840ce4`'s pending item: its Offer quotes were
rewritten to quote the Offer, two points and two objections without a
supported claim were removed, and it then passed every check, was approved,
and its `.md` export showed the edited version and "Edited by Test Reviewer
on 2026-12-15.". A conflict was made by saving the same item through the API
while the form was open: the save was refused with the alert and **Reload**,
and the typed text stayed.

**Found and fixed in testing:**

- A claim with no source that the model had used stayed ticked and couldn't
  be removed, because **Claims used** listed only supported claims. It is now
  listed, marked **No source**, while the piece uses it, so it can be
  unticked but not added (22c74f9). This changes how E-5 reads: only
  supported claims can be _added_.

**Not checked:** a screen reader; reduced motion; the native save dialog for
**Download** (the export was read through the app's API instead); a token
expiring while a form is open.

## 6. Review

Code review of the libraries, Brain and app changes, 2026-12-15. Fixed in
46e6579:

1. **Edit** focused a battlecard's first remove button; it now focuses the
   first text field.
2. **Offer quote** showed a required mark, but an empty quote is allowed (it
   isn't in E-15) and fails **Claims cited** with "quotes nothing from the
   Offer". The mark is gone.

Checked and kept: the store reads, checks and writes in one `BEGIN
IMMEDIATE` transaction and writes nothing on a refusal; the edit is built
from the original, so ids, contact, channel, days and the stored Offer can't
change; a discard of an item with no edit returns 409, which the app shows as
the conflict alert.

Logged, not fixed: issue 78, a finished sequence, battlecard or launch kit
run shows "Draft ready for review".
