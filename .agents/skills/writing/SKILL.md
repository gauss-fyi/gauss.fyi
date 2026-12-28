---
name: writing
description: Apply Erik’s writing conventions to gauss.fyi and verify saved local Pangram scores before shipping prose to production.
---

# Writing for gauss.fyi

Read [the project writing rules](project-rules.md) and follow Erik’s global writing rules when drafting lessons, summaries, labels, and documentation.

Make only the edits to Erik’s writing that he explicitly authorized in advance. For anything else, including typos, punctuation, grammar, or factual corrections, flag the issue and wait for his approval before editing.

Check that the wording matches the math, units, and behavior of the example. Keep lesson text editable as described in AGENTS.md.

Only request an editorial review from another model when Erik asks for one.

## Required local check before production

Before shipping, identify every page whose prose will go live or change, including newly enabled pages, summaries, and edits made through the CMS. Use the final copy regardless of who wrote it. Drafting and local saves need no score.

1. Bring the local preview on port 8100 up to date and run `npm run lessons:check`. Check each affected page separately, including every changed subpage of a series.
2. Use `--preview` to verify that the local CMS content and inline lesson defaults match the final copy. The script omits widgets, displayed equations, and link destinations. It fills live values from `scripts/pangram-examples.json` so checks stay reproducible. When adding or changing live prose, capture a consistent example from the lesson. Use named values for CMS steps and arrays in fragment order for inline text. Resolve any remaining bracketed slots before checking. Use `?draft=1` to check a saved draft.
3. Run `npm run pangram:check` with the affected paths. This only looks up saved scores. A completed score **strictly above 99% human** passes. Use the unrounded score for each page. A score of exactly 99%, a missing result, or an error blocks publication. Tell Erik which pages need attention.
4. Erik opens **Check with Pangram** on a local lesson, saved draft, or About page. He copies the text, pastes it into Pangram, then enters the human percentage and chooses **Save score**. Never send text to Pangram, use the API, or record a result on his behalf. Leave edited copy available for him to check.

```sh
npm run pangram:check -- --preview /concepts/binomial-distribution
npm run pangram:check -- /concepts/binomial-distribution /about
npm run pangram:check -- '/concepts/p-values?draft=1'
npm run pangram:check -- --history
```

Reuse scores for identical submitted text across drafts, published pages, and worktrees, including failed scores. A changed text needs its own result. History alone cannot establish that today's copy passed. The cache in `~/.local/share/gauss.fyi/pangram/` stores the text fingerprint, page path, source, time, score, and pass status. Keep the cache on this Mac, outside CI and production.
