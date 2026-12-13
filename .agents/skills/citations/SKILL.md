---
name: citations
description: Use sources for matters of fact on gauss.fyi, including empirical data, reported statistics, research findings, and historical claims. Do not cite common statistical techniques. Link and verify sources through resources/js/lib/references.ts.
---

# Citations

## When to cite

Use sources for matters of fact, including empirical data, reported statistics, research findings, and historical claims. For example, cite the survey that reported a population’s average height.

Do not cite common statistical techniques or standard formulas, such as calculating a mean or dividing by (n - 1) to estimate a variance. Worked examples, derivations, and the simulation’s own settings and results need no citation. If a simulation uses real data, cite the data. Leave the Sources list out when nothing needs a citation.

## How to verify sources

1. **Link each source.** Every reference has a working URL. Use the DOI link (`https://doi.org/…`) when the work has a DOI. Otherwise use a stable publisher, archive, or institutional page.
2. **Verify each source.** Before a claim ships:
   - Run `npm run refs:check` and confirm it passes. It confirms each DOI resolves and that Crossref's title matches, and that every other URL loads and contains the expected text. It also checks that every cited id exists.
   - Read the source and confirm it supports the exact claim as worded, including the number, the year, and the population. A resolving link is not enough: a wrong DOI can resolve to a different paper. Record what the source supports, with a section, page, or "abstract", in the entry's `supports` list.

Never cite from memory without checking. If a claim cannot be verified, soften it to what the source does say, or remove it.

## Adding a source

1. Find the work. For a DOI, confirm it with Crossref: `https://api.crossref.org/works/<doi>` returns the title, journal, year, volume, and pages. Copy them from there, not from memory.
2. Read enough of it to confirm the claim. The abstract (from Europe PMC, PubMed, or the publisher) is often enough for a headline number.
3. Add an entry to `resources/js/lib/references.ts`:
   - `authors` as cited ("Yengo et al." or "Hald")
   - `year`, `title`, `venue` (with volume and pages), and `url`
   - `doi` when there is one
   - `verify`: a `title` fragment that Crossref must contain, or a `text` fragment that the page must contain. When the page renders in JavaScript (a data.census.gov table), add `at`: the URL of the data file behind it, where the `text` is checked. Use a row of the data itself as the `text`.
   - `supports`: the specific claims the source backs
4. Run `npm run refs:check`.

## Citing on a page

- Inline: `<Cite id="yengo2022" />` after the claim renders a short author-year link. The id is typed, so a missing entry fails `npm run types:check`.
- Per walkthrough step: list the step's sources in `sources: ['yengo2022', 'silventoinen2003']`. The step shows them under its text with full details and links.
- Match the claim to the source's own scope. If a study covers women in eight countries, do not state it as true of everyone.

## Before committing

Run `npm run refs:check`. Pages, prose, and docs should not ship with an unverified or failing reference.
