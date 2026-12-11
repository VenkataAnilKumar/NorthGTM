# Phase 3.6 plan: large pages

Status: Requirements approved 2026-12-11; design and architecture written, waiting for owner approval · Updated: 2026-12-11

Phase 3.6 fixes [issue 74](../review-log.md#open-issues). It follows the
[six stages](../phase-process.md).

## 1. Requirements

Research's page reader keeps the first 400,000 bytes of a page, then turns
them into text. posthog.com's homepage is 1,847,050 bytes: its `<head>` holds
about 1 MB of inline scripts and styles, and the first visible sentence starts
at byte 1,394,195. The reader got no text, returned only `URL:
https://posthog.com`, and recorded the page as opened. The model, told the
homepage was "already opened for you", wrote its brief from the run's inputs.
Measured on that page, text first appears between 1,000,000 and 1,500,000
bytes, and all of it by 2,000,000.

### Requirements

| ID  | Requirement                                                                                                                                                                                                                                      | Source         |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------- |
| L-1 | The page reader turns HTML into text while it downloads and stops once it has the run's text limit (12,000 characters, or 3,000 for local models).                                                                                               | Issue 74       |
| L-2 | It reads at most 5,000,000 bytes of a page (was 400,000). Plain text and JSON stop at the text limit too.                                                                                                                                        | Issue 74       |
| L-3 | A page with no readable text in what was read returns `Could not read {url}: no readable text in the first {n} bytes` (or `…in the page` when it ended first), is not recorded as opened, and so can't be cited. Today it returns an empty page. | Issue 74, FR-2 |
| L-4 | When the homepage step gets no text, the research prompt says opening the homepage failed, with that reason, as for any other failure.                                                                                                           | Issue 74       |
| L-5 | The other limits are unchanged: 20 seconds per connect, read and write; 4 redirects; content types; link rules; the address guard and robots.txt on every hop.                                                                                   | Security guide |
| L-6 | Docs say 5,000,000 bytes where they say 400,000: the security guide and the evidence and citation model.                                                                                                                                         | Writing rules  |
| L-7 | A `<body>` tag ends any `<head>` the page left open. HTML may leave out `</head>`, and today the reader then skips the whole page.                                                                                                               | Review         |
| L-8 | Reading a page's body stops after 20 seconds in total, keeping the text read so far. Today only each chunk has a 20-second limit, so a page sent a few bytes at a time could hold the tool until the run times out.                              | Review         |

### Not in Phase 3.6

- The browser tool. It reads text inside Electron and already isn't limited by
  bytes (Phase 3, R-7 change).
- Reading past a page that streams forever: the 5,000,000-byte cap ends it.

### Exit criteria

- Tests: a local page with 1,500,000 bytes of `<head>` scripts before its
  text returns that text; a page with no visible text returns the L-3 message
  and isn't recorded as opened; a 3,000,000-byte page whose text comes first
  stops reading early (the test server can't send it all); a page without
  `</head>` returns its body text; a page sent slowly stops after the body
  deadline (lowered for the test) with the text read so far.
- Live: the page reader returns posthog.com's homepage text through this
  container's proxy.
- The Brain GTM and scripted end-to-end tests pass.

### Owner decisions (2026-12-11)

- Requirements approved, including the 5,000,000-byte limit.

## 2. Design

No screen, copy or setting changes. The only new wording is the tool message
in L-3, which the agent reads, in English like the other tool messages:

- `Could not read {url}: no readable text in the first 5,000,000 bytes`
- `Could not read {url}: no readable text in the page`

The account page and **Review** are unchanged: a page with no text is no
longer a source, so it can't appear there.

## 3. Architecture

All changes are in `backend/app/gtm/fetch_tool.py`. No new dependency, no
stored data, no API change.

- **Streaming conversion.** `fetch_page` decodes each downloaded chunk with
  an incremental decoder (`codecs.getincrementaldecoder`, the response's
  encoding or UTF-8, `errors="replace"`) and feeds it to the same `_Text`
  HTML parser `html_to_text` uses. The parser counts the visible characters
  it has kept, links included, as they will appear in the result. Reading
  stops when that count reaches the text limit, after 5,000,000 bytes
  (`MAX_BYTES`), or after 20 seconds of reading the body (L-8), whichever
  comes first; then the parser is closed and the text is cut to the limit as
  today. Blank lines collapsed at the end can leave the result a little under
  the limit. Plain text and JSON are decoded the same way and stop at the
  text limit. An encoding Python doesn't know falls back to UTF-8, as today.
- **`<body>` ends `<head>` (L-7).** `_Text` clears the skip it opened for
  `head` when a `body` start tag arrives.
- **Memory.** `html.parser` holds an unclosed `<script>` or `<style>` until
  its end tag, so memory stays under the 5,000,000-byte cap plus the text.
- **No text.** If the text is empty after stripping, `fetch_page` returns the
  L-3 message and doesn't call `opened.add`. `fetch_with_fallbacks` treats
  that as a result, not an error, so it doesn't try `www.` or `http` forms.
  `open_homepage` already reports a page that didn't grow `opened` as a failed
  homepage (L-4), so the prompt needs no change.
- **`html_to_text`** keeps its signature for its existing callers and tests,
  as a wrapper that feeds the whole string at once.
- **Unchanged:** the client, per-operation timeouts, redirects, address
  pinning, robots.txt and request spacing all run before any byte is read, as
  today (L-5).

### Review (2026-12-11)

Checked against `fetch_tool.py` and its tests before approval. Added L-7 (a
page leaving out `</head>` read as empty, confirmed with `html_to_text`) and
L-8 (no deadline on the whole body). Defined how the text limit is counted,
the encoding fallback, and an early-stop test that doesn't depend on socket
timing.

### Risks

- A page with 5 MB of scripts and no text costs up to 5 MB of download
  instead of 400 KB, within the 20-second body deadline.
- Stopping early means the link list (`MAX_LINKS`) holds only links before
  the cut, as the text does today.
