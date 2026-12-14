# Coding Standards

Before writing code in either folder, set up and follow the official formatting,
linting, and style rules for the language/framework chosen for that folder.
Do not write code in a style the toolchain would reject.

## frontend/ — React (decided)
Stack: React + TypeScript + Vite + Material UI (`frontend/package.json`).
Design system: MUI theme in `frontend/src/theme.ts` — warm paper (`#f5f1e8`), deep pine primary (`#1d4a44`), clay secondary (`#bc6c25`); Fraunces serif headings + Public Sans body (loaded in `index.html`). Prefer MUI components (`Paper`, `TextField`, `RadioGroup`, `Chip`, `Alert`, icons from `@mui/icons-material`) over hand-rolled CSS; note installed MUI is v9 — `Stack` layout props (`alignItems`, `justifyContent`, `flexWrap`) go in `sx`, and `ListItemText` styling uses `slotProps`.

- Formatter: Prettier (`frontend/.prettierrc.json` — no semicolons, single quotes,
  2-space indent, trailing commas, 100-char width). Run `npm run format` before committing.
- Linter: oxlint with React/TypeScript plugins (`frontend/.oxlintrc.json`),
  including `react/rules-of-hooks` as error. Run `npm run lint`.
- TypeScript: `strict: true` plus `noUnusedLocals` / `noUnusedParameters`
  (`frontend/tsconfig.app.json`). Run `npm run typecheck` (or `npm run build`).
- Naming: PascalCase for components, camelCase for functions/variables/hooks
  (`useXyz`), kebab-case for non-component files unless the framework prescribes otherwise.
- Small single-purpose components/functions, typed props/interfaces, no `any` by default.
- No unused imports/variables; `npm run lint && npm run typecheck && npm run build` must pass.

Commands (in `frontend/`): `npm run dev`, `npm run format`, `npm run lint`, `npm run build`.

Docker (UI only): `frontend/Dockerfile` builds with Node 22 and serves `dist/` via nginx (`frontend/nginx.conf`).
Rebuild/run: `docker build -t project1-frontend:latest .` then
`docker run -d --name project1-frontend --restart unless-stopped -p 5173:80 project1-frontend:latest`
— app at http://localhost:5173/ (healthcheck: http://localhost:5173/healthz).

## AI layer — OpenRouter (decided)
- Model: `meta/muse-ember-1.1:free` via OpenRouter (`POST https://openrouter.ai/api/v1/chat/completions`).
- Config lives only in the project-root `.env` (gitignored): `OPENROUTER_API_KEY`, `OPENROUTER_BASE_URL`, `OPENROUTER_MODEL`. See `.env.example` for names/placeholders — never commit the real key.
- The key is server-side only: backend code reads it from `.env`; never expose it in the React frontend (no `VITE_*` key) or it will ship in the browser bundle.
- Note: this is a reasoning model — it can spend many tokens reasoning before answering, so allow a generous `max_tokens` (and optionally `reasoning: { effort: "low" }`) in AI calls.

## backend/ — Node.js + TypeScript (decided)
Stack: Express + TypeScript (strict) + SQLite via better-sqlite3 (`backend/package.json`, `backend/src/`).

- Formatter: Prettier (`backend/.prettierrc.json`, same style as frontend). Run `npm run format`.
- Linter: ESLint with typescript-eslint (`backend/eslint.config.mjs`). Run `npm run lint`.
- TypeScript: `strict`, `noUnusedLocals`/`noUnusedParameters` (`backend/tsconfig.json`). Run `npm run typecheck`.
- Structure: `src/server.ts` (entry) → `src/app.ts` (Express setup) → `src/routes/` (auth, assessments, ai),
  `src/auth.ts` (JWT + role guards), `src/store.ts` (SQLite repositories + seed),
  `src/db.ts` (schema), `src/config.ts` (env: root `.env` shared secrets + `backend/.env`).
- Database: SQLite file (`DATABASE_PATH`, default `backend/data/project1.sqlite`; Docker volume `/app/data`).
- ADO integration (`backend/src/ado/`): Epic → Feature → User Story hierarchy, story design packet
  (fields, comments, attachments with extracted text). Real mode uses Azure DevOps REST APIs
  (`ADO_BASE_URL`/`ADO_ORGANIZATION`/`ADO_PROJECT`/`ADO_PAT` in `backend/.env`, PAT server-side only:
  WIQL + work items, comments (`7.1-preview.4`), attachment download). Without those env vars a synthetic
  demo provider (`demoData.ts`, with generated XLSX/PPTX/PDF/MD/CSV attachments) serves the same shapes.
  Extraction (`extractText.ts`): PDF (pdfjs), XLSX (ExcelJS), PPTX (slide XML), DOCX (mammoth),
  MD/TXT/CSV/JSON as text; per-file cap `ADO_ATTACHMENT_MAX_CHARS` (default 12000), prompt context cap 60000.
  Routes: `GET /api/ado/hierarchy`, `GET /api/ado/stories/:id/design`,
  `POST /api/ado/stories/:id/generate-questionnaire` (all FDE-only). Assessments can carry
  `adoStoryId/adoStoryTitle/adoSource` for traceability.
- Voice mode (SME only, optional): Gemini Live speech-to-speech via a backend WebSocket bridge
  (`backend/src/voice/geminiBridge.ts`, browser ↔ bridge ↔ Gemini; key in `backend/.env` only as
  `GEMINI_API_KEY`, model `GEMINI_LIVE_MODEL` default `gemini-3.8-live`). Session state and tools live in
  `backend/src/voice/sessionService.ts` (`get_current_question`, `search_question_context`,
  `record_answer` — confirmed answers only, server-validated — `complete_questionnaire`);
  sessions/transcripts/draft answers persist in the `voice_sessions` SQLite table (no raw audio stored).
  Endpoints: `POST /api/voice/sessions` (SME, mints a 60s one-time ticket), `GET /api/voice/sessions/:id`,
  `POST /api/voice/sessions/:id/end`; socket at `GET /api/voice/live?ticket=...` (upgrade).
  Frontend: `VoiceInterviewDialog` + AudioWorklet PCM16 capture (`public/audio-worklet/`). Without a key the
  API returns 503 and the typed form remains the fallback.
- Teams facilitator summaries (FDE only): `backend/src/teams/` pulls only the AI-generated meeting
  notes + action items via the Meeting AI Insights API (`GET /copilot/users/{organizer}/onlineMeetings/{id}/aiInsights`),
  never chat or documents. App-only Graph auth from env (`MS_GRAPH_TENANT_ID/CLIENT_ID/CLIENT_SECRET` +
  `TEAMS_ORGANIZER_USER_ID`, admin-consented, server-side only); demo provider until configured.
  Prerequisites: scheduled meeting + transcription/recording on + Microsoft 365 Copilot licence for the
  organiser; insights appear after the call (up to ~4h); the API does not support channel meetings.
  Endpoints: `GET /api/teams/meetings`, `GET /api/teams/meetings/:id/insights`,
  `POST /api/teams/meetings/:id/generate-questionnaire` (fetch-on-demand; summary becomes AI context like ADO).
  Assessments can carry `teamsMeetingId/teamsMeetingTitle/teamsSource` for traceability.
  Tables: users, assessments, questions, submissions, answers. Prepared statements only.
- Auth: bcrypt password hashes, JWT bearer tokens (8h), `requireRole('fde' | 'sme')` guards.
  Iteration-1 seeded demo users (replace before real use): `fde@demo.local` / `Fde@123` (FDE),
  `sme@demo.local` and `sme2@demo.local` / `Sme@123` (SME), plus one seeded published questionnaire.
- Validation with zod at every boundary; same generic login error for unknown email/wrong password.
  No secrets in code (environment variables only).
- Commands (in `backend/`): `npm run dev`, `npm run format`, `npm run lint`, `npm run typecheck`, `npm run build`.

Docker (separate containers):
- Backend: `docker build -t project1-backend:latest .` (in `backend/`), then
  `docker run -d --name project1-backend --restart unless-stopped -p 4000:4000 -v project1-backend-data:/app/data --env-file backend/.env --env-file .env project1-backend:latest`
  — API at http://localhost:4000/health. The named volume keeps the SQLite database across container recreation.
- Frontend: rebuild as before; it calls the API at `VITE_API_BASE_URL` (default http://localhost:4000) —
  app at http://localhost:5173/. Login portals: `/login` (choose FDE or SME) → `/fde` or `/sme` dashboards.

## Both
- Indent/formatting as prescribed by each folder's formatter above.
- Descriptive names, concise comments only where intent is not obvious.
- Keep changes small and consistent with surrounding code.
