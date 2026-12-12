# CareVisit

A home care aide checks in at the client's door by GPS, speaks the visit note in their own language, and checks out. The office sees a verified visit with a clean English note, and anything worrying is flagged.

This is a portfolio project. All people, addresses and visits are made up.

**Status:** the base setup is done. The apps start and connect to each other; visits come next.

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
5. Start each app in its own terminal:

| Command           | Opens                                                     |
| ----------------- | --------------------------------------------------------- |
| `pnpm dev:api`    | http://localhost:4000/health                              |
| `pnpm dev:web`    | http://localhost:5173                                     |
| `pnpm dev:mobile` | A QR code for Expo Go, or press `w` for a browser version |

The Today page in both apps shows whether the API and database are connected.

**Phone can't connect?** The phone and computer must be on the same Wi-Fi, and Windows Firewall must allow Node on ports 4000 and 8081.

## Checks

`pnpm lint`, `pnpm typecheck` and `pnpm test`. GitHub Actions runs the same checks on every push to `main` and every pull request.
