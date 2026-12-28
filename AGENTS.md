# Laravel for Rust Application

This is a full-stack Laravel for Rust application with an Inertia + React + TypeScript + Tailwind frontend.

## Project Layout

- `src/app.rs` — Application configuration (`Application::configure()`), migrations, auth, routing, and middleware.
- `src/routes/` — Route definitions (`web.rs`, `api.rs`, `channels.rs`).
- `src/http/handlers/` — Request handlers organized by resource.
- `src/http/middleware/` — Application middleware (including `HandleInertiaRequests`).
- `src/models/` — Database models and factories.
- `src/config/` — Application configuration structs.
- `src/console/` — Console commands.
- `src/events/` & `src/listeners/` — Application events and listeners.
- `database/migrations/` — SQL migrations.
- `resources/js/pages/` — Inertia React page components.
- `tests/` — Feature and direct component tests (`#[laravel::test]`).

## Commands

- Run tests: `cargo test` (filter by name, e.g. `cargo test posts`)
- Run app commands: `laravel <command>` (e.g. `laravel route:list`, `laravel list`, `laravel migrate`), or `cargo run -- <command>` if the `laravel` CLI is not installed
- Lint Rust: `cargo clippy --all-targets`
- Format Rust: `cargo fmt`
- Typecheck frontend: `npm run types:check`
- Lint/format frontend: `npm run check` / `npm run check:fix`
- Build frontend assets: `npm run build` (or `npm run build:ssr` for SSR)

## Conventions

- Check the installed framework docs first. Never guess Laravel for Rust APIs from Laravel PHP or other Rust frameworks—use the `writing-laravel-rust-apps` skill to locate and read the exact Markdown docs for the installed `laravel-rust` version.
- Check sibling files before adding new code and match the application's existing patterns. Be disciplined about creating new folders—organize cleanly by domain, keep a model's factory and policy in the same file as the model, and group small sets of events or listeners together rather than splitting every type into its own file.
- Keep handlers lean and resource-oriented, using standard CRUD actions (`index`, `show`, `create`, `store`, `edit`, `update`, `destroy`). When an operation doesn't fit those verbs, create a focused sub-resource handler module rather than adding custom verb functions to an existing resource.
- Write expressive, direct, idiomatic Rust. Favor clear domain names, short cohesive functions, and shallow structure over layers of indirection (no speculative repositories or abstract wrappers). Use comments sparingly—only for a non-obvious *why*, never to narrate what the code does.
- Keep tests straightforward and focused on app behavior. Write HTTP feature tests (`app.get`, `app.post`, etc.) with subsystem fakes (`queue::fake`, `mail::fake`, etc.), and test jobs, listeners, and scheduled logic directly in their own test files. Verify changes with real tests rather than throwaway scripts, and do not test framework behavior itself.

## Erik’s writing

Preserve Erik’s writing exactly as he supplied it, including text in chat, files, and the CMS. Make only the edits he explicitly authorized in advance. For any other change, even a typo or grammar fix, flag it and wait for his approval. Requests to review, build a feature, or fill in gaps leave his existing text untouched.

## Editable lesson content

- Every lesson must expose its text blocks in the full editor and the inline popup before anyone edits it. Register new walkthroughs in `scripts/lesson-blocks.mjs`. Use `LessonText` with a stable, unique name for each paragraph, heading and list item. Give `Field` an `editKey` for its heading and hint. Wrap each live expression in a fragment so the editor preserves its position as a slot.
- Run `npm run lessons:build` after changing lesson text and commit `resources/lesson-blocks.json` with the source. Both frontend builds regenerate the catalog. Run `npm run lessons:check` and `cargo test --test cms` to verify the editor sees the blocks.

## Before shipping to production

Before a production release, CMS publication, or visibility change puts new or changed prose online, verify a saved Pangram score **above 99% human** for each affected page’s final copy. Follow the `writing` skill. Erik uses **Check with Pangram** to copy saved text, paste it into Pangram himself, and record the human percentage locally. Never run a scan, use API credits, or enter a score on his behalf. Reuse saved results, including failures. Block publication if a passing score is missing. Keep credentials and checks on this Mac, outside CI and production.

## Skills

Load the relevant skill under `.agents/skills/` when working on these areas:

- `writing-laravel-rust-apps` — Locating version-matched framework docs, application structure, resource handlers, action functions, and Rust style.
- `database-and-models` — Models, typed queries, relationships, forward-only migrations, schema builder, and factories.
- `validation-and-input` — Typed request bodies (`Valid<T>`), query structs (`Query<T>`), authorization hooks, and custom rules.
- `auth-and-authorization` — Session/request authentication, auth pages, `#[policy]` structs, and permission checks.
- `queues-and-workflows` — Queued jobs, durable workflows, events, listeners, and scheduled tasks.
- `testing-laravel-rust-apps` — Writing feature tests, database/factory/seeder setup, faking subsystems, and testing jobs and scheduled code directly.
- `inertia-frontend` — Building Inertia v3 + React + TypeScript pages, forms, shared props, and Vite Plus assets.
- `upgrading-laravel-rust` — Upgrading `laravel-rust` to the latest release and applying applicable changes from the bundled `docs/upgrade.md`.
- `writing` — Follow the project’s writing conventions, preserve Erik’s wording, and check final copy with Pangram before production.
- `citations` — Use sources for matters of fact, including empirical data, reported statistics, research findings, and historical claims. Do not cite common statistical techniques. Link and verify each source through `resources/js/lib/references.ts` and run `npm run refs:check`.
