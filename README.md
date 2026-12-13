# CareVisit

A home care aide checks in at the client's door by GPS, speaks the visit note in their own language, and checks out. The office sees a verified visit with a clean English note, and anything worrying is flagged.

This is a portfolio project. All people, addresses and visits are made up.

[![Watch the 2-minute demo](https://img.youtube.com/vi/6D0qQ40vRyk/maxresdefault.jpg)](https://youtu.be/6D0qQ40vRyk)

**[Watch the 2-minute demo on YouTube](https://youtu.be/6D0qQ40vRyk)**

## Why it matters

- **Proving the visit happened.** In the US, Medicaid home care visits must be verified electronically (the 21st Century Cures Act, for personal care since 2020 and home health since 2023). Each record needs six facts: service, client, caregiver, date, place, and start and end time. Without them an agency cannot bill the visit.
- **Notes in the caregiver's own language.** About a third of US home care workers are immigrants ([KFF, 2026](https://www.kff.org/medicaid/issue-brief/what-role-do-immigrants-play-in-the-direct-long-term-care-workforce/)). Writing a care note in a second language at the end of a visit is slow, and details get lost. Here the caregiver speaks the note in Tamil or Hindi, and the office gets clear English with any change in the client's condition flagged.

## What it does

| Caregiver phone app (English, Tamil, Hindi)                        | Office dashboard                                                             |
| ------------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| Today's visits and the week ahead                                  | A live board of every caregiver's day, as a timeline or a map                |
| Check in and out by GPS at the client's door, with a map           | Needs review: visits away from the home, late, with weak GPS or no check-out |
| A reason when away from the door or late                           | Approve or correct a visit, always with a reason and a full history          |
| Care tasks to tick during the visit                                | Concerns from notes, such as pain or a fall, to mark as seen                 |
| A spoken note, turned into a note in their language and in English | Visits by day or week, for any client or caregiver                           |
| Read, correct and confirm the note before the office sees it       | Reports: an overview, hours for payroll, and visit records as CSV or JSON    |

## Screenshots

The caregiver checks in at the door, ticks the tasks, speaks a note in Tamil, checks it, and checks out:

<p>
  <img src="media/screenshots/phone-today.jpg" width="19%" alt="Today: the next visit, with the client in front of her door" />
  <img src="media/screenshots/phone-visit.jpg" width="19%" alt="During the visit: the door is open and the tasks are ticked" />
  <img src="media/screenshots/phone-note-tamil.jpg" width="19%" alt="The spoken note in Tamil, with the pain marked for the office" />
  <img src="media/screenshots/phone-note-english.jpg" width="19%" alt="The same note in English, for the office" />
  <img src="media/screenshots/phone-check-out.jpg" width="19%" alt="Checking out at the door, on a map" />
</p>

The office sees every caregiver's day, and anything that needs a look:

![Today: every caregiver's day as a timeline, with late and missed visits](media/screenshots/dashboard-today.jpg)

![Needs review: a check-in 616 m from the client's home, on a map](media/screenshots/dashboard-review.jpg)

![A visit with its saved note in English, the flagged pain and the history](media/screenshots/dashboard-visit-note.jpg)

![Reports: what happened this week, who got less care, and who starts late](media/screenshots/dashboard-reports.jpg)

![Visit records with the six facts, ready to download as CSV or JSON](media/screenshots/dashboard-records.jpg)

## How it is built

```mermaid
flowchart LR
  phone["Caregiver phone app<br/>Expo, React Native"] -->|HTTPS| api
  web["Office dashboard<br/>React, Vite, Tailwind"] -->|HTTPS| api
  api["API<br/>Node, Express, Zod"] --> db[("Postgres + PostGIS")]
  api --> files[("Recordings")]
  api -->|adds a job| worker["Note worker<br/>pg-boss"]
  worker --> stt["Speech to text<br/>ElevenLabs Scribe"]
  worker --> llm["English note<br/>Groq"]
  worker --> db
```

- **The server decides.** The phone sends only its position, GPS accuracy and clock. The server measures the distance to the door in PostGIS and works out lateness and status, so a phone cannot mark itself on time.
- **Status is worked out when visits are read**, so late, missed and missing check-outs need no job running every minute.
- **The AI suggests, the caregiver confirms.** Every AI answer must follow a fixed form, and every worry must quote words that are really in the transcript. Nothing reaches the office until the caregiver saves it, and the recording and transcript are kept.
- **Everything is on record.** Each office change keeps who, what, when and why, with the old and new values.
- **One agency never sees another's data.** Every table carries the agency, and every query filters by the signed-in person's agency and role.
- **One set of rules for all three apps.** The phone, the dashboard and the API share the same Zod schemas from `packages/shared`.
- **Works without accounts.** Speech to text and the AI sit behind small interfaces with stand-ins, so the whole flow runs locally without keys.

**Status:** everything above works locally and is checked by 230+ automated tests on every push. Putting it online comes later.

## What is inside

| Folder            | What it is                                      |
| ----------------- | ----------------------------------------------- |
| `apps/mobile`     | Phone app for caregivers (Expo, React Native)   |
| `apps/web`        | Office dashboard (React, Vite, Tailwind)        |
| `apps/api`        | API (Node, Express)                             |
| `packages/shared` | Data rules, colours and drawings they share     |
| `docker`          | Setup for the local Postgres + PostGIS database |

## Run it on your computer

You need Node 24, pnpm and Docker Desktop (running). For a real phone, also install Expo Go.

1. Turn on pnpm, once: `corepack enable pnpm`
2. Install the packages: `pnpm install`
3. Copy `.env.example` to `.env`. After an update, copy over any new lines.
4. Start the database: `pnpm db:up`
5. Create the tables and add the demo data: `pnpm db:reset`
6. Start each app in its own terminal:

| Command           | Opens                                                     |
| ----------------- | --------------------------------------------------------- |
| `pnpm dev:api`    | http://localhost:4000/health                              |
| `pnpm dev:web`    | http://localhost:5173                                     |
| `pnpm dev:mobile` | A QR code for Expo Go, or press `w` for a browser version |

## Sign in

The demo accounts all use the `DEMO_PASSWORD` from your `.env`.

| Open          | Sign in with                                                                                             | You see                      |
| ------------- | -------------------------------------------------------------------------------------------------------- | ---------------------------- |
| The dashboard | `nina.brooks@example.com` or `karen.wells@example.com`                                                   | Every visit in the agency    |
| The phone app | `priya.raman@example.com` (Tamil), `anita.sharma@example.com` (Hindi), `david.kim@example.com` (English) | Only that caregiver's visits |

- The API checks the person's role and agency on every request. The apps never decide what someone may see.
- **Open the demo agency** on the dashboard needs no password. It only opens the made-up agency, and only when `DEMO_SIGN_IN=true` is in `.env`.
- A sign-in lasts 12 hours, or 30 days on the dashboard with **Keep me signed in**. The phone keeps it in the Keychain or Keystore, and the dashboard in the browser's local storage.
- After 10 wrong passwords for one email, that computer or phone must wait 15 minutes.
- The phone app is in English, Tamil and Hindi. Change the language on the sign-in page or the You tab.

**Phone can't connect?** The phone and computer must be on the same Wi-Fi, and Windows Firewall must allow Node on ports 4000 and 8081.

## Demo data

`pnpm db:reset` empties your local database and fills it with one made-up agency, Sunrise Home Care: 2 office staff, 8 caregivers, 20 clients, 40 visits across today and tomorrow, and about 230 finished visits from the two weeks before. Visit times are set around the moment you run it, so run it again whenever you want a fresh day. Run it in the daytime: close to midnight, some of today's visits fall on the day before or after.

To try ticking care tasks, sign in to the phone app as `anita.sharma@example.com`. Her visit with Ruth Cohen is in progress just after a reset, and tasks can only be ticked between check-in and check-out.

## The office board

The dashboard's **Today** page shows every caregiver's day as a timeline or on a map. Click a visit to see its details.

- The page asks the API for news every 10 seconds, so a check-in on the phone shows up without a refresh.
- Late and missed visits, and check-outs missing 30 minutes after the planned end, are worked out each time the board loads.
- The map uses OpenStreetMap and shows the area around `DEMO_HOME_LAT` and `DEMO_HOME_LNG`. Use a public place there before you share a screenshot.

### Reviewing problems

**Needs review** lists every visit with a problem: away from the client's home, a late check-in, a weak GPS reading or no check-out.

- The office sees what happened on a map or against the planned times, then approves the visit or corrects its times. A reason is always needed.
- Each visit keeps its history: who changed what, when and why, with the old and new times. History rows cannot be changed or deleted, and the phone's own record stays as it was.
- If something new happens while someone is looking at a visit, the approval is refused and they are asked to look again.
- Below the problems are the concerns from saved notes, such as pain or eating less. The office marks them as seen and can add a next step, which stays in the visit history.

### Finding visits and making reports

**Visits** shows a week as a grid, with a row for each client or caregiver, or one day as a list. Filter by client, caregiver or status. Click a name to see that person's week, last four weeks and, for a client, the latest notes.

**Reports** covers a day or a week, for everybody or for one client or caregiver. It has three parts:

- **Overview:** how many visits happened, what went wrong, which clients got less care than planned and who starts late.
- **Hours:** planned and worked hours of each caregiver with the visits behind them, and a CSV for payroll.
- **Visit records:** finished visits with the six facts each record needs (service, client, caregiver, date, place, start and end time). Download them as CSV or JSON. The files also hold the planned times, the GPS readings and any correction by the office with its reason. Care notes are left out.

A visit with an open problem is held back from the records and the hours until the office has reviewed it. Real agencies send these records to a state system. This project stops at the file.

### Photos

The caregivers and clients are made up. Six of them have a free stock photo, only for show: the people in the photos have nothing to do with this project. The photo beside Priya Raman is by [Ravibabu nannam on Pexels](https://www.pexels.com/photo/portrait-of-a-woman-in-traditional-attire-31521632/), and the one beside David Kim is by [Yogendra Singh on Pexels](https://www.pexels.com/photo/man-in-blue-and-red-zip-up-hoodie-4662564/). The photos of Helen Carter, [Robert Johnson](https://www.pexels.com/photo/group-of-elderly-people-enjoying-outdoors-gathering-32312721/) and [George Miller](https://www.pexels.com/photo/elderly-man-smiling-indoors-in-jankmajtis-40096070/) are by Zsolt Bodnár on Pexels. The photo of Walter Hughes is by Kampus Production on Pexels. Everyone else shows initials.

## Check in and check out

The phone sends its position, the GPS accuracy and its own clock. The server measures the distance to the client's door with PostGIS and decides.

- Check-in opens 60 minutes before the planned start and closes at the planned end.
- More than 150 metres from the door, or more than 10 minutes late, the app asks for a reason. The visit is then marked for the office to review. The distance can be set for each client.
- A GPS reading with an accuracy worse than 100 metres is also marked for the office.
- The phone reads its position only during a check-in or check-out, never in the background. It takes a good reading at once, and a less exact one after a few seconds.
- A map shows the door, the check-in area and where the caregiver is. The map comes from [OpenStreetMap](https://www.openstreetmap.org/copyright), whose servers then see roughly which area is viewed.
- A phone can be made to report a false position. That is a known limit.

To try a real check-in on a phone:

1. Set `DEMO_HOME_LAT` and `DEMO_HOME_LNG` in `.env` to a public place near you, then run `pnpm db:reset`. These values stay on your computer.
2. Open the phone app in Expo Go and sign in as `priya.raman@example.com`.
3. Go to that place and check in with Helen Carter. Her visit starts soon after the reset, so reset shortly before you go.
4. To see the question about the distance, try it from more than 150 metres away.

Both the phone and the API must still reach each other there, so stay on the same Wi-Fi or use the phone's hotspot for the computer.

## Voice notes

During a visit the caregiver taps **Record a note** and speaks for up to a minute in their own language. The server turns the recording into text, then into a short note in their language and in English, with any worry marked.

- The AI may only use what was said. The server checks its answer: it must follow a fixed form, and every worry must quote words that are really in the text.
- The AI can still misunderstand, above all everyday speech, so the caregiver reads the note in their own language first.
- The caregiver can change the note, take off a worry that is not right, and then save it. New words get new English. The English can also be changed alone. Either way the app looks for worries again, and the caregiver checks the result.
- Until it is saved, the office sees only that a note is not confirmed yet. After that it gets the note, the original words and the recording, and nobody can change them.
- The work runs in the background and is tried again if a service does not answer. If it still fails, the recording is kept and the caregiver can try again.
- Without a connection, the recording waits on the phone while the app is open.
- Recordings are kept in `storage/audio`, which is never committed. `pnpm db:reset` does not remove them, so delete that folder yourself if you recorded your own voice.

It works without any account: by default a stand-in returns a prepared note, whatever you say. To use your real voice:

1. Make two free keys: one at [elevenlabs.io](https://elevenlabs.io), which turns speech into text, and one at [console.groq.com](https://console.groq.com), which writes the note.
2. In `.env`, set `ELEVENLABS_API_KEY` and `GROQ_API_KEY`, then `TRANSCRIBE_PROVIDER=elevenlabs` and `NOTE_PROVIDER=groq`.
3. Start the API again.

Your recordings are then sent to ElevenLabs and their text to Groq, so use made-up details only. To try it, sign in to the phone app as `anita.sharma@example.com` (Hindi) just after a reset and open her visit with Ruth Cohen.

## Database commands

| Command           | What it does                                       |
| ----------------- | -------------------------------------------------- |
| `pnpm db:migrate` | Adds any new tables and keeps your data            |
| `pnpm db:seed`    | Adds the demo data, only if the database is empty  |
| `pnpm db:reset`   | Adds new tables, removes all data and starts again |

## Checks

`pnpm lint`, `pnpm typecheck` and `pnpm test`. The tests need the database running and use their own copy, `carevisit_test`, so your demo data is safe. GitHub Actions runs the same checks on every push to `main` and every pull request.
