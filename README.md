# Hospitalist Scheduler

A web-based scheduling app for hospitalist groups. Manage 7-on/7-off, Monday–Friday, and nocturnist shift patterns with drag-and-drop scheduling and mobile-friendly staff views.

## Features

- **Admin Dashboard** — Drag-and-drop schedule builder with weekly calendar grid
- **Staff View** — Day / Week / Month calendar views accessible on any phone or computer
- **"My Schedule" Filter** — Each hospitalist selects their name to see only their shifts
- **Calendar Export** — Download .ics files to sync shifts to Apple Calendar, Google Calendar, or Outlook
- **Extra Shift Indicators** — Gold "+" badges for off-week extra shifts
- **Dark Mode** — Automatic system preference detection with manual toggle
- **Persistent Storage** — PostgreSQL database so schedules survive restarts

## Pre-configured Rotations

- Admitting
- 8:100 Team A / B / C
- 8:200 Team D / E
- 6:100
- ED Boarders
- Nocturnist

## Tech Stack

- **Frontend**: React + TypeScript + Tailwind CSS + shadcn/ui
- **Backend**: Express.js + Node.js
- **Database**: PostgreSQL via Drizzle ORM (falls back to in-memory if no DB)
- **Build**: Vite

## Local Development

```bash
# Install dependencies
npm install

# Run without a database (in-memory, data resets on restart)
npm run dev

# Run with PostgreSQL
DATABASE_URL=postgresql://user:password@localhost:5432/scheduler npm run dev
```

The app runs at `http://localhost:5000`.

## Deploy to Railway (Recommended)

See the included **DEPLOY-GUIDE.md** for step-by-step instructions.

Quick summary:
1. Push code to GitHub
2. Create a Railway project and connect GitHub repo
3. Add a PostgreSQL plugin
4. Railway auto-detects the build and start commands
5. Push database schema: `railway run npm run db:push`
6. Share the generated URL with your team

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | Yes (production) | PostgreSQL connection string |
| `PORT` | No | Server port (Railway sets automatically, defaults to 5000) |

## Project Structure

```
├── client/               # React frontend
│   └── src/
│       ├── pages/        # Admin and Staff View pages
│       ├── components/   # UI components
│       └── lib/          # Query client, utilities
├── server/               # Express backend
│   ├── routes.ts         # API endpoints
│   ├── storage.ts        # DB + in-memory storage
│   └── db.ts             # PostgreSQL connection
├── shared/
│   └── schema.ts         # Database schema (Drizzle ORM)
└── package.json
```
