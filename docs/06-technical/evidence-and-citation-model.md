# Sources and citations

Status: Reference · Updated: 2026-12-06

A research brief lists claims, the sources behind them, and what the research
couldn't establish. Before drafting, NorthGTM removes every source the agent
didn't open during the run, so a claim can only count as **Supported** if it
cites a web page the `fetch_url` tool actually returned. Terms are defined in
the [glossary](../04-specs/glossary.md); how drafts use claims is in
[draft checks and approval](./approval-and-send-policy.md).

## Data model

The models are in `libs/gtm/src/northgtm_gtm/evidence.py`. Schema:
[`research-brief.schema.json`](../../libs/contracts/schemas/research-brief.schema.json).

| Model           | Fields                                                       | Rules                                                                                   |
| --------------- | ------------------------------------------------------------ | --------------------------------------------------------------------------------------- |
| `ResearchBrief` | `account_id`, `claims`, `unknowns`, `sources`, `produced_by` | Source ids and claim ids are unique; every id in a claim's `source_ids` is in `sources` |
| `Claim`         | `id`, `text`, `source_ids`                                   | `text` is not empty. `is_supported` is true when `source_ids` is not empty              |
| `Source`        | `id`, `title`, `origin`, `url`, `retrieved_at`               | `origin` is `web`, `crm`, `file` or `human` (UI: Web, CRM, File, Person)                |
| `Unknown`       | `topic`, `note`                                              | Written by the model, or added when a source is removed                                 |
| `Provenance`    | `agent`, `agent_version`, `context_versions`, `created_at`   | Set by the runner on the brief and the draft as `produced_by`                           |

A brief that fails validation fails the run at the `research` step.

## What "Supported" means

A claim is **Supported** when, after removal of unopened sources, it still
cites at least one source. For a web source that means the `fetch_url` tool
returned that URL's content during this run.

It doesn't mean the page says what the claim says. Nothing compares the claim
text with the page, and the page isn't saved. The reviewer judges that by
opening the source.

| Case                                                   | Brief                            | UI                                                                     |
| ------------------------------------------------------ | -------------------------------- | ---------------------------------------------------------------------- |
| Claim cites at least one kept source                   | `source_ids` not empty           | **Supported**, with each source's kind, title, link and retrieval time |
| Claim cites no source, or all its sources were removed | `source_ids` empty               | **No source**                                                          |
| Research couldn't establish something                  | Unknown written by the model     | **Unknowns**                                                           |
| A source was removed                                   | Unknown with topic `source <id>` | **Unknowns**                                                           |

Only `http` and `https` source links are clickable.

## How a run builds a brief

1. The Researcher (agent `scout`) calls `fetch_url`. Each run keeps its own
   record of opened URLs (`OpenedUrls`).
2. The Researcher returns the brief as JSON, told to list only sources it
   opened and to put what it couldn't establish in `unknowns`.
3. The runner calls `restrict_to_opened_sources()` (passed to
   `run_playbook()` as `verify_brief`).
4. The Writer (`outreach`, no tools) gets the restricted brief as "the only
   facts you may use" and lists the claims it used in `claim_ids`, which
   **Claims cited** checks.

## restrict_to_opened_sources

`restrict_to_opened_sources(brief, opened_urls, *, verified_origins=())`:

- A `web` source is kept only if its URL, normalized, is in the normalized
  opened set. A source with no URL or an unparsable URL is removed.
- A `crm`, `file` or `human` source is removed, because no GTM tool can open
  one. `verified_origins` can keep a non-web origin for a host with its own
  verifier; the Brain passes none. Listing `web` has no effect.
- Each removed source is deleted from `sources` and from every claim's
  `source_ids`, and an unknown is added with topic `source <id>` and one of
  these notes:
  - `cited <url> but it was not opened during research; claims relying only on it are unsupported`
  - `cited a <origin> source (<title>) but no tool can verify <origin> sources yet; claims relying only on it are unsupported`
- A claim that still cites another kept source stays **Supported**.

`normalize_url()` decides whether two URLs match:

| Part     | Rule                                                                   |
| -------- | ---------------------------------------------------------------------- |
| Scheme   | Lower-cased; `http` and `https` stay different                         |
| Host     | Lower-cased; `www.` is kept                                            |
| Port     | Dropped only when it is the default for the URL's own scheme (80, 443) |
| Path     | Trailing `/` removed; case kept                                        |
| Query    | Kept                                                                   |
| Fragment | Dropped                                                                |
| Invalid  | No scheme, no host or a bad port returns `None`, which never matches   |

So `HTTPS://Acme.example/about/` matches `https://acme.example/about`, but
`https://www.acme.example/` doesn't match `https://acme.example/`.

## The fetch_url tool

Code: `backend/app/gtm/fetch_tool.py`. `fetch_url(url)` opens a public page
and returns its text, prefixed with `URL: <final url>`.

| Setting       | Value                                                                                                                                                                             |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Method        | `GET` only, no body                                                                                                                                                               |
| Schemes       | `http`, `https`                                                                                                                                                                   |
| Redirects     | Followed by the tool, at most 4 (`MAX_REDIRECTS`)                                                                                                                                 |
| Timeout       | 20 seconds per connect, read and write; the whole run stops after 600 seconds                                                                                                     |
| Content types | `text/html`, `text/plain`, `application/json`, `application/xhtml*`; none is read as HTML                                                                                         |
| Bytes read    | 5,000,000 (`MAX_BYTES`), checked against a 20-second body deadline (`BODY_SECONDS`) as each chunk arrives; text is made while reading, which stops once the text limit is reached |
| Text returned | 12,000 characters (`MAX_CHARS`)                                                                                                                                                   |
| HTML          | Converted to text; `script`, `style`, `noscript`, `svg` and `head` skipped; `<body>` ends a `head` left open                                                                      |
| Links         | Kept as `text (absolute URL)`: first 150 links (`MAX_LINKS`), `http` and `https` only                                                                                             |
| Link URLs     | Longer than 300 characters dropped; relative links resolved against the final URL                                                                                                 |
| User agent    | `NorthGTM-research`                                                                                                                                                               |

**Address guard.** On every hop, including the first, the tool resolves the
host once, refuses the request if any resolved address is private, loopback,
link-local, reserved, multicast or unspecified, and connects to the vetted
address with the original `Host` header and TLS server name. This closes the
DNS rebinding window between check and connect. `NORTHGTM_GTM_ALLOW_PRIVATE_FETCH=1`
in the process environment lifts the check for test fixtures; leave it unset.

**Input guard.** On every hop, including the first, the tool refuses a URL
whose path, query or fragment contains a run input value as whole words. The
company domain isn't checked; in `account-outreach` that leaves the persona
and the offer. Matching ignores case and punctuation and URL-decodes twice,
so `Head of RevOps` also matches `head-of-revops` and
`Head%2520of%2520RevOps`. A value encoded another way, such as base64, isn't
caught. A one-word persona such as `CFO` also refuses pages like
`https://acme.example/team/cfo`.

**What is recorded.** When content comes back (status below 400, allowed type),
the tool records both the requested URL and the final URL after redirects, so a
claim citing either counts as opened. Hops in between aren't recorded. Nothing
is recorded for a 4xx or 5xx status, an unsupported type, a refused address,
scheme or input, more than 4 redirects, a timeout or a network error.

Errors come back to the agent as text (`Refused to open <url>: ...`,
`Could not open <url>: ...`); the tool never raises into the agent.

## Provenance

The runner sets `produced_by` on the brief and on the draft from what ran; any
value the model returns is replaced.

| Field              | Value                                      |
| ------------------ | ------------------------------------------ |
| `agent`            | The step's agent id: `scout` or `outreach` |
| `agent_version`    | The playbook version, as a string          |
| `context_versions` | `{"playbook": "<playbook id>@<version>"}`  |
| `created_at`       | The time the run started                   |

The model identity and Space settings aren't recorded. Drafts stored before
provenance was added have no `produced_by`.

## Limits

- **Fetch by URL only.** The Brain provides one capability, `web_fetch`. There
  is no search or browser tool, so research reaches only pages whose URLs the
  model already knows or sees in page text. `<base href>` isn't honoured
  when links are resolved. A playbook that requires more is refused with 422.
- **No snapshots.** Fetched pages aren't saved. A source shows a link and a
  time; the page may have changed since.
- **Model-written metadata.** `title` and `retrieved_at` on a source are
  written by the model (the prompt gives it the current time). Only the URL
  is checked.
- **Partial pages.** At most 5,000,000 bytes of a page are read, for about
  20 seconds, and 12,000 characters (3,000 for local models) reach the model. A
  page with no readable text in what was read isn't recorded as opened.
- **Non-web sources can't be used.** `crm`, `file` and `human` sources are
  always removed.
- **Unknowns depend on the model**, apart from those added for removed
  sources.
- **Turn cap.** Each GTM agent turn is capped at 20 model calls;
  `NORTHGTM_GTM_MAX_ITERATIONS` changes it.

## Prompt injection

Fetched page text goes straight into the Researcher's context, so a page can
carry instructions to the model. The Researcher's prompt holds the playbook
inputs (company domain, persona, offer) and the account id, not the contact.
The Writer's prompt holds the same inputs, the brief and the contact.

What limits the damage today:

- The Researcher can only make `GET` requests to public addresses.
- The [input guard](#the-fetch_url-tool) refuses URLs that carry the persona
  or offer. A page could still get the company domain, the account id, or a
  re-encoded input sent to an attacker's URL.
- The Writer has no tools.
- A page can't make an unopened source count: only URLs the tool returned
  survive `restrict_to_opened_sources()`.
- The brief and draft must validate against their schemas, the draft goes
  through the five checks, and nothing leaves the machine until a person
  approves and sends it by hand.

A page can still plant false claims that cite itself. The reviewer must read
the cited source.

## Tests

`libs/gtm/tests/test_evidence.py`, `libs/gtm/tests/test_playbook_runner.py`,
`backend/tests/app/gtm/test_fetch_tool.py`,
`backend/tests/app/gtm/test_service.py` and
`backend/tests/e2e_scripted/test_gtm_review.py` (unopened source blocks
approval; a redirected source stays supported).
