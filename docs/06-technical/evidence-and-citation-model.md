# Evidence and citation model

Status: Draft · Updated: 2026-12-06

This document explains how NorthGTM makes sure every claim in a research brief
traces back to a source the Researcher actually opened, and how drafts must
cite those claims. It covers the `fetch_url` tool and its safety limits, how
cited sources are checked against what was opened, supported and unsupported
claims, unknowns, URL matching, and the current limits. Terms are defined in
the [glossary](../04-specs/glossary.md); approval rules are in
[approval and send policy](./approval-and-send-policy.md).

## The rule: no evidence, no claim

| Rule                                                                                   | Status                                            |
| -------------------------------------------------------------------------------------- | ------------------------------------------------- |
| Every claim lists the ids of the sources behind it; a cited id must exist in the brief | Built                                             |
| A web source counts only if the `fetch_url` tool returned its content during the run   | Built                                             |
| A cited web source that was never opened is removed and recorded as an unknown         | Built                                             |
| A claim left with no source is shown as **No source**                                  | Built                                             |
| A draft may only use claims that have a source, or approval is blocked                 | Built                                             |
| What the research could not establish is recorded as an unknown, not guessed           | Built (depends on the model following the prompt) |
| CRM, file and person sources are checked against a connector or file record            | Planned                                           |
| Search and browser research tools                                                      | Planned                                           |

## Data model

The models are in `libs/gtm/src/northgtm_gtm/evidence.py`. Schema:
[`research-brief.schema.json`](../../libs/contracts/schemas/research-brief.schema.json).

| Model           | Fields                                                       | Notes                                                                                                     |
| --------------- | ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| `ResearchBrief` | `account_id`, `claims`, `unknowns`, `sources`, `produced_by` | Validation fails if source ids or claim ids repeat, or a claim cites a source id that is not in `sources` |
| `Source`        | `id`, `title`, `origin`, `url`, `retrieved_at`               | `origin` is `web`, `crm`, `file` or `human` (UI: Web, CRM, File, Person)                                  |
| `Claim`         | `id`, `text`, `source_ids`                                   | `is_supported` is true when `source_ids` is not empty                                                     |
| `Unknown`       | `topic`, `note`                                              | Something looked for and not found, or a removed source                                                   |
| `Provenance`    | `agent`, `agent_version`, `context_versions`, `created_at`   | Set by the runner from what actually ran; the model's own value is replaced                               |

A brief that fails validation fails the run at the `research` step with an
engine error, so it never reaches drafting.

## How a run builds evidence

```mermaid
sequenceDiagram
    participant R as Researcher (scout)
    participant F as fetch_url tool
    participant O as Opened URLs
    participant P as Playbook runner
    participant W as Writer (outreach)
    R->>F: fetch_url(url)
    F->>F: resolve host once, vet IP, GET, cap bytes
    F->>O: record URL (only if content returned)
    F-->>R: page text
    R-->>P: ResearchBrief (JSON)
    P->>P: restrict_to_opened_sources(brief, opened URLs)
    P->>W: brief + draft prompt
    W-->>P: Draft with claim_ids
    P->>P: check_draft (claims_cited, ...)
    P-->>P: pending review item
```

1. The Researcher is the only agent given a tool, `fetch_url`. The Writer
   gets none.
2. Each run has its own record of opened URLs (`OpenedUrls`). The tool adds
   a URL only when it returns that page's content.
3. The Researcher returns a brief as JSON. The prompt tells it to list only
   sources it opened, to give every claim `source_ids`, and to put what it
   could not establish in `unknowns`.
4. Before drafting, the Brain calls `restrict_to_opened_sources()` with the
   opened URLs. This is passed to the runner as `verify_brief`.
5. The Writer receives the checked brief as "the only facts you may use" and
   must list the claim ids it used in `claim_ids`.
6. `check_draft()` runs the `claims_cited` check against the checked brief.

## The `fetch_url` tool

Code: `backend/app/gtm/fetch_tool.py`. **Built.**

`fetch_url(url)` opens a public web page with an HTTP GET and returns its
text. It never sends a body, never posts and never writes.

| Behaviour     | Value                                                                                               |
| ------------- | --------------------------------------------------------------------------------------------------- |
| Schemes       | `http` and `https` only                                                                             |
| Method        | GET only                                                                                            |
| Redirects     | Followed by hand, at most 4; each hop is vetted again                                               |
| Timeout       | 20 seconds                                                                                          |
| Content types | `text/html`, `text/plain`, `application/json`, `application/xhtml*`; a missing type is read as HTML |
| Byte cap      | Reading stops at 400,000 bytes (`MAX_BYTES`)                                                        |
| Text cap      | At most 12,000 characters are returned (`MAX_CHARS`)                                                |
| HTML handling | Converted to text; `script`, `style`, `noscript`, `svg` and `head` are skipped                      |
| User agent    | `NorthGTM-research`                                                                                 |

### Address checks (SSRF guard)

The tool must not reach the user's own machine or local network.

1. **Resolve once.** For each hop, the host is resolved once with
   `getaddrinfo`.
2. **Vet every address.** If any resolved address is private, loopback,
   link-local, reserved, multicast or unspecified, the request is refused.
3. **Connect to the vetted address.** The request goes to that IP address,
   not to the name. The original `Host` header and the TLS server name (SNI)
   are kept, so HTTPS certificates still validate. This closes the DNS
   rebinding window between the check and the connection.

Refusals return text such as `Refused to open <url>: private and local
addresses cannot be fetched`. The tool never raises into the agent; every
error comes back as text.

`NORTHGTM_GTM_ALLOW_PRIVATE_FETCH=1` lifts the private-address check. It is
read from the process environment only, and exists so tests can reach a
loopback fixture server. Production must leave it unset.

### What gets recorded as opened

| Outcome                                           | Recorded as opened?                |
| ------------------------------------------------- | ---------------------------------- |
| Content returned (status below 400, allowed type) | Yes: the final URL after redirects |
| HTTP 400 or above                                 | No                                 |
| Unsupported content type                          | No                                 |
| Refused address or scheme                         | No                                 |
| More than 4 redirects, network error, timeout     | No                                 |

After a redirect, the URL recorded is where the content came from, not the URL
the agent asked for. A claim that cites the pre-redirect URL is treated as not
opened.

## `restrict_to_opened_sources`

Code: `libs/gtm/src/northgtm_gtm/evidence.py`. **Built.**

Models can cite a URL they never read. This function compares the brief with
what the tool really fetched:

1. It normalizes every opened URL with `normalize_url()`.
2. A **web** source is unopened if it has no URL, its URL cannot be parsed,
   or its normalized URL is not in the opened set.
3. Each unopened web source is removed from `sources` and from every claim's
   `source_ids`.
4. For each removed source it adds an unknown:
   - `topic`: `source <id>`
   - `note`: `cited <url> but it was not opened during research; claims
relying only on it are unsupported`
5. Claims and unknowns are otherwise kept. A claim that also cites an opened
   source stays supported.

Sources with origin `crm`, `file` or `human` are not checked and are kept as
the model wrote them. No connector or file tool exists for GTM runs yet, so
such sources cannot have been opened by a tool. See [limits](#limits).

## `normalize_url`

Two URLs match when their normalized forms are equal.

| Part                                         | Rule                                                                                        |
| -------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Whitespace                                   | Trimmed                                                                                     |
| Scheme                                       | Lower-cased; `http` and `https` stay different                                              |
| Host                                         | Lower-cased; `www.` is not removed                                                          |
| Port                                         | Dropped only if it is the default for the URL's own scheme (80 for `http`, 443 for `https`) |
| Path                                         | Trailing `/` removed; case kept                                                             |
| Query                                        | Kept as is                                                                                  |
| Fragment                                     | Dropped                                                                                     |
| Unparsable URL (bad port, no scheme or host) | Returns `None`; it never matches                                                            |

Examples:

| Cited URL                     | Opened URL                   | Match |
| ----------------------------- | ---------------------------- | ----- |
| `HTTPS://Acme.example/about/` | `https://acme.example/about` | Yes   |
| `https://acme.example:443/`   | `https://acme.example`       | Yes   |
| `https://acme.example/#team`  | `https://acme.example/`      | Yes   |
| `http://acme.example:443/`    | `https://acme.example/`      | No    |
| `https://www.acme.example/`   | `https://acme.example/`      | No    |
| `https://acme.example/?a=1`   | `https://acme.example/`      | No    |

## Supported claims, unsupported claims and unknowns

| Case                                                       | What the brief shows                        | UI                                                                     |
| ---------------------------------------------------------- | ------------------------------------------- | ---------------------------------------------------------------------- |
| Claim cites at least one kept source                       | Supported claim                             | **Supported**, with each source's kind, title, link and retrieval time |
| Claim cites no source, or all its web sources were removed | Unsupported claim (`source_ids` empty)      | **No source**                                                          |
| Research could not establish something                     | Unknown written by the model                | **Unknowns** list                                                      |
| A cited web source was never opened                        | Unknown added by the system (`source <id>`) | **Unknowns** list                                                      |

Only `http` and `https` source links are clickable in the UI.

## How drafts must cite claims

- A draft lists the claims it relies on in `claim_ids`.
- The Writer is told to use only claims from the brief, and only claims with
  sources.
- The `claims_cited` check enforces this. It fails when `claim_ids` is empty,
  when an id is not in the brief, or when a listed claim has no source.
- A failing check blocks approval (HTTP 409). See
  [approval and send policy](./approval-and-send-policy.md).

The check does not read the draft text. A draft can state a fact that is not
in any listed claim, and the checks will not catch it. The reviewer is
expected to compare the draft with the **Evidence** section in Review.

## Limits

- **No search or browser tool.** Research can only fetch pages by URL. The
  `account-outreach` playbook declares `requires: [browser, search]`, but the
  runner does not check `requires`, and only `fetch_url` is given. **Planned.**
- **Non-web sources are taken on trust.** `crm`, `file` and `human` sources
  are not verified.
- **Text, not quotes.** A source proves the page was opened. Nothing checks
  that the page supports the claim text; the reviewer must judge that.
- **Partial pages.** Only the first 400,000 bytes are read, and only 12,000
  characters of text reach the model.
- **Redirects change the URL.** Only the final URL is recorded.
- **Iteration cap.** The Researcher turn is capped at 20 model
  iterations (`CamelRunner` default).
- **Provenance is partial.** The brief records the agent and playbook
  version; `context_versions` is always empty and the draft has no
  provenance.
- **Unknowns depend on the model.** Apart from removed sources, unknowns are
  only as complete as the model makes them.

## Tests

| Behaviour                                                                                         | Test                                            |
| ------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| Brief validation, unsupported claims, `restrict_to_opened_sources`, `normalize_url`               | `libs/gtm/tests/test_evidence.py`               |
| `claims_cited` pass and fail cases                                                                | `libs/gtm/tests/test_outreach.py`               |
| `verify_brief` hook in the runner                                                                 | `libs/gtm/tests/test_playbook_runner.py`        |
| Fetch recording, redirects, byte cap, pinned address, private-address refusal                     | `backend/tests/app/gtm/test_fetch_tool.py`      |
| Unopened source makes the item unapprovable, through the GTM service                              | `backend/tests/app/gtm/test_service.py`         |
| A cited page that was never opened becomes an unknown and blocks approval, through the real Brain | `backend/tests/e2e_scripted/test_gtm_review.py` |
