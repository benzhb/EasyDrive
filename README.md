# EasyDrive

> Make space for what matters.

EasyDrive is a cosmic-themed personal file manager inspired by Google Drive. It
combines a calm, space-inspired interface with secure user accounts and a
dashboard designed for organizing folders and files.

## Current features

- Account creation with password hashing
- Passport authentication and persistent sessions
- Private, owner-only user dashboards
- Nested folder creation, navigation, renaming, and deletion
- Supabase file uploads, signed downloads, renaming, deletion, and storage quotas
- Responsive EJS interface for folders, files, storage usage, and navigation
- PostgreSQL database access through Prisma

Uploaded file contents live in a private Supabase Storage bucket. Multer uses
the gitignored local `tmp/uploads/` directory only while a request is being
processed. PostgreSQL stores searchable metadata, ownership, and the virtual
folder hierarchy. Each user receives a 25 MB storage allowance.

To keep the shared service predictable, EasyDrive supports at most 40 accounts,
500 folders and 1,000 stored files per account, and 20 folder levels. Storage
deletions are queued in PostgreSQL and retried until Supabase confirms them.

## Built with

TypeScript, Express, EJS, Passport, Prisma, PostgreSQL, and bcrypt.

## Run locally

```bash
npm install
cp .env.example .env
npx prisma generate
npx prisma migrate dev
npm run dev
```

Add your local database and Supabase settings to `.env`. `SESSION_SECRET` must
contain at least 32 bytes. `APP_ORIGIN` must be the public origin with no path.
Keep `TRUST_PROXY_HOPS=0` locally; set it to the exact number of trusted reverse
proxy hops in production so secure session cookies recognize HTTPS correctly.
Then open `http://localhost:3000`.

Production deployments should apply committed migrations with
`npx prisma migrate deploy`. EasyDrive verifies at startup that the configured
Supabase bucket is private; downloads are exposed only through short-lived
signed URLs.
