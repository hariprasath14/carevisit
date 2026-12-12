# CareVisit

A home care aide checks in at the client's door by GPS, speaks the visit note in their own language, and checks out. The office sees a verified visit with a clean English note, and anything worrying is flagged.

This is a portfolio project. All people, addresses and visits are made up.

**Status:** the base setup and the database are done. Sign-in comes next.

## What is inside

| Folder            | What it is                                       |
| ----------------- | ------------------------------------------------ |
| `apps/mobile`     | Phone app for caregivers (Expo, React Native)    |
| `apps/web`        | Office dashboard (React, Vite, Tailwind)         |
| `apps/api`        | API (Node, Express)                              |
| `packages/shared` | Data rules, colours and door drawings they share |
| `docker`          | Setup for the local Postgres + PostGIS database  |

## Run it on your computer

You need Node 24, pnpm and Docker Desktop (running). For a real phone, also install Expo Go.

1. Turn on pnpm, once: `corepack enable pnpm`
2. Install the packages: `pnpm install`
3. Copy `.env.example` to `.env`
4. Start the database: `pnpm db:up`
5. Create the tables and add the demo data: `pnpm db:reset`
6. Start each app in its own terminal:

| Command           | Opens                                                     |
| ----------------- | --------------------------------------------------------- |
| `pnpm dev:api`    | http://localhost:4000/health                              |
| `pnpm dev:web`    | http://localhost:5173                                     |
| `pnpm dev:mobile` | A QR code for Expo Go, or press `w` for a browser version |

The Today page in both apps shows whether the API and database are connected.

**Phone can't connect?** The phone and computer must be on the same Wi-Fi, and Windows Firewall must allow Node on ports 4000 and 8081.

## Demo data

`pnpm db:reset` empties your local database and fills it with one made-up agency, Sunrise Home Care: 2 office staff, 8 caregivers, 20 clients and 40 visits across today and tomorrow. Visit times are set around the moment you run it, so run it again whenever you want a fresh day. Run it in the daytime: close to midnight, some of today's visits fall on the day before or after.

The demo accounts are for the sign-in step, which comes next. They all use the `DEMO_PASSWORD` from your `.env`, for example `priya.raman@example.com` (caregiver) and `nina.brooks@example.com` (office).

To film a real check-in, set `DEMO_HOME_LAT` and `DEMO_HOME_LNG` in `.env` to a public place near you and reset again. Three clients are within about 300 metres of that point.

| Command           | What it does                                       |
| ----------------- | -------------------------------------------------- |
| `pnpm db:migrate` | Adds any new tables and keeps your data            |
| `pnpm db:seed`    | Adds the demo data, only if the database is empty  |
| `pnpm db:reset`   | Adds new tables, removes all data and starts again |

## Checks

`pnpm lint`, `pnpm typecheck` and `pnpm test`. The tests need the database running and use their own copy, `carevisit_test`, so your demo data is safe. GitHub Actions runs the same checks on every push to `main` and every pull request.
