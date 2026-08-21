# EasyDrive

> Make space for what matters.

EasyDrive is a cosmic-themed personal file manager inspired by Google Drive. It
combines a calm, space-inspired interface with secure user accounts and a
dashboard designed for organizing folders and files.

## Current features

- Account creation with password hashing
- Passport authentication and persistent sessions
- Private, owner-only user dashboards
- Responsive EJS interface for folders, files, storage usage, and navigation
- PostgreSQL database access through Prisma

File uploads and folder CRUD are the next phase. Supabase Storage is planned for
the file contents, while PostgreSQL will hold searchable metadata and ownership
information. Each user will receive a 25 MB storage allowance.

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
