# Phase 6 plan: import accounts from HubSpot

Status: Requirements, design and architecture approved 2026-12-15; implementation in progress · Updated: 2026-12-15

Phase 6 builds the first CRM connector from
[decision 8](../open-decisions.md#8-first-crm-integration-target): a read-only
import of HubSpot companies and their contacts into a Space. Data providers
([decision 7](../open-decisions.md#7-data-providers-and-enrichment)) are a
later phase. It follows the [six stages](../phase-process.md).

## 1. Requirements

Today accounts enter a Space by research or by a CSV file with a domain
column, and a run's contact is typed by hand. Phase 6 lets a person bring in
the companies and contacts already in their HubSpot account.

### Requirements

| ID   | Requirement                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Source                   |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| H-1  | A Space can have one HubSpot connection, set in Space settings in the desktop app only. It uses a HubSpot **service key** the person creates in their HubSpot account (super admins, or users with the Developer tools permission) with two read scopes: `crm.objects.companies.read` and `crm.objects.contacts.read`. A token from an existing legacy private app with the same scopes also works, since both are sent the same way. The settings say where to create the key and which scopes to grant. _(Revised in review: HubSpot stopped new legacy private apps on 26 October 2026; service keys replace them.)_ | Owner, HubSpot           |
| H-2  | The token is stored like the mailbox password: in the app's encrypted secret store, never in the GTM database, a log, an error message or an export, and never shown again after saving. If the operating system offers no encryption, saving is refused with the reason.                                                                                                                                                                                                                                                                                                                                               | Owner, Phase 5 M-2       |
| H-3  | Saving a connection tests it with one read of companies and one of contacts. A refused key (`401`) says it is wrong, expired or rotated; a missing scope (`403`) names the scope. The connection isn't saved on a failure. **Remove connection** deletes it and the stored key; imported accounts and contacts stay. _(Revised in review: both scopes are tested, and what removing keeps.)_                                                                                                                                                                                                                            | Owner                    |
| H-4  | **Import from HubSpot** needs an active Space and reads every company the key can see, in pages. A company's `domain` property is cleaned with the Phase 3 domain rule (a `www.` or a full web address becomes its domain). A company with a valid domain becomes an account in the Space unless the Space already has that domain; if two companies share a domain, one account is made and both companies' contacts go to it. A company with no domain or an invalid one is skipped and listed with its HubSpot name and the reason. _(Revised in review: Space required, domain cleaning and shared domains.)_       | Decision 8               |
| H-5  | For every company that matched an account in the Space (added now or already there), the contacts HubSpot associates with it are read: first and last name, job title and email. A contact without a name is skipped. An email that isn't a valid address (Phase 5 M-7 rule) is kept as no email. Associations are read in batches (up to 1,000 companies a request) and contacts in batches (up to 100 a request), so 10,000 companies need about 650 requests, not one per company. _(Revised in review: batches, so a full import fits in a few minutes.)_                                                           | Owner, HubSpot           |
| H-6  | An import reads at most 10,000 companies and 50,000 contacts; past either limit it stops, keeps what it read and says which limit it hit. A company's first 100 contacts are kept; the result says how many companies had more.                                                                                                                                                                                                                                                                                                                                                                                         | H-4                      |
| H-7  | An import is read-only: NorthGTM sends only read requests to HubSpot and writes nothing back. A test fails if the connector has code for any other request.                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Decision 8               |
| H-8  | Imported accounts work like CSV-imported ones: they show **Not researched**, can be researched or removed, and importing starts no research. Each shows **From HubSpot** and the import time. **Undo import** is offered on the result screen, as for a CSV import, and removes only accounts that import added and that haven't been researched. Removing an account deletes its stored contacts. _(Revised in review: undo, and contacts go with their account.)_                                                                                                                                                     | Phase 3                  |
| H-9  | Importing again adds companies not in the Space yet and replaces the stored HubSpot contacts of every matched account with what HubSpot has now; a contact deleted in HubSpot disappears from NorthGTM on the next import. Accounts are never deleted by an import. The result says how many accounts were added, how many were already there, how many contacts were stored and how many companies were skipped. _(Revised in review: re-imports replace contacts, for any matched account.)_                                                                                                                          | H-4                      |
| H-10 | The account page lists an account's stored contacts (name, title, email) under **Contacts**, marked **From HubSpot**. **Research account** on that account offers them in a **Contact** picker; picking one fills name, title and email, and seniority stays a choice the person makes, since HubSpot has no matching field. The person can still type a contact. _(Revised in review: contacts shown on the account page.)_                                                                                                                                                                                            | Owner                    |
| H-11 | Requests stay within HubSpot's burst limit (100 requests per 10 seconds on Free and Starter accounts; NorthGTM keeps to that on every tier). A `429` answer is waited out as its `Retry-After` header says, up to 60 seconds, and retried; after 3 refusals in a row the import stops and keeps what it read. Each request has a 20-second limit.                                                                                                                                                                                                                                                                       | HubSpot usage guidelines |
| H-12 | Only one import runs at a time per Space; it runs in the Brain, so closing the dialog doesn't stop it. **Import from HubSpot** shows progress (companies read so far) and can be cancelled. A cancelled import keeps what it stored. An import still running when the Brain stops is recorded as interrupted when it starts again. _(Revised in review: where it runs, and a Brain restart.)_                                                                                                                                                                                                                           | H-6                      |
| H-13 | An import is recorded: who started it, when, the counts and how it ended (finished, stopped at a limit, cancelled or failed with the reason). The last import shows under the connection.                                                                                                                                                                                                                                                                                                                                                                                                                               | FR-3                     |
| H-14 | Contact details from HubSpot are used only to fill a run's contact and the draft's recipient. They are never given to research or search, and aren't sent to any other service.                                                                                                                                                                                                                                                                                                                                                                                                                                         | Phase 3 R-5              |
| H-15 | HubSpot is reached at `api.hubapi.com` over HTTPS with certificates verified. It uses the research proxy setting when one is set, because it is a public internet service.                                                                                                                                                                                                                                                                                                                                                                                                                                              | Phase 2 proxy            |
| H-16 | Contacts are personal data. The outreach compliance guide says where they come from, that they stay on this computer, and how to delete them. An account's stored contacts can be deleted from its page whether or not it was researched (researched accounts can't be removed, so removal alone couldn't delete theirs); removing an account deletes its contacts too. _(Added in review; revised after the design review: deleting contacts of a researched account.)_                                                                                                                                                | GDPR guide               |

### Not in Phase 6

- Writing anything to HubSpot (notes, tasks, deal stages, emails).
- OAuth sign-in, and HubSpot users who can't create a service key.
- Deals, lists, owners and custom objects; filtering which companies to
  import.
- Automatic or scheduled imports.
- Other CRMs.
- Data and enrichment providers (decision 7).
- The web build.

### Exit criteria

- Library and Brain tests against a local fake of HubSpot's API: a token
  test that fails for a bad token and a missing scope; companies and contacts
  imported across several pages; skipped companies listed; limits, `429`
  retries, cancel and a re-import; the token absent from the database, logs
  and errors.
- A test that the connector sends only read requests.
- In the app: connection setup, an import with its result, **From HubSpot**
  accounts, and the **Contact** picker, in light and dark themes, at 200%
  zoom, by keyboard and in German.
- Earlier phases' tests pass unchanged.
- **Open until the owner runs it:** an import from a real HubSpot account.

### Owner decisions (2026-12-15)

- A private app token, not OAuth. Changed in review to a service key, because HubSpot no longer creates private apps; the same kind of key, sent the same way.
- Companies and their contacts; read-only.
- Data providers in a later phase.
- Tested against a local fake of HubSpot; the live check is the owner's.

### Review of the requirements (2026-12-15)

1. **Private apps are closed to new users.** HubSpot stopped creating legacy
   private apps on 26 October 2026; service keys replace them for direct API
   access. H-1 now asks for a service key and still accepts an existing
   private app token.
2. **One request per company would take too long.** 10,000 companies at 10
   requests a second is about 17 minutes. H-5 now uses HubSpot's batch reads.
3. **Contacts of accounts already in the Space:** H-5 and H-9 disagreed.
   Every matched account now gets its contacts, and a re-import replaces them.
4. **Shared domains, `www.` and full addresses** in HubSpot's `domain`
   field (H-4).
5. **Undo, removal and personal data:** H-8 adds **Undo import**; removing an
   account deletes its contacts; H-16 covers the compliance guide.
6. **Where contacts show** (H-10), **both scopes tested** (H-3), **a Brain
   restart mid-import** (H-12), and **a cap on contacts per company** (H-6).

## 2. Design

Follows the [design system](../../design-system/design.md) and
[product terminology](../../product-terminology.md). No new primitive, token
or exception: it reuses the Phase 5 mailbox section's layout and the Phase 3
**Import accounts** dialog. Strings marked "(CSV)" reuse the Phase 3 import
strings; every other string is new, in all 11 languages, with plural forms
wherever a count appears. The HubSpot parts appear only in the desktop app; the web build
hides them, as it hides the mailbox.

### Space settings: HubSpot

A **HubSpot** section after **Mailbox**, on the Space's settings tab only
(not in onboarding), read-only in an archived Space.

- **Not connected:** heading **HubSpot**, the text "Import companies and
  their contacts from HubSpot. NorthGTM only reads; it never changes your
  HubSpot data." and **Connect HubSpot**.
- **Form:** one field, **Service key** (`type="password"`,
  `autoComplete="off"`, required), with the hint "Create a service key in
  HubSpot under Development > Keys > Service keys, with the scopes
  crm.objects.companies.read and crm.objects.contacts.read. A token from an
  existing private app with the same scopes also works." Buttons **Test and
  save** (busy label **Testing**) and **Cancel**.
- **Errors**, in an `Alert` above the buttons, with focus moving to it:
  - `401`: "HubSpot refused this key. It may be wrong, expired or rotated."
  - `403`: "This key is missing the scope {{scope}}."
  - no answer: "No answer from HubSpot within 20 seconds."
  - other: "Couldn't reach HubSpot: {{message}}"
  - no encryption: the Phase 5 wording, "This computer can't encrypt the
    HubSpot key, so it can't be saved.", and no form.
- **Connected:** "Connected." and, once an import ran, "Last import
  {{time}}: {{added}} added, {{contacts}} contacts." or the ending
  ("Stopped at the 10,000-company limit.", "Cancelled.", "Interrupted.",
  "Failed: {{reason}}"). Buttons **Change key** and **Remove connection**.
  After saving, "HubSpot connected." is announced and focus moves to the
  **HubSpot** heading. **Change key** opens the form empty; **Cancel**
  returns to the connected state with focus on **Change key**, and the
  stored key is kept until a new one passes the test.
- **Stored key unreadable:** "The stored key can't be read. Enter it again."
  with **Change key**.
- **Remove connection:** confirm "Remove the HubSpot connection?" / "The
  stored key is deleted. Imported accounts and contacts stay." / **Remove**.

### Accounts

- **Import from HubSpot** sits after **Import CSV** in the header and the
  empty state. Same rules as **Import CSV** with no Space: the dialog says
  "Choose a Space to import accounts." (CSV) and offers **Close**. In the web
  build it isn't shown.
- With no connection, the dialog says "Connect HubSpot in Space settings
  first." and offers **Close**.
- A row imported from HubSpot shows **Not researched** and "From HubSpot,
  {{time}}" where a CSV row shows "Imported {{time}}".

### Import from HubSpot dialog

- **Start:** title **Import from HubSpot**, the text "Reads every company and
  its contacts from HubSpot, up to 10,000 companies and 50,000 contacts.
  Importing doesn't start research." and **Import**.
- **Starting:** **Import** shows **Importing…** (CSV) and is disabled until
  the Brain answers. If an import is already running in this Space, the
  dialog opens on its progress instead.
- **Running:** "Read {{count}} companies…" in a polite live region, updated at
  most every 2 seconds, and **Cancel import**. **Cancel import** shows
  **Cancelling…** until the import stops at its next request. The dialog can
  be closed; the import keeps running, and reopening shows its progress or
  result. When it ends with the dialog closed, the Accounts list refreshes
  and "HubSpot import finished." is announced.
- **Key rejected mid-import** (`401`/`403`): the result ends with "HubSpot
  refused the key during the import. Connect HubSpot again in Space
  settings." and keeps what was stored.
- **Result**, focus on the result heading:
  - "Added {{count}} accounts." / "{{count}} were already in this Space."
    (the CSV strings), "Stored {{count}} contacts.", "Skipped {{count}}
    companies."
  - The ending when it wasn't finished: "Stopped at the 10,000-company
    limit.", "Stopped at the 50,000-contact limit.", "HubSpot kept refusing
    requests (429), so the import stopped.", "Import cancelled.", "The
    import failed: {{reason}}". What was stored stays.
  - "{{count}} companies had more than 100 contacts; the first 100 were
    kept." when it applies.
  - **Skipped companies**, in the same scrolling list as skipped CSV rows:
    "{{name}}: no domain", "{{name}}: not a domain: {{value}}" or "{{name}}:
    IP address or localhost: {{value}}". A company without a name in
    HubSpot shows as "Company {{id}}".
  - **Undo import** and **Done**, with the CSV undo strings. Undo removes
    accounts this import added and hasn't been researched; contacts it
    replaced on accounts that were already there aren't restored, and the
    undo result says "Contacts refreshed on existing accounts stay."
    when that applies.

### Account page

- An imported account's empty state says "Imported from HubSpot
  {{time}}. …" with the existing body.
- A **Contacts** card, after the brief (or after the empty state), when the
  account has stored contacts: a `Table` with **Name**, **Title** and
  **Email** ("No title" and "No email" when empty), the note "From HubSpot,
  imported {{time}}." and **Delete contacts**. With more than 10, the first 10 and
  **Show all {{count}}**; after it is selected, focus moves to the 11th row.
  Contacts show for any account that matched a HubSpot company, researched
  or not.
- **Delete contacts:** confirm "Delete {{count}} contacts of {{domain}}?" /
  "They're deleted from NorthGTM only. Importing from HubSpot again brings
  them back." / **Delete**. Afterwards the card is gone, "Contacts deleted."
  is announced and focus moves to the page heading. Runs already started
  keep the contact they used.
  While an import runs in the Space, the confirm shows "Contacts can't be
  deleted while a HubSpot import runs in this Space." and only **Close**.
  _(Added with the ADR's second review.)_
- **Remove connection** while an import runs: the confirm body adds "The
  running import is cancelled." _(Added with the ADR's second review.)_
- **Remove account** on an imported account with stored contacts: the
  confirmation body becomes "It hasn't been researched. Its {{count}}
  contacts from HubSpot are deleted too." instead of "Nothing else is
  deleted."

### Research account dialog

- When the account has stored contacts, a **Contact** `Select` comes first in
  the contact group: "Type a contact" (default) then each contact as "{{name}}
  · {{title}}", or just the name without a title. Only when the dialog is
  opened from that account's page or row; from the **Accounts** header, with
  a typed domain, there is no picker. Picking one fills **Contact name**, **Contact title** and
  **Contact email**; the fields stay editable. **Seniority** isn't changed.
- Without stored contacts the dialog is unchanged.

### To check in the test stage

Light and dark themes, 200% zoom, keyboard (focus after save, error, import
start, result, undo, cancel and close), German, a Space with no connection,
an unreadable key, a running import reopened, an import that ends with the
dialog closed, a key rejected mid-import, a cancelled and a limited import,
120 skipped companies, an undo after a re-import, an account with 150
contacts, a contact without a title or email, and the web build hiding the
parts.

### Requirement gaps carried into the design (2026-12-15)

The 9 requirement fixes from review each have a place here: contacts for
accounts already in the Space and re-imports replacing them (**Contacts**
card, import result); shared domains and `www.` or full addresses (no screen:
one account, counted once); **Undo import** and removal (result, **Remove
account** wording); personal data (H-16, **Delete contacts**); the
**Contacts** card; both scopes tested (the `403` message names the scope);
imports that keep running, an interrupted import, and the 100-contact cap
(running state, **Last import**, result).

Checking them found two more, now fixed: **Remove account** said "Nothing
else is deleted." even when contacts would go with it, and a researched
account's contacts couldn't be deleted at all, because researched accounts
can't be removed. H-16 now adds **Delete contacts**.

### Gaps fixed after review (2026-12-15)

Plural forms and which strings are reused; **Change key** keeping the old key
until a new one passes; starting, cancelling and the dialog closed when an
import ends; a key rejected mid-import; companies without a name or with an
IP address; what **Undo import** can't restore; contacts without a title or
email and focus after **Show all**; when the **Contact** picker appears.

## 3. Architecture

Recorded in [ADR 0008: import accounts and contacts from HubSpot](../../architecture/0008-hubspot-import.md).

- **Key:** the existing desktop secret store, revision `gtm-hubspot`, slot
  `service-key`; the mailbox helpers become shared `spaceSecrets` helpers in
  the app and `space_secrets.py` in the Brain.
- **Client:** `hubspot.py` on `httpx`, an allowlist of four read requests
  (two are HubSpot's batch reads, sent as `POST`), at most 10 requests a
  second, `429` waits, verified TLS, the research proxy when set. About 610
  requests for 10,000 companies.
- **Storage:** `gtm_hubspot_connections`, `gtm_hubspot_imports` (one running
  per Space), `gtm_contacts`, and `accounts.source`.
- **Job:** an asyncio task with the client in a thread; cancel checked before
  each request; progress after each page; `interrupted` after a Brain
  restart.
- **API:** connection, imports, cancel, contacts; undo and removal delete
  contacts too.
- **Tests:** an `httpx.MockTransport` fake of HubSpot. **No new dependency.**
- **Build order:** Brain, then the app.
