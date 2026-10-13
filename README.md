<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="brand/logo.svg">
    <img src="brand/logo-light.svg" alt="ORGINTEL" width="260">
  </picture>
</p>

# ORGINTEL — Digital Governance Performance Assessment

Organisation performance analytics, AI reporting and executive dashboards, with the data collection automated.

## What it does

1. **Collect** – link a Google Sheet / Excel Online workbook once (read on a schedule), or let other systems push figures to the data API. Excel, CSV and PDF upload and manual entry also work.
2. **Assess** – every figure is range-checked and scored the moment it arrives: 24 measures, six governance areas, one overall score (OGPI). Alerts are raised for anything that slipped.
3. **Verify** – each approved action is checked automatically against the following quarter and marked improved, unchanged or worsened.
4. **Brief** – when a quarter is complete an executive briefing is written and sent by email and/or a Slack/Teams webhook.

Team accounts with four roles, per-organisation data isolation and a tamper-evident audit trail are enforced by the server.

## Run it

```bash
npm install        # once; needed for email delivery and for PostgreSQL storage
npm start          # or double-click start-orgintel.bat on Windows
```

Open http://localhost:3000. Requires Node.js 18 or newer. The server has no required dependencies.

| Address | Page |
| --- | --- |
| `/` | Landing page |
| `/app` | The workspace (sign in, or explore the built-in demo organisation) |
| `/app?tab=pipeline` | Opens a workspace tab directly: `dashboard`, `framework`, `pipeline`, `ml-risk`, `ai-rag`, `action-board`, `automation`, `board-report`, `audit-trail` |

## Configuration

Everything is optional. Copy `.env.example` to `.env` and fill in what you need.

| Setting | Purpose |
| --- | --- |
| `PORT`, `HOST` | Where the server listens (default `127.0.0.1:3000`) |
| `COOKIE_SECURE=1` | Required when served over https, so the login cookie is https-only |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Email delivery of briefings. Without them briefings are kept in the app |
| `GEMINI_API_KEY` | AI-written briefing summary. Without it the summary is rule-based |
| `ORGINTEL_DATA_DIR` | Where `db.json` is kept (default `data/`) |
| `DATABASE_URL` | PostgreSQL connection string. When set, data is stored in the database instead of `db.json` |
| `CRON_SECRET` | Protects the scheduled sync endpoint on Vercel |

## Deploy on Vercel

Vercel runs the API as a serverless function, so the data cannot live in a file there. Set a PostgreSQL connection string and the same code stores its data in the database instead.

1. Import the repository in Vercel. Leave the framework preset as "Other"; no build command is needed.
2. Add a PostgreSQL database (Storage tab, for example Neon) and connect it to the project. It must provide `DATABASE_URL` or `POSTGRES_URL`.
3. Add the environment variable `CRON_SECRET` with a long random value.
4. Deploy. The table is created on the first request.

| On Vercel | How it differs from `npm start` |
| --- | --- |
| Pages | `public/` is served directly; `/` goes to the landing page and `/app` to the workspace (`vercel.json`) |
| API | every `/api/*` request is handled by `api/index.js`, which calls the same handler as `server.js` |
| Data | one JSONB row in the table `orgintel_state`; a request that changes data holds a row lock until it is committed |
| Linked-sheet sync | run by Vercel Cron through `/api/cron/sync` (daily on the Hobby plan) instead of the 60-second timer. "Sync now" in the app still works at any time |
| Sign-in rate limits | kept in memory per function instance, so they are weaker than on a single long-running server |

Without `DATABASE_URL` nothing changes: `npm start` keeps using `data/db.json`.

## Project layout

```
server.js            HTTP server: static files, API routes, sync scheduler
api/index.js         Vercel entry point: hands /api/* requests to server.js
vercel.json          Vercel routing, function settings and the daily sync job
server/              API internals
  store.js           storage: data/db.json, or PostgreSQL when DATABASE_URL is set
  security.js        password hashing, tokens, rate limits, URL checks
  sync.js            linked-sheet reader
  assess.js          scoring after data changes, action verification, audit chain
  briefing.js        executive briefing writer
  mailer.js          email delivery
public/              everything the browser loads
  landing.html       marketing page
  index.html         the workspace shell
  404.html           not-found page
  main.js            workspace controller: tabs, session, deep links
  css/               style.css (base), app-theme.css, dashboard.css, app-motion.css
  modules/           ES modules
    shared.mjs       KPI catalogue and scoring, used by both browser and server
    ui_components.js views for every tab and modal
    pipeline.js      Excel / CSV / PDF parsing and validation
    analytics.js, ml_engine.js, ai_rag.js, action_tracker.js, exporter.js, ...
brand/               logo files (SVG)
sample_data/         sample reports
```

Not in the repository: `data/` (accounts and organisation figures, created on first run — back it up), `.env` and `node_modules/`.

## Data files the pipeline accepts

One row per measure, identified by `KPI_ID` (or the measure name). The value column is found by its heading: a quarter such as `2026-Q1`, or a name such as `OPERATIONAL_VALUE`. Title lines above the header row are fine. Download a ready-made template from the Quarterly Data Pipeline tab.

## What to know before relying on it

- Linked sheets must be shared as "anyone with the link can view". Private-sheet access (Google sign-in) is not built yet.
- The risk views use statistical formulas over your reported figures, not trained machine-learning models.
- Storage is a single JSON file, suitable for a pilot with a few organisations. Move to a database before running at scale.
- Serve it over https with `COOKIE_SECURE=1` before putting it on the internet.
- There is no automated test suite yet.

## License

MIT — see [LICENSE](LICENSE).
