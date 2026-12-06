# Writing rules for NorthGTM docs

Write like the docs of a shipping GTM product: what it does, how to use it,
what it costs you to run. Every doc follows these rules.

## Say it once

- Each fact lives in one doc. Other docs link to it.
- Positioning lives in the product overview. Check rules live in the approval
  and send policy. Model support lives in getting started.

## No commentary

- Don't describe the document, the review process or how honest it is. No
  "this document", "we do not claim", "code wins", "honest".
- No review IDs, discrepancy notes or "found while writing" sections in
  product docs. Those go in the [review log](07-implementation/review-log.md).
- No closing summaries that repeat the section.

## Status

- User docs (guides, overview, features): describe what works. Mark anything
  not built as **Coming soon** once, where the feature is named.
- Planning docs (PRD, stories, roadmap, catalogue): one status column per
  table, not a label in every sentence.
- Never describe planned work in the present tense.

## Market facts

- State a fact with its source, or leave it out. No "unverified" sprinkled
  through the text; anything still to check goes in one list at the end.
- Positioning claims are statements, not hypotheses. Hypotheses live only in
  the market assessment's evidence plan.

## Style

- Short sentences, active voice, second person in guides.
- Sentence-case headings. UI labels exactly as the app shows them.
- Tables for reference data only. No table where a sentence will do.
- Code identifiers in code font, only when the reader needs them.
- Guides: numbered steps, one action per step.
