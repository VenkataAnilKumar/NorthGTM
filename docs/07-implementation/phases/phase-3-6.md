# Phase 3.6 plan: large pages

Status: Requirements written 2026-12-11, waiting for owner approval · Updated: 2026-12-11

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
| L-5 | The existing limits are unchanged: 20 seconds per connect, read and write; 4 redirects; content types; link rules; the address guard and robots.txt on every hop.                                                                                | Security guide |
| L-6 | Docs say 5,000,000 bytes where they say 400,000: the security guide and the evidence and citation model.                                                                                                                                         | Writing rules  |

### Not in Phase 3.6

- The browser tool. It reads text inside Electron and already isn't limited by
  bytes (Phase 3, R-7 change).
- Reading past a page that streams forever: the 5,000,000-byte cap ends it.

### Exit criteria

- Tests: a local page with 1,500,000 bytes of `<head>` scripts before its
  text returns that text; a page with no visible text returns the L-3 message
  and isn't recorded as opened; reading stops at the text limit without
  downloading the rest (counted on the test server).
- Live: the page reader returns posthog.com's homepage text through this
  container's proxy.
- The Brain GTM and scripted end-to-end tests pass.
