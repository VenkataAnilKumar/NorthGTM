# Writing rules for NorthGTM docs

Write like the help centre of a shipping GTM product: what it does, how to use
it, what it needs, where its limits are.

## Two kinds of docs

- **Product docs** (overview, features, guides, technical reference) describe
  the product as it works today. They never describe planned work.
- **Planning docs** (specs, design, market, roadmap, decisions, review log)
  are internal. They track what's planned, with one status column per table.

## Openings and headings

- Open with what the feature does or what the task is. No warm-up.
- Headings are tasks or questions a user would ask, in sentence case.

## Say it once

- Each fact lives in one doc; other docs link to it.
- Positioning lives in the [product overview](02-product/product-overview.md).
  Draft checks live in [draft checks and approval](06-technical/approval-and-send-policy.md).
  Model setup lives in [getting started](guides/getting-started.md).

## Limits and missing features

- State limits and defaults as numbers: 20 agent turns, 200 items, 15 seconds.
- A working feature with a limit gets one plain line at the top of its page,
  such as "Desktop app only."
- Where a reader would look for something that isn't built, say so once in one
  sentence and link the [roadmap](07-implementation/roadmap.md). No "coming
  soon" lists in product docs.

## No commentary

- Don't describe the document, the review or how honest it is.
- Review IDs, mismatches and "found while writing" notes go only in the
  [review log](07-implementation/review-log.md).
- No closing summaries.

## Market facts

- State a fact with its source and the month it was checked, or leave it out.
- Facts still to check go in one list at the end of the doc.
- Hypotheses live only in the market assessment's evidence plan.

## Style

- Short sentences, active voice, second person in guides.
- Guides: numbered steps, one action per step, UI labels in **bold** exactly
  as the app shows them, paths as **Settings** > **Models**.
- Zero to three callouts per page; each states a constraint, default or
  exception.
- Tables for reference data only.
- Code identifiers in code font, only when the reader needs them. No code
  paths in guides or the overview.
- No filler: "seamlessly", "powerful", "leverage", "robust", "comprehensive",
  "helps you", "in order to", "it's worth noting".
