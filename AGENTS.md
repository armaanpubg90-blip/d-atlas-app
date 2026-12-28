<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- All statistics, streaks and the monthly report are pure functions in `src/lib/stats.ts` and `src/lib/report.ts`, tested in `src/test/stats.test.ts`; screens never compute them inline. Why: one source of truth for numbers the user trusts.
- A statistic with no underlying records is `null` and renders as "–" or a "no data" sentence, never 0% or an estimate. Why: the product promise is that nothing is fabricated.
- Anonymous usage counting goes only through `track()` in `src/lib/usage.ts`, on the published host, with no user content or account ids. Why: previews share the live database and the owner promised private data stays private.
- Admin figures come only from the role-checked `admin_analytics_summary` database function, grouped by UTC day, and are shaped in `src/lib/admin-stats.ts`. Why: access is enforced in the database, and the owner's totals span users in many time zones.
- Calendar days are local `yyyy-MM-dd` strings via `src/lib/dates.ts`; never derive a day from a UTC timestamp. Why: month and streak maths must match the user's own calendar.
- Data access goes through the hooks in `src/lib/data.ts` (browser client + row-level security, paged reads). Why: every table is private per user and responses are capped.
- Signed-in pages live under `src/routes/_authenticated/`; the only auth listener is in `src/routes/__root.tsx`. Why: a second gate or listener causes redirect loops.
- Wellness rows carry `source` and `external_id`; importers (e.g. Health Connect from a future Android app) write through the shapes in `src/lib/wellness-sources.ts`. No simulated device sync. Why: keeps manual and imported records separate and de-duplicated.
- Installability is manifest-only (no service worker). Why: offline was not requested and service workers break previews.
- AI text is generated in a server function (`src/lib/*.functions.ts`) from facts built by a pure function in `src/lib/report.ts`, and saved with the caller's own access; a month with no records never calls the AI. Why: the model must only see, and only restate, what was actually saved.
