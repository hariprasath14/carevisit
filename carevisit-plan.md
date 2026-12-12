# CareVisit: project plan

Last updated: 13 December 2026

**Contents**

1. [What we are building](#1-what-we-are-building)
2. [Features](#2-features)
3. [Tech stack and cost](#3-tech-stack-and-cost)
4. [Development plan](#4-development-plan)
5. [Decisions and changes to the spec](#5-decisions-and-changes-to-the-spec)
6. [Rules to follow](#6-rules-to-follow)
7. [Still to check](#7-still-to-check)

## 1. What we are building

A home care aide checks in at the client's door by GPS, speaks the visit note in their own language, and checks out. The office sees a verified visit with a clean English note, and anything worrying is flagged.

**Users**

- **Caregiver:** uses the phone app.
- **Office coordinator:** uses the web dashboard.

### Problem 1: proving the visit happened

US agencies need electronic proof of Medicaid home visits (Electronic Visit Verification, or EVV).

- A normal visit captures all six required data points: service type, client, date, location, caregiver, and start and end time.
- A check-in at the wrong place or more than 10 minutes late needs a reason and goes to the exceptions queue.
- Check-in opens 60 minutes before the planned start and closes at the planned end.
- With no check-in, a visit becomes late after 10 minutes. It becomes missed after 60 minutes, or once its scheduled end has passed.
- The office can export the records as CSV or JSON.

### Problem 2: better care notes

Notes are often typed from memory at the end of a shift, sometimes in a second language.

- The caregiver speaks a short note in their own language.
- AI writes the English note and fills in set fields such as meals, mobility, mood and pain.
- Concerns are flagged using the caregiver's own words, never with a diagnosis.
- Nothing is final until the caregiver confirms it.

That language slows down note-taking is our assumption, not a proven fact.

### One visit, start to finish

Example: Priya, a Tamil-speaking caregiver, visits Mr. Johnson from 9:00 to 10:00.

| Time | Priya's phone | Our system | Office screen |
|---|---|---|---|
| 8:45 | Sees the visit in Today | Status is `scheduled` | Shows as scheduled |
| 8:58 | Checks in | Measures 40 m from the address, inside the 150 m fence | Turns in progress |
| 9:00–9:50 | Ticks bath, meal and walk | Saves each task with its time | Tasks appear in the visit detail |
| 9:50 | Speaks for 30 seconds in Tamil | Stores the audio; the worker transcribes it and AI drafts the note | Nothing yet |
| 9:52 | Reviews, edits and confirms | Saves the note; keeps the audio and transcript | "Pain in the leg" appears in the concerns feed |
| 10:00 | Checks out | Checks GPS again and closes the visit | Turns done |

## 2. Features

Step numbers refer to the [development plan](#4-development-plan).

### Caregiver phone app

| Feature | What it does | Step |
|---|---|---|
| App language | Choose English, Tamil or Hindi for buttons, labels, tasks and messages | 3 |
| Sign in | Opens only their own visits | 3 |
| Today's visits | Shows time, client, address and status | 4 |
| Care tasks | Tick bath, meal, walk, medication reminder | 4 |
| GPS check-in | Checks the location; asks for a reason if outside the fence or late | 5 |
| GPS check-out | Repeats the location check and shows a visit summary | 5 |
| Voice note | Records up to 60 seconds in Tamil, Hindi, Spanish, Tagalog or English | 9 |
| Review and confirm | Shows the note in the caregiver's language first, then the English note and original words, ready to edit | 10 |

### Office web dashboard

| Feature | What it does | Step |
|---|---|---|
| Sign in | Opens the whole agency's data | 3 |
| Live board | Map and timeline of the day's visits, with fresh data every 10 seconds | 7 |
| Exceptions queue | Wrong location, late, weak GPS or missing check-out; approve or correct with a reason | 8 |
| Concerns from notes | Pain, falls, confusion or eating less, with "Mark as seen" and a next step | 11 |
| Visit detail | Six EVV data points, tasks, note, audio and edit history | 12 |
| EVV export | Visit records as CSV or JSON | 12 |
| Hours for payroll | Planned and worked hours per caregiver, for a day or a week | 12 |

### Automatic

| Feature | What it does | Step |
|---|---|---|
| Visit status | Marks visits late or missed; flags a missing check-out | 5 and 7 |
| Audit history | Records who changed what, when and why | 8 |
| Speech to English note | Transcribes audio and fills in the note fields | 9 |
| Concern detection | Flags worrying changes in the caregiver's own words | 9 |

### Not included in the first version

- Sending records to real state EVV systems (the export stands in for this)
- Working offline
- Billing, payroll payments and a family portal
- Screens to add clients or caregivers, or to schedule visits (these come from demo data)

A simple "create visit" form could be added after step 12.

## 3. Tech stack and cost

All costs are estimates, at about ₹93 per US dollar. Paid AWS items include 18% GST.

### By feature

| Feature | Local | Dev server | Dev cost per month |
|---|---|---|---|
| Caregiver app | React Native + Expo, in Expo Go | Android APK from EAS | ₹0 |
| Office dashboard | React + Vite + Tailwind | Netlify | ₹0 |
| API and login | Node 24 + Express + JWT | Docker on 1 GB Lightsail | About ₹770 |
| Live board | Leaflet map; the page asks the server every 10 seconds | Same server | Included |
| Worker and queue | pg-boss | Same server, separate container | Included |
| HTTPS | Not needed | Caddy | Included |
| Database and GPS fence | Postgres 16 + PostGIS in Docker | Supabase free | ₹0 |
| Audio files | Local folder | AWS S3 | Under ₹10 |
| Speech to text | Fake or ElevenLabs | ElevenLabs free plan | ₹0 within limits |
| English note (AI) | Fake or Groq | Groq free tier | ₹0 within limits |
| Tests and deployment | Vitest | GitHub Actions | ₹0 for a public repo |

- **Local total:** ₹0, while the voice services stay within their free limits.
- **Dev total:** about ₹790 for a full month with 100 voice notes.
- Lightsail is charged by the hour until the server is **deleted**. Stopping it does not stop the charge.

### Shared tools

TypeScript, pnpm workspaces, Zod, Prisma, TanStack Query, React Router, Expo Router, Expo Location and expo-audio.

### Project structure

```text
apps/api          API and worker
apps/web          Office dashboard
apps/mobile       Caregiver app
packages/shared   Zod schemas and types used by all the apps
```

### Web addresses

- Dashboard: `carevisit.hariprasath.co.in`
- API: `carevisit-api.hariprasath.co.in`

### Transcription modes

One setting, `TRANSCRIBE_PROVIDER`, chooses the mode (`NOTE_PROVIDER` does the same for the AI that writes the note, with `fake` or `groq`):

| Mode | What happens | Use it for |
|---|---|---|
| `fake` | Returns a prepared transcript; works offline | Daily coding and automated tests |
| `elevenlabs` | Sends the recording to Scribe v3 on ElevenLabs | Real voices, locally and on the dev server |
| `groq` | Sends the recording to Whisper on Groq | Kept as a spare; not good enough for Tamil |

## 4. Development plan

Each step is tested before the next one starts. Steps 1–12 need no paid server.

| Step | What we build | Done when |
|---|---|---|
| Design (before step 1) | Style, user flows, phone and web layouts, clickable mockup | The mockup is approved |
| 1. Base setup (built 12 December 2026) | Monorepo, Docker, environment settings, linting, tests, CI | All three apps start locally |
| 2. Database (built 12 December 2026) | All tables, PostGIS, demo data | One command resets and fills the database |
| 3. Login, roles and app language (built 12 December 2026) | Caregiver and coordinator sign-in; English, Tamil and Hindi on the phone | Each role sees only its own data, and the phone app switches language |
| 4. Today's visits (built 12 December 2026) | Visit list and care task checklist | A ticked task is saved |
| 5. Check-in and check-out (done 12 December 2026, checked on a real phone) | GPS, fence check, reasons for outside or late | A phone checks in at a real location |
| 6. Visit status | No longer a step of its own: the server works out late, missed and missing check-outs each time visits are read | Covered by steps 5 and 7 |
| 7. Live board (built 12 December 2026) | Timeline, map, visit panel and a 10-second check for news | A phone check-in appears without a refresh |
| 8. Exceptions and audit (built 12 December 2026) | Approve or correct with a reason, full history | Every change shows who, what and why |
| 9. Voice note (built 12 December 2026) | Record, upload, queue, transcribe, English note | A recording becomes a draft note |
| 10. Review and confirm (built 12 December 2026) | Note in the caregiver's language, English version, original transcript, editing | Nothing is final until the caregiver confirms |
| 11. Concerns from notes (built 13 December 2026) | Flagged changes on Needs review, "Mark as seen" with a next step | "Pain in the leg" appears for the office |
| 12. Visits and reports (built 13 December 2026) | Any day or week of visits, a useful overview, hours for payroll, visit records as CSV/JSON | The export matches the visit |
| 13. Dev deployment | Lightsail, Supabase, S3, Netlify, domain | The full flow works online |
| 14. Portfolio finish | APK link, README, architecture diagram, demo video | Anyone can open and try it |

**Needs the project owner:** a real GPS check-in, Tamil test recordings, and the AWS and domain setup.

## 5. Decisions and changes to the spec

| Topic | Decision |
|---|---|
| Node version | Node 24, because Node 20 has reached end of life |
| Environments | Local and dev only; dev is also the public demo |
| Dev server | Always-on Lightsail, so there is no wake-up delay |
| Status on the board (approved 12 December 2026) | A badge on each client's picture, with the same badges beside the counts |
| Pictures of people (approved 13 December 2026) | Clients are a photo in a rounded square, caregivers a photo in a circle, and both show initials when there is no photo. Twenty doors in different colours were too hard to remember. Only free stock photos |
| Side panel (approved 13 December 2026) | The client's front door at the top as a background, their picture in front of it and the name below, as on the phone. Caregivers have a plain light purple background. Its buttons use the main colour. The phone's Today and visit screens have the same picture in front of the door |
| Live updates | The dashboard asks for fresh data every 10 seconds. Instant updates with Socket.IO can be added later without rebuilding the board |
| Visit status | Worked out on each read, so no job runs every minute |
| Queue | pg-boss, which uses our Postgres, so Redis is not needed. First used for voice notes (step 9) |
| AI for the English note | Groq free tier instead of the Claude API, kept swappable. Whisper large v3 for the text, Qwen 3.8 27B to translate it into English, and gpt-oss-120b to fill in the form. Tests on 12 December 2026 showed that gpt-oss misreads everyday Tamil ("did not fall" became "fell"), while Qwen understands it but does not keep to a form |
| Sending a recording | Through our API instead of straight to S3. A minute is about half a megabyte, and the API can check it first |
| Speech to text | ElevenLabs Scribe v3 instead of Whisper or Amazon Transcribe. On three real Tamil recordings (12 December 2026), Whisper wrote nonsense and Scribe v3 wrote what was said. The free plan covers about 4.5 hours a month, without a commercial licence; after that, $0.20 an hour |
| A made-up worry | Refused: the quoted words must be in the transcript. The AI is asked once more, then the note fails and the recording is kept |
| Recording again | Makes a new draft. The old recording is kept, and only the newest note counts |
| Changing a note | New words in the caregiver's language always get new English and a new look for worries. The English can also be changed alone: it stays as typed, and the worries are looked at again to match it. The recording and the first text stay as they were |
| A worry that is not right | The caregiver can take it off. The office is not told, but it stays on record as taken off |
| Saving a note | Can wait until after check-out. A saved note cannot be changed, and no new one can be recorded. Until then the office sees only that it is not confirmed |
| English speakers | Check the same words the office reads, because there is nothing to translate |
| Changes per note | 20 |
| Recordings per day | 30 for each caregiver |
| Open exception during a visit | Stays `in_progress` with a warning badge; becomes `exception` at check-out |
| Resolving an exception | Recomputes the status instead of always setting `done` |
| Concerns | Get their own table, for IDs and acknowledgement |
| Where the office sees concerns | A second list on Needs review, loaded with the check-in problems. One row for each note, and "Mark as seen" settles all its concerns |
| Next step for a concern | Optional. It is kept in the visit history and cannot be changed later |
| Concerns and visit status | A concern does not change the status, which is only about times and place |
| Reviewing a visit | One decision settles every problem of a visit, with a reason. It is refused if something new happened since the office opened the visit |
| Correcting a visit | The approval also accepts corrected times. What the phone recorded never changes, and the history shows both times |
| Check-out after the office closed a visit | Refused, so a late tap cannot change the time the office saved |
| `agency_id` | Added to every table |
| App language | Phone app in English, Tamil and Hindi first; the dashboard stays in English |
| Review screen | Shows the note in the caregiver's language first, with the English version below; needs one more AI output per note |
| Design style (approved) | White background; a drawn front door on the sign-in screen, the logo and the phone's large picture, where it opens at check-in; `#5B5BFF` only for main buttons, selected items, the recorder, the location dot and the main bars in reports |
| Phone app structure (approved) | Three tabs (Today, Schedule, You); one screen per visit; location, reason, recorder and note review slide up from the bottom |
| Dashboard structure (approved) | Four pages: Today (timeline or map), Needs review (check-in problems and concerns), Visits, Reports (overview, hours and visit records); one visit panel opens from Today, Needs review, Visits and the visit records report |
| Visits page (approved) | A week as a grid of clients or caregivers, or one day as a list. Arrows move by a day or a week. Filters for client, caregiver and status replace the search box |
| Reports (approved) | A day or a week, for everybody or one client or caregiver. The days and people stay the same between Visits and Reports, and the downloads follow them. The title, days and filters stay in view; only the content scrolls |
| Reports overview | Compares with the same weekdays one week earlier. "Less care than planned" counts missed visits and visits at least 15 minutes short, and leaves out visits waiting for review |
| Client and caregiver panel | Opens from a name: the week, the last four weeks, who visits most, and a client's latest saved notes. The office never sees a draft |
| Visit records | Only finished visits without an open problem. The files add planned times, GPS position and distance, and whether the office corrected a time and why. Care notes are left out because they are private. CSV has clock times where the agency is; JSON has exact UTC times |
| Hours | Shown as "5h 30m", and as a decimal in the file for payroll programs. Visits waiting for review are not counted and are marked |
| Door pictures | Drawn in code. House number comes from the address; colours and plant are picked from the client ID. No skin, hair or clothes data is collected |
| Fonts | Instrument Sans (English), Anek Tamil and Anek Devanagari (Hindi) |
| Sign-in | One token for both apps, for 12 hours, or 30 days with "Keep me signed in" on the dashboard; a demo button opens the made-up agency without a password; "Forgot password?" says to ask the agency, so no emails are sent; the server reads the role and agency on every request; 10 wrong passwords per email means a 15-minute wait |
| App and speaking language | Stored separately, so a caregiver can read in one and speak in another |

### Ready for the dev server from the start

- The same Docker images run locally and on dev.
- Database, storage, AI and web addresses come from environment variables.
- The same database migrations run in both places.
- A deployment succeeds only if the new version passes a health check.

## 6. Rules to follow

- The server decides the fence check, lateness and status; the phone sends only raw readings.
- AI suggests and the caregiver confirms. Keep the original audio and transcript.
- Every coordinator change is written to the audit log.
- Each agency sees only its own data.
- Use made-up people only, with no real health information.
- Do not claim HIPAA compliance.
- Use a public place, not a home address, for demo clients on the public site.
- Limit voice notes per user and per day, to control cost.
- Keep keys in `.env` files, never in git.
- Write all code fresh; copy nothing from an employer's codebase.

## 7. Still to check

- [ ] **AWS credits:** the Credits page shows $0. If credits arrive and cover Lightsail, use the 2 GB server with its own Postgres.
- [ ] **AWS budget alert:** set one at $1 before using a paid service. It warns but does not stop spending.
- [ ] **Groq:** confirm the free limits in the account. Their docs say 2,000 recordings and 1,000 notes a day (checked 12 December 2026).
- [ ] **Netlify:** confirm the plan supports a custom domain. If not, use Cloudflare Pages.
- [ ] **Tamil accuracy:** ElevenLabs was right on three recordings. Try 5–10 more, with other speakers and some noise.
- [ ] **ElevenLabs:** check how long the free plan keeps recordings, before anyone else uses the public demo.
- [ ] **Translations:** have a fluent reader check the Tamil and Hindi labels.
- [x] **Design approval:** phone app (`carevisit-mobile.html`) and dashboard (`carevisit-dashboard.html`) approved on 12 December 2026. `carevisit-design.html` is the old, rejected version.
- [ ] **Phone door picture (decide later):** suggested change is to replace the person and the cat with a warm hallway, as the dashboard already does. The app is built with the hallway for now, and the mockup still shows the person and the cat.
- [x] **Edited notes:** when a caregiver edits the note in their language, the English is written again before they confirm (step 10).
- [x] **Project folder:** chosen; the code is in this repository.
- [x] **Real phone:** checked in and out at a real place with Expo Go on Android (12 December 2026).
- [x] **Map at check-in and check-out:** a real OpenStreetMap map with the door, the check-in area and the caregiver, free and without a key. The drawing shows when the map cannot load.
- [x] **Map on a real phone:** loads in Expo Go on Android (12 December 2026).
