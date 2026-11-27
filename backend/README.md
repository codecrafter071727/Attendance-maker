# Attendance sync backend

This Next.js service persists the mobile app's local SQLite snapshot to Neon Postgres.

## Setup

1. Copy `.env.example` to `.env.local`.
2. Set `DATABASE_URL` to the Neon connection URL and choose a long `SYNC_API_TOKEN`.
3. Run `npm install` and `npm run dev`.
4. Deploy the service, then put its public URL and the same token in `attendance-thingy/.env.local` using that app's `.env.example`.

`POST /api/sync` creates the required Neon tables automatically on the first authenticated sync. The mobile database remains the source of truth; sending a snapshot is idempotent, so repeat syncs update the same local records.

## Admin dashboard

Open `/login` to sign in with the `ADMIN_EMAIL` / `ADMIN_PASSWORD` from your env. Both are required in production; changing `ADMIN_PASSWORD` rotates the stored hash on the next login. The dashboard only renders records received through `/api/sync` and includes protected Excel-compatible `.xls` exports for attendance and students.
