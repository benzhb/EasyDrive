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

Add your local `DATABASE_URL` and a strong `SESSION_SECRET` to `.env`, then open
`http://localhost:3000`.
