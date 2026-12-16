# Database CMS & Built-in MCP Server

Prose for concept series and sub-pages lives in Postgres so copy edits, drafts, revisions, and visibility changes take effect immediately without rebuilding Rust or JavaScript. Interactive visualizations, WASM compute, and step controls remain in code.

## Data Model

- **`concepts`** — Series metadata (`slug`, `title`, `summary`, `tags`, `position`, `simulations`, `component`). Visibility in production is controlled by database-backed feature flags (`topic:<slug>`).
- **`concept_pages`** — Sub-pages inside a series (e.g., `normal-distributions-in-nature/genetics`), storing optional page-level `title` / `summary` overrides, `draft_title` / `draft_summary`, `has_draft`, and `published_at`.
- **`content_blocks`** — Ordered Markdown text blocks (`step-1`, `step-2`, ...) belonging to a `concept_page`, with published columns (`label`, `title`, `body`), draft columns (`draft_label`, `draft_title`, `draft_body`, `has_draft`), and an allowed `slots` list (`Vec<String>`) validated on every save.
- **`content_revisions`** — Append-only snapshots recording `action` (`save_draft`, `publish`, `discard_draft`, `restore`), `source` (`web`, `mcp`, `cli`), optional `note`, and a full JSON snapshot of the page and its blocks.

## Editing on the page

Sign in at `/admin/login` and open a lesson. The pencil beside the step heading opens the same sidebar label, heading, Markdown body and preview as **Edit page**. **Save and publish** or Cmd/Ctrl+S publishes that step and records one revision. Cancel or Escape closes the dialog without saving. A pending draft on that step opens a link to the full editor. Other steps and page settings retain their drafts.

Figure captions, hints and conditional instructions have their own pencils. Wrap these in `LessonText` and keep the `name` stable. The first edit creates an `inline-<name>` record. Wrap live expressions in fragments, as in `<>{mean.toFixed(2)}</>`, so the editor preserves them as `{{value1}}`, `{{value2}}`, and so on. About retains its individual heading and paragraph pencils.

## Editing a walkthrough

Each step has one `content_blocks` record. Edit the Markdown directly. You can add, merge or move paragraphs, headings and list items. Leave a blank line above and below each standalone placeholder such as `{{regressionEquation}}`. **Preview draft** runs the actual controls with your saved changes.

For a new lesson, seed one record per step with a stable key. Supply the named live values and widgets in the step’s `slots`. Register the lesson in `scripts/lesson-blocks.mjs` and run `npm run lessons:build` to update the catalog of supplementary text. Run `npm run lessons:check` to check it against the JSX.

## Markdown & Live Slot Syntax

Stored prose is **Markdown** (never raw HTML), rendered safely to React elements in `resources/js/components/concept/Prose.tsx`:

- Inline math: `$x + y$`
- Display math (standalone paragraph): `$$...$$`
- Citations: `[@yengo2022]` (automatically populates the step's Sources list). Use sources for matters of fact, including empirical data, reported statistics, research findings, and historical claims. Do not cite common statistical techniques.
- Links: `[label](/concepts/...)` (Inertia navigation) or `[label](https://...)`
- Emphasis & code: `**bold**`, `*italic*`, `` `code` ``
- For a collapsed section, put `:::details A little refresher on z-scores` on its own line above the content and `:::` on its own line below. Leave a blank line around each marker. The title and contents stay in the same editable step.
- Live quantities from React/WASM state: `{{variants}}`, `{{height}}`, `{{formula}}` (standalone `{{slot}}` paragraphs render custom block components such as equations or tables)

When a block declares allowed `slots`, saving an unknown `{{slot}}` is rejected by both `/admin` and `/mcp`.

## Measurement units

Write measurements in the source units, such as `7 cm`, `several kilometers`, or `{{meanHeight}} cm`. Supply the unrounded number for a numeric slot. The reader’s US or metric preference changes the displayed text and leaves the editable Markdown intact. Supported source units include km, cm, mm, cm/min, kg, their squared forms, and °F for temperatures.

For a chart or a live equation, use `const distance = measurement(useUnits(), 'km')`. Use `distance.format(x)` for text with a unit, `distance.value(x)` for the converted number, and `distance.source(x)` when writing an edited number back to simulation state. Use `measurement(system, 'km²')` for variance and `temperature(system).difference(delta)` for temperature differences. Put equations with measurements in live slots. Pass the source units to `ConceptHeader` with `units={['km']}` or `units={['kg', 'cm']}`. Readers choose units independently for each walkthrough.

## Authentication (`CMS_ADMIN_TOKEN`)

With `APP_ENV=local`, you can edit on localhost or through the checkout’s Cloudflare Access preview without a separate CMS login. The trusted proxy must forward the exact Gauss preview hostname configured in `APP_URL`. Keep that hostname behind Access. Everyone admitted by its policies, including trusted networks, can edit. This access applies per request and creates no signed-in session.

The browser login and `POST /mcp` share a secret token set via `CMS_ADMIN_TOKEN` in `.env` (managed via Ansible Vault on staging and production). An empty token disables token login and MCP access.

- **Web editor (`/admin`):** Sign in at `/admin/login` with `CMS_ADMIN_TOKEN`. Authenticated sessions can preview unpublished drafts on any page (including hidden series) by appending `?draft=1`.
- **MCP endpoint (`POST /mcp`):** Stateless Streamable HTTP JSON-RPC 2.0 endpoint authenticated via `Authorization: Bearer <CMS_ADMIN_TOKEN>`.

### MCP Client Configuration Example

```json
{
  "mcpServers": {
    "gauss-cms": {
      "url": "https://gauss.fyi/mcp",
      "headers": {
        "Authorization": "Bearer ${CMS_ADMIN_TOKEN}"
      }
    }
  }
}
```

### Available MCP Tools

- `list_series` — List all series, tags, visibility flags, and sub-pages with draft counts
- `get_page` — Fetch series metadata, page metadata, ordered blocks (published + draft + allowed `slots`), and revision history
- `update_series` — Update a series's title, summary, and tags
- `save_page_draft` — Save edits to one or more blocks (and optional page overrides) as a draft, or publish immediately (`publish: true`)
- `publish_page` — Promote pending drafts on a page live
- `discard_page_draft` — Discard unpublished draft edits
- `list_revisions` — List recorded revisions for a page
- `restore_revision` — Restore a previous revision snapshot into draft (or publish immediately)
- `search_prose` — Search across all published and draft text blocks, titles, and summaries
- `set_series_visibility` — Toggle a series's feature flag
