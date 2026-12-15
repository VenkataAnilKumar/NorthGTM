# Phase 4.5 plan: edit before approving

Status: Requirements written 2026-12-15, waiting for owner approval · Updated: 2026-12-15

Phase 4.5 builds [US-14](../../04-specs/user-stories.md): a person edits an
item in **Review** before approving it. It comes before Phase 5, because an
approved email will then leave NorthGTM. It follows the
[six stages](../phase-process.md).

## 1. Requirements

Today a reviewer can only approve or reject. A draft that is right except for
one sentence has to be rejected and researched again, which takes 5 to 20
minutes with a local model and may not come back better.

### Requirements

| ID   | Requirement                                                                                                                                                                                                                                                                                                           | Source          |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| E-1  | A pending item of every kind (draft, sequence, battlecard, launch kit) can be edited in **Review** and on its account or run page. An approved or rejected item can't.                                                                                                                                                | US-14, owner    |
| E-2  | Draft and each sequence email: subject and body.                                                                                                                                                                                                                                                                      | US-14           |
| E-3  | Battlecard: remove claims or signals from **Overview**, **Products and pricing**, **Who they sell to** and **Recent changes** (they are cited facts, so their text isn't edited); edit, add or remove positioning points and objections, at most 3 of each as the model has (P-11), including each one's Offer quote. | Owner, P-11     |
| E-4  | Launch kit: the email's subject and body; the one-pager's title and paragraphs; slide titles and bullets. Paragraphs, slides and bullets can be added or removed within the model's limits: 5 to 8 slides, at most 4 bullets each (P-13).                                                                             | Owner, P-13     |
| E-5  | Every edited piece that cites claims (email, paragraph, bullet, positioning point, objection) has a claim list the editor sets, starting from the model's list. Only the brief's supported claims can be picked; a person can't add a claim, a source or a signal.                                                    | Owner, US-14    |
| E-6  | Saving an edit runs the same checks as the model's output for that kind, against the run's stored brief and contact, the Space's current send policy and, for a battlecard, its stored Offer. **Approve** stays blocked until they pass, as today.                                                                    | US-14, FR-4     |
| E-7  | Editing needs a name in **Reviewing as**; that name is recorded as the editor. Anyone can approve an edited item once its checks pass, including the editor.                                                                                                                                                          | Owner           |
| E-8  | The record keeps the model's original, the latest saved edit, the editor and the time. Each save replaces the previous edit; the original is never changed.                                                                                                                                                           | US-14, FR-5     |
| E-9  | An edited item says **Edited by {name}** wherever it is shown, and the reviewer can see the original. Wording a person wrote is never shown as cited evidence: claims stay linked to their sources, and edited text isn't.                                                                                            | US-14           |
| E-10 | **Discard edit** returns a pending item to the model's original and reruns its checks.                                                                                                                                                                                                                                | Review          |
| E-11 | A save is refused, with a message, if the item was decided, or edited by someone else, after the editor opened it.                                                                                                                                                                                                    | Review          |
| E-12 | After approval, **Copy** and **Download** use the edited version. The battlecard `.md` names the editor beside the approver; the `.pptx` uses the edited slides.                                                                                                                                                      | P-17, P-18      |
| E-13 | A policy change rechecks the edited version of a pending item, not the original.                                                                                                                                                                                                                                      | Phase 4 recheck |
| E-14 | Stored items without edits load and show as today.                                                                                                                                                                                                                                                                    | Compatibility   |

### Not in Phase 4.5

- Editing the research brief: claims, quotes, sources, signals or unknowns.
- Typing a new claim or source.
- Editing an approved or rejected item.
- A history of every save; only the original and the latest edit are kept.
- Formatting (bold, links) in edited text.

### Exit criteria

- Library tests: an edit of each kind reruns its checks; an edit that cites a
  claim not in the brief, or an unsupported one, fails **Claims cited**; a
  battlecard edit with an Offer quote not in the stored Offer fails; the
  original is kept.
- Brain tests: save, discard, the E-11 conflicts, approval of an edited item,
  export of the edited version, and recheck of the edited version.
- In the app: editing each kind, a failing edit blocking **Approve**, viewing
  the original, and discarding an edit, in light and dark themes, at 200% zoom,
  by keyboard and in German.
- `account-outreach` and Phase 4 tests pass unchanged.

### Owner decisions (2026-12-15)

- Every kind in **Review** can be edited, not only emails.
- The editor picks the claims an edited piece uses.
- Anyone can approve an edited item once its checks pass, the editor included.
