# CareVisit: caregiver visit app

A portfolio project. A home care aide checks in at the client's door by GPS, speaks the visit note in their own language, and checks out. The office sees a verified visit with a clean English note, and anything worrying is flagged.

It covers two real needs of US home care agencies:
1. **Electronic Visit Verification (EVV).** Under the 21st Century Cures Act, Medicaid personal care (since Jan 2020) and home health (since Jan 2023) visits must be verified electronically. Each record must hold six data points: service type, client, date, location, caregiver, and start and end time.
2. **Voice care notes in the caregiver's language.** About a third of US home care workers are immigrants. The caregiver speaks a short note in Tamil, Hindi, Spanish or Tagalog, and the app produces a structured English note with any change in condition flagged.

The full product spec is below in this file.

Other files to read when they matter:
- `carevisit-plan.md`: the step-by-step plan, costs and every decision. **Where it differs from this file, the plan wins.**
- `carevisit-mobile.html`, `carevisit-dashboard.html`, `carevisit-reports.html` (the Visits and Reports pages) and `carevisit-ui.html` (sign-in, inputs, buttons and layouts): the approved designs. Build the screens to match them.
- `docs/research.md`: private background research, never committed. Treat it as research, not as the spec. Do not name the company it covers in the code, UI, README or commits.

## Users
- **Caregiver** on an Android or iOS phone (Expo app).
- **Coordinator** at the agency office on a laptop (web dashboard).

## Stack
- **Monorepo:** pnpm workspaces, Node 24, TypeScript 6. Shared versions live in the `catalog` in `pnpm-workspace.yaml`.
  - `apps/api`: Express + TypeScript, Zod for validation, Prisma for data access, pg-boss for the voice note jobs (it uses Postgres, so no Redis). No Socket.IO for now.
  - `apps/web`: React + TypeScript (Vite), Tailwind, TanStack Query, React Router, Leaflet (OpenStreetMap tiles, no API key).
  - `apps/mobile`: React Native with Expo (managed workflow) + TypeScript, Expo Router, Expo Location, expo-audio, TanStack Query.
  - `packages/shared`: Zod schemas and types shared by all three apps, plus the approved colours and door palettes.
- **Database:** Postgres 16 with PostGIS, run locally with Docker Compose (`postgis/postgis` image). JSONB for structured note fields.
- **Voice and AI:** speech to text through `TRANSCRIBE_PROVIDER=fake|elevenlabs|groq` (use `elevenlabs` for real voices: Groq's Whisper cannot write everyday Tamil); the note through `NOTE_PROVIDER=fake|groq`. Both sit behind interfaces, so local work needs no keys.
- **Online (step 13):** one AWS Lightsail server for the API and worker, Supabase Postgres, S3 for audio, Netlify for the dashboard, GitHub Actions, EAS Android build.
- Prisma 7 is in use (stay on 7; version 8 is not stable yet). Its client is generated into `apps/api/src/generated` on install.

## Commands (keep this section up to date)
- `pnpm install`
- `pnpm db:up` / `pnpm db:down`: start and stop Postgres + PostGIS in Docker. Data is kept.
- `pnpm dev:api` (port 4000), `pnpm dev:web` (port 5173), `pnpm dev:mobile` (port 8081)
- `pnpm test`, `pnpm lint`, `pnpm typecheck`, `pnpm format`
- `pnpm db:migrate` (new tables, keeps data), `pnpm db:seed` (demo data, only when empty), `pnpm db:reset` (removes all data and fills it again)
- New migration: change `apps/api/prisma/schema.prisma`, then run `pnpm --filter @carevisit/api exec prisma migrate dev --create-only` and read the SQL before applying it. The first migration also holds hand-written checks that `schema.prisma` cannot show.

## Rules
- **The server decides.** The fence check, lateness and visit status are computed on the server. Never trust a verdict sent by the phone. The phone sends raw lat, lng, GPS accuracy and device time only.
- **Geofence with PostGIS.** Store lat and lng as plain `Float` columns in Prisma. Compute distance and the fence check in SQL with `ST_DWithin` and `ST_Distance` on `geography` points built from `ST_MakePoint(lng, lat)` (longitude first). Use `prisma.$queryRaw` with tagged templates, never string concatenation.
- **Everything is audited.** Any change a coordinator makes to a visit or event writes an `audit_log` row with before, after, who, why and when.
- **Validate at the edge.** Every API input goes through a Zod schema from `packages/shared`.
- **Multi-tenant from day one.** Every table has `agency_id`, and every query filters by the agency of the signed-in user.
- **Time.** Store all timestamps in UTC (`timestamptz`). Each agency has an IANA time zone for display. Record both device time and server time on events.
- **Sign-in.** Routes use `requireUser`, then `requireRole`. The token holds only the user ID; role and agency are read from the database each time. Scope visit queries with `visitsFor(user)`; someone else's visit answers 404. Both apps call the API only through `createApiClient` in `packages/shared`.
- **Demo entry.** `POST /auth/demo` opens the made-up agency without a password. It works only when `DEMO_SIGN_IN` is on, and only for the demo office account.
- **Visit status when reading.** Send visits through `toSummary`, which works the status out fresh with `visitStatus`. Do not send the stored status. The office board and the visit answer use `toBoardVisit`, which also adds open problems, including a check-out missing 30 minutes after the planned end.
- **Check-in and check-out.** Both go through `checkVisit` in `apps/api/src/visits/check.ts`, which locks the visit. Check-in opens 60 minutes before the planned start and closes at the planned end (`checkInWindow` in `packages/shared`). Sending the same check again returns the saved one. On the phone, `useCheck` runs the steps and `CheckSheet` shows them. Read the location only during a check. A reason is sent with the position it was asked about, not a new one.
- **Map on the phone.** The check-in and check-out panel shows one real map (`AreaMap`, laid out by `fitMap` in `packages/shared`) from "Finding you" to "Checked in". It uses OpenStreetMap tiles, so keep the credit visible and load only the tiles on screen. Load them with `useMapTiles`, never straight from `Image`: on Android that does not send the app's own User-Agent, and the map is blocked. The drawing (`AerialView`) is the backup.
- **Dashboard board.** `TodayPage` shows `Timeline` or `BoardMap` (Leaflet, loaded only when opened). The words and rules are in `apps/web/src/lib/board.ts`, with tests. Any page opens the shared `VisitPanel` with `useOpenVisit`, which keeps the visit in the page address. Use `say` for short messages.
- **Reviewing a visit.** `GET /review` lists every visit with an open problem, and every visit whose note has new concerns, on any day. `approveVisit` in `apps/api/src/visits/review.ts` settles all of a visit's problems at once, always with a reason, and writes the audit row. The office sends the problems it saw; if there are others by now, the answer is 409 and nothing is saved. Corrected times change `visits` only, never `visit_events`. On the dashboard, the words are in `apps/web/src/lib/review.ts`, with tests, and typed clock times go through `nearestTime`, which works across midnight.
- **Care tasks.** Only the visit's own caregiver can tick a task, and only between check-in and check-out. The check is part of the database update.
- **Voice notes.** The code is in `apps/api/src/notes`. A recording goes through our API, never straight to a service. `addNote` keeps it and adds the job in the same transaction; `processNote` turns it into a draft in the background. Add a service by writing one `Transcriber` or `NoteWriter` (`services.ts`) and naming it in `index.ts`; nothing else may know which one is used. Everything the AI returns goes through `checkNote`: the exact form, and each quote must really be in the transcript. Worries stay in `suggested_concerns` until the caregiver confirms; only then do they become `concerns`. The office never gets a draft: `toOfficeNote` in `visits/detail.ts` only says that there is one. With Groq, one model translates and another fills in the form; after changing a prompt, test with everyday Tamil, above all sentences with "not". Never log what was said. On the phone, `useVoiceNote` runs the steps and `VoiceNoteSheet` shows them; record only while the panel is open.
- **Changing and saving a note.** Both are in `apps/api/src/notes/notes.ts`, lock the visit, and are only for the visit's own caregiver and its newest note. New words in the caregiver's language go to `changedNote` and back to the AI, so the English always matches. New English is kept as typed in `changedEnglish`, and the AI only makes the fields and concerns match it. The phone shows the English title and highlight the office will get, so keep both the same as on the dashboard. The `transcript` and the recording never change. The phone sends the `revision` it showed; another version answers 409. `confirmNote` makes the concerns, except the ones the caregiver took off (kept as `leftOut` in `suggested_concerns`). A confirmed note can never be changed. On the phone: `useNoteReview` and `NoteReview`. On the dashboard: `NoteSection` and `RecordingPlayer`.
- **Concerns.** `seeConcerns` in `apps/api/src/notes/concerns.ts` marks all concerns of a note as seen at once, with an optional next step, and writes the audit row. It cannot be undone, and a second person gets 409. A concern never changes a visit's status. On the dashboard, concerns are the second list of `ReviewPage` (`ConcernReview`), and the visit panel links to it.
- **Visits and reports.** `VisitsPage` shows a week as a grid or a day as a list. `ReportsPage` has Overview, Hours and Visit records. The code is in `apps/api/src/reports`, only for the office. Every report and file starts with `findReportVisits`, which takes the days and an optional client and caregiver and works out each visit's outcome, so all numbers agree. `listRecords` and `getHours` give both the page and its files. A visit with an open problem is held back from records and hours. `issues` also holds what the office has settled; `problems` only what is still open. A visit belongs to the day it was planned to start, where the agency is. Count hours with `minutesWorked` and add them with `sumHours`, so they match the clock times shown. A list or file covers 31 days at most. Build files with `toCsv`, which keeps a spreadsheet from running text as a formula. Never put care notes in a file. On the dashboard, the days come from `useDays` and the people from `usePeople`; both stay in the page address, and `keepChoices` carries them between the two pages. Build such a page with `Page` and `PageContent`: only the content scrolls. The words are in `lib/visit-list.ts` and `lib/report.ts`, with tests. `PersonPanel` shows one client or caregiver; open it with `useOpenPerson`.
- **Phone words.** Every word on the phone comes from `apps/mobile/src/i18n/strings.ts`, in all three languages. Use the app's own `Text` component, which picks the right font. Task names are translated by key; a task without a translation shows the office's own words.
- **Roles.** Two roles: `caregiver` (sees only their own visits) and `coordinator` (sees the whole agency). JWT auth.
- **Made-up data only.** No real people and no real health information. Demo client addresses come from `DEMO_HOME_LAT` and `DEMO_HOME_LNG` in `.env`, which is never committed.
- **No compliance claims.** Do not claim HIPAA compliance anywhere in the code, README or UI. Describe the audit trail and role-based access instead.
- **Own code only.** Write everything fresh for this project. Do not copy code from any employer's codebase.
- **AI suggests, the caregiver confirms.** Nothing from the AI is final until the caregiver confirms. Keep the original audio and transcript.
- Keep secrets in `.env` files, never in git. Provide `.env.example` files.

## Design
- White background, Instrument Sans (with Anek Tamil and Anek Devanagari on the phone). Plain, short words.
- Colours come from `packages/shared/src/theme.ts`. Use the brand colour `#5b5bff` only for main buttons, selected items, the recorder, the location dot, the tick of a saved check and the main bars in reports (visits on time, hours worked, records ready).
- A client is a photo, or initials when there is none, in a square with round corners (`ClientPicture` in each app). A caregiver is the same in a circle (`Avatar`). Colours behind the initials come from `tintFor(id)`. Never store or guess a person's skin, hair or clothes.
- The front door is for the logo, the sign-in screen, the large picture on the phone and the top of a client's side panel on the dashboard, with the client's picture in front (`ClientTop`; caregivers get `CaregiverTop`; on the phone, `LargeClientPicture` right below the door). It is open while the caregiver is there. Its colours come from `doorPaletteFor(clientId)` and the number from the address. Do not use it as a client's picture in a list.
- The database keeps only a file name such as `/clients/robert-johnson.jpg`. The files are in `apps/api/photos`, the API serves them to anyone at `/photos`, and both apps load them with `api.photoUrl`. Use only free stock photos, credit them in the README, and never put photos in an export file.
- Use the shared parts before making new ones: `Button`, `Field` and `House` in each app's `src/components`. The sign-in house is drawn once, in `packages/shared/src/house.ts`, and the client's door once, in `packages/shared/src/door-scene.ts` (`FrontDoor` on the phone).
- On the dashboard, take a visit's status from `lookOf` (cards, counts and panel must agree) and show it with `StatusBadge`, whose shapes differ as well as the colours. `WithStatus` puts the badge on a picture.
- Phone: three tabs (Today, Schedule, You), one screen per visit, and panels that slide up from the bottom.
- Dashboard: four pages (Today, Needs review, Visits, Reports) and one visit panel shared by all of them.
- Few icons, no emojis, few animations, and respect reduced-motion settings.
- The phone app is in English, Tamil and Hindi. The dashboard is in English.

## Code style
- TypeScript strict mode everywhere. No `any`.
- Small, focused modules. Routes call services; services call Prisma.
- Tests with Vitest for the API (fence logic and status rules first). Use a separate test database.
- Commit in small steps with clear messages.

---

# Product spec

## The pitch
A home care aide checks in at the client's door by GPS, speaks the visit note in their own language, and checks out. The office sees a verified visit with a clean English note, and anything worrying is flagged.

## Screens

### Caregiver app (React Native, Expo)
1. **Sign in:** email and password (seeded demo accounts). The front door opens when it works.
2. **Today:** the day's visits with time, client, address and status.
3. **Check in:** sends GPS position, accuracy and device time. The server works out the distance from the client's address. If the caregiver is outside the fence or more than 10 minutes late, the app asks for a reason (reason codes plus an optional comment).
4. **Tasks:** the client's care tasks to tick (bath, meal, walk, medication reminder).
5. **Voice note:** tap or hold to record up to 60 seconds in the caregiver's language.
6. **Review:** the note in the caregiver's own language first, then the English note and the original words. The caregiver can edit anything, then confirms.
7. **Check out:** the same GPS check, then a visit summary.

### Office dashboard (React web)
1. **Live board:** map plus list for a chosen date, with statuses scheduled, in progress, late, missed, done and exception. The page asks for fresh data every 10 seconds.
2. **Exceptions queue:** outside the fence, late, weak GPS, or no check-out. The coordinator approves or corrects with a reason, and every change is logged.
3. **Visit detail:** the six EVV data points, ticked tasks, the note in English and the original language, the audio and the edit history.
4. **Concerns from notes:** changes in condition flagged from notes (eating less, a fall, confusion, pain), as the second list on Needs review. One row for each note, with "Mark as seen" and an optional next step.
5. **Visits:** a week as a grid (a row for each client or caregiver) or one day as a list, with filters for client, caregiver and status.
6. **Reports:** an overview (how many visits happened, what went wrong, who got less care than planned), planned and worked hours per caregiver for payroll, and EVV records as CSV or JSON in an aggregator-style layout. All for a day or a week, and for one client or caregiver.

## Visit status rules (server)
- `scheduled`: before start, no check-in.
- `late`: no check-in and now is more than 10 minutes past the scheduled start.
- `missed`: no check-in and now is more than 60 minutes past the scheduled start, or the scheduled end has passed.
- `in_progress`: checked in, not checked out.
- `done`: checked in and out, with no open exception.
- `exception`: any open exception on the visit (outside fence, late check-in, weak GPS accuracy over 100 m, missing check-out 30 minutes after scheduled end).
- An open exception during a visit keeps it `in_progress` with a warning; it becomes `exception` at check-out.
- When a coordinator resolves an exception, the status is worked out again from the rules above and an audit row is written.
- Status is worked out each time visits are read (late, missed and missing check-out), so no job runs every minute.

## Data model (Postgres)
Every table also has `agency_id`, including those that do not list it below.
- **agencies:** id, name, time_zone (IANA).
- **users:** id, agency_id, email, password_hash, role (`caregiver` | `coordinator`), caregiver_id (nullable).
- **clients:** id, agency_id, name, address, lat, lng, fence_radius_m (default 150), service_types (text[]), care_tasks (JSONB list), good_to_know (nullable), photo (nullable).
- **caregivers:** id, agency_id, name, phone, preferred_language (`ta-IN`, `hi-IN`, `es-US`, `tl-PH`, `en-US`), photo (nullable).
- **visits:** id, agency_id, client_id, caregiver_id, service_type, scheduled_start, scheduled_end, status, checked_in_at, checked_out_at.
- **visit_events:** id, visit_id, type (`check_in` | `check_out`), lat, lng, accuracy_m, distance_m, inside_fence, device_time, server_time, reason_code, reason_comment.
- **visit_tasks:** id, visit_id, task_key, label, done, done_at.
- **exceptions:** id, visit_id, type, status (`open` | `resolved`), created_at, resolved_by, resolved_at, resolution_note.
- **care_notes:** id, visit_id, audio_key, language, progress (`waiting` | `working` | `ready` | `failed`), problem (`no_speech` | `service`), transcript, fields (JSONB), english_note, change_in_condition (bool), suggested_concerns (JSONB), model, local_note, changed_note (nullable), changed_english (nullable), revision, status (`draft` | `confirmed`), confirmed_by, confirmed_at.
- **concerns:** id, agency_id, visit_id, note_id, type, summary, quote, english_text (nullable), status (`open` | `acknowledged`), acknowledged_by, acknowledged_at, follow_up.
- **audit_log:** id, agency_id, entity, entity_id, action, before (JSONB), after (JSONB), actor_id, reason, created_at.

## API (Node, REST, JSON)
- `POST /auth/login`, `GET /me`
- `GET /caregiver/visits?date=` (caregiver's own visits)
- `GET /visits/:id`
- `POST /visits/:id/check-in` and `POST /visits/:id/check-out`: body `{ lat, lng, accuracyM, deviceTime, reasonCode?, reasonComment? }`. The server checks the fence with PostGIS `ST_DWithin` and never trusts the phone's verdict. Returns the event, the distance, whether it was inside the fence, and whether a reason is needed (HTTP 422 with `reasonRequired: true` if a reason is missing).
- `PATCH /visits/:id/tasks/:taskId`
- `GET /board?date=` (coordinator), `GET /review` (`visits` with a problem and `concerns` nobody has seen), `POST /visits/:id/approve` with `{ reason, problems, checkedInAt?, checkedOutAt? }` for corrected times
- `GET /visits/:id/audit`: check-ins, check-outs, the saved note, concerns seen and office changes, oldest first
- Notes (caregiver only): `POST /visits/:id/notes` (the recording itself as the body), `GET /visits/:id/note` (the newest one, asked again while it is being written), `POST /notes/:id/retry`, `PATCH /notes/:id` with `{ revision, localNote }` or `{ revision, englishNote }`, `POST /notes/:id/confirm` with `{ revision, leaveOut }`
- `GET /notes/:id/audio` (coordinator): the recording of a confirmed note
- `POST /notes/:id/seen` (coordinator) with `{ nextStep }`: marks the note's concerns as seen
- `GET /visits?from=&to=` (coordinator): every visit between two days, with everything that went wrong
- `GET /people` (coordinator): clients and caregivers for the filters; `GET /clients/:id?week=` and `GET /caregivers/:id?week=`: one person's week, last four weeks, and for a client the latest saved notes
- Reports (coordinator), all with `from`, `to` and an optional `clientId` and `caregiverId`: `GET /overview`, `GET /hours` and `GET /records` for the page; `GET /exports/evv` (with `format=csv|json`) and `GET /exports/hours` (CSV) for the files
- Live updates: the dashboard asks `GET /board` again every 10 seconds. Socket.IO may come later.

## How the AI note works
1. The app records audio on the phone with expo-audio and sends it to the API, which keeps it (a private folder locally, S3 online) and adds a job.
2. Scribe v3 from ElevenLabs turns it into text. The language comes from the caregiver's profile. It covers all five languages.
3. The AI provider turns the transcript into a fixed JSON shape: meals, mobility, bathing, mood, medicines_seen_taken, pain, concerns (each with the caregiver's own words quoted), change_in_condition (yes or no, and why), english_note, and the same note in the caregiver's language. Zod validates the shape, with one retry on a bad result.
4. Prompt rules: use only what was said, leave unknown fields empty, quote the caregiver's words for each concern, and never suggest a diagnosis.
5. Nothing is final until the caregiver confirms. The original audio and transcript stay for the audit trail.
6. For local development, put the transcription and AI calls behind interfaces with a fake implementation, so the flow works without AWS or API keys.

## Demo data
One made-up agency ("Sunrise Home Care"), 2 coordinators, 8 caregivers with a mix of preferred languages, 20 clients and about 40 visits across today and tomorrow, plus finished visits on the 27 days before, some of them late, short, missed or away, so the reports have something (`pastDays`). Place 3 demo clients within a few hundred metres of `DEMO_HOME_LAT`/`DEMO_HOME_LNG` from `.env` so a real check-in can be filmed on a phone. Put the rest around a made-up US-looking spread, or near the same point. Seed visits relative to "now" so the board always has scheduled, late, in progress and done visits.

## Demo video (about 2 minutes)
1. The problem in 15 seconds: agencies must prove every Medicaid home visit, and aides often write notes afterwards in a second language.
2. Walk to a demo client's spot and check in; the board turns green live.
3. Record a short note in Tamil; the English fields fill in and "pain in the leg" is flagged.
4. Check in at the wrong place; it lands in exceptions, the office approves it with a reason, and the history shows the change.
5. The export shows all six EVV data points.

## Guardrails
- Made-up people only, no real health information.
- Don't claim HIPAA compliance; describe the audit trail and role-based access instead.
- The AI suggests and the caregiver confirms.
- Faked GPS is a known limit; the server records accuracy and flags weak readings.
- Real EVV also sends data to state aggregators (such as Sandata or HHAeXchange); this project mocks that with an export.

## Deliverables
- Working phone app, web dashboard and API, all running locally with one setup guide.
- Deployed online, with the web dashboard and API reachable from a public link.
- An Android build anyone can install from a link (EAS).
- GitHub Actions running lint, typecheck and tests on every push.
- A README with what it is, an architecture diagram, setup steps, demo logins and screenshots.
