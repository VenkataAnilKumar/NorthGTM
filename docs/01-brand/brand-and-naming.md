# NorthGTM brand and naming

Status: Draft · Updated: 2026-12-06

## Name

- **NorthGTM**: one word, capital N, capital GTM. Never "North GTM",
  "Northgtm" or "NGTM" in visible copy.
- Package and identifier prefixes (`northgtm_gtm`, `northgtm_engine`) are
  technical names, not brand copy.
- NorthGTM has no domain of its own. Link to
  <https://github.com/VenkataAnilKumar/NorthGTM>; put no other web address in
  product copy, docs or generated content. The landing page's own address, on
  GitHub Pages, is for sharing the page.

## Positioning

The positioning statement lives in the
[product overview](../02-product/product-overview.md). Don't restate it with
a different audience or advantage.

## Product voice

Applies to UI copy, docs and release notes. Tone is calm, precise and
operational, matching the [design system](../design-system/design.md).

| Rule                                        | Do                          | Don't                            |
| ------------------------------------------- | --------------------------- | -------------------------------- |
| Say what happens                            | "The draft goes to Review." | "Supercharge your pipeline."     |
| State limits plainly                        | "Nothing is sent."          | Imply a feature that isn't built |
| Name the next action                        | **Research account**        | "Get started", "Explore"         |
| Use numbers                                 | "62 words (limit 90)"       | "A bit long"                     |
| Say "unknown" when the product doesn't know | "Unknowns: headcount"       | A guess phrased as a fact        |

Use sentence case everywhere and one idea per sentence.

## Generated outreach

The Writer drafts emails a person puts their name to. These rules are
enforced by the draft checks in `libs/gtm`; a failing check disables
**Approve**. Check details are in
[draft checks and approval](../06-technical/approval-and-send-policy.md).

| Check                         | Rule                                                                                 | Default           |
| ----------------------------- | ------------------------------------------------------------------------------------ | ----------------- |
| **Claims cited**              | The draft uses at least one claim, and every claim it uses has a source              | —                 |
| **No banned phrases**         | Subject and body contain none of the send policy's banned phrases (case-insensitive) | None set          |
| **Merge fields filled**       | No `{{ field }}` placeholders remain                                                 | —                 |
| **Recipient not human-owned** | The contact is below the human-owned seniority                                       | VP and above fail |
| **Recipient not suppressed**  | The contact's address and domain aren't on the suppression list                      | Empty list        |
| **Length**                    | Body word count is at or under the limit                                             | 90 words          |

The Writer's prompt passes the word limit and banned phrases, so it aims to
pass before the checks run. The UI doesn't set a send policy yet, so the
defaults apply to every run. Brand voice per Space (tone, preferred words, an
example email) is Phase 2 in the [roadmap](../07-implementation/roadmap.md).

Style the checks don't enforce, which reviewers should hold drafts to:

- No hype: no superlatives, invented urgency, "game-changing" or "10x".
- No fake familiarity: no "Hope you're well" or "Just circling back".
- One reason to reply, and one question the reader can answer in a line.
- Mention a researched fact only when it connects to the offer.

## Naming UI terms

The [terminology contract](../product-terminology.md) sets every UI term and
the backend identifier behind it. In short:

- The hierarchy is **Space** → **Session** → **Task**. "Session" is backend
  `Project`; never show "Project". Don't rename these for GTM: no
  "Campaign" or "Territory" for a Space, no "Mission" or "Run" for a Session.
- Agent roles show as **Researcher** and **Writer**, not their playbook ids
  `scout` and `outreach`. **Analyst** is Phase 8. Roles are job titles: no
  human names or faces. "Reviewer" means the person who approves.
- Feature names are plain descriptions. No branded names such as "Pipeline
  Pilot".
- Say **Approve**, never "Send", for the review decision.
- Avoid "AI SDR", "autopilot", "autonomous", "guaranteed" and "verified
  facts". Say "cited", "Supported" or "unknown".

## Visual identity

Visual rules come from the [design guideline](../design-system/design.md).
The logo, app icon and README artwork have no approved brand mark or usage
rules yet; don't create logo variants or colours outside the design tokens.
