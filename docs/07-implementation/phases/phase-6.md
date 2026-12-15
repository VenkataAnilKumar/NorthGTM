# Phase 6 plan: import accounts from HubSpot

Status: Requirements written 2026-12-15, waiting for owner approval · Updated: 2026-12-15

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

| ID   | Requirement                                                                                                                                                                                                                                                                                                                   | Source                   |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| H-1  | A Space can have one HubSpot connection, set in Space settings in the desktop app only. It uses a private app access token the person creates in their HubSpot account with two read scopes: `crm.objects.companies.read` and `crm.objects.contacts.read`. The settings say which scopes to grant.                            | Owner                    |
| H-2  | The token is stored like the mailbox password: in the app's encrypted secret store, never in the GTM database, a log, an error message or an export, and never shown again after saving. If the operating system offers no encryption, saving is refused with the reason.                                                     | Owner, Phase 5 M-2       |
| H-3  | Saving a connection tests it with one read of companies. A refused token says the token is wrong or expired; a missing scope names the scope. The connection isn't saved on a failure. **Remove connection** deletes it and the stored token.                                                                                 | Owner                    |
| H-4  | **Import from HubSpot** reads every company the token can see, in pages. A company with a valid domain (the Phase 3 domain rule) becomes an account in the Space unless the Space already has that domain. A company with no domain or an invalid one is skipped and listed with its HubSpot name and the reason.             | Decision 8               |
| H-5  | For each imported or already present account, the contacts HubSpot associates with that company are read: name, job title and email. A contact without a name is skipped. An email that isn't a valid address (Phase 5 M-7 rule) is kept as no email.                                                                         | Owner                    |
| H-6  | An import reads at most 10,000 companies and 50,000 contacts; past either limit it stops, keeps what it read and says which limit it hit.                                                                                                                                                                                     | H-4                      |
| H-7  | An import is read-only: NorthGTM sends only read requests to HubSpot and writes nothing back. A test fails if the connector has code for any other request.                                                                                                                                                                   | Decision 8               |
| H-8  | Imported accounts work like CSV-imported ones: they show **Not researched**, can be researched or removed, and importing starts no research. Each shows **From HubSpot** and the import time.                                                                                                                                 | Phase 3                  |
| H-9  | Importing again adds companies not in the Space yet and refreshes the stored contacts of accounts that came from HubSpot; accounts and contacts are never deleted by an import. The result says how many accounts were added, how many were already there, how many contacts were stored and how many companies were skipped. | H-4                      |
| H-10 | **Research account** on an account with stored contacts offers them in a **Contact** picker. Picking one fills name, title and email; seniority stays a choice the person makes, since HubSpot has no matching field. The person can still type a contact.                                                                    | Owner                    |
| H-11 | Requests stay within HubSpot's limit for private apps (100 requests per 10 seconds on Free and Starter accounts). A `429` answer is waited out as HubSpot says and retried; after 3 refusals in a row the import stops and keeps what it read. Each request has a 20-second limit.                                            | HubSpot usage guidelines |
| H-12 | Only one import runs at a time per Space; **Import from HubSpot** shows progress (companies read so far) and can be cancelled. A cancelled import keeps what it stored.                                                                                                                                                       | H-6                      |
| H-13 | An import is recorded: who started it, when, the counts and how it ended (finished, stopped at a limit, cancelled or failed with the reason). The last import shows under the connection.                                                                                                                                     | FR-3                     |
| H-14 | Contact details from HubSpot are used only to fill a run's contact and the draft's recipient. They are never given to research or search, and aren't sent to any other service.                                                                                                                                               | Phase 3 R-5              |
| H-15 | HubSpot is reached at `api.hubapi.com` over HTTPS with certificates verified. It uses the research proxy setting when one is set, because it is a public internet service.                                                                                                                                                    | Phase 2 proxy            |

### Not in Phase 6

- Writing anything to HubSpot (notes, tasks, deal stages, emails).
- OAuth sign-in, and HubSpot accounts that can't create private apps.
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

- A private app token, not OAuth.
- Companies and their contacts; read-only.
- Data providers in a later phase.
- Tested against a local fake of HubSpot; the live check is the owner's.
