# The Relationship Resume

A one-page "resume" for your love life. Anyone can write one — objective, ideal candidate, core qualities, likes,
dislikes, dealbreakers, love languages, relevant experience and references — watch it typeset live, then publish it
to a shareable link for dating profiles, bios, or matchmaking friends.

## Features

- **Landing page** (`/`) with a full example resume.
- **Builder** (`/create`) with a live, side-by-side preview, tag inputs with suggestions, ranked love languages,
  repeatable experience and reference entries, and four accent "inks".
- **Shareable resume page** (`/r/:slug`) with copy-link and print-friendly styling.
- **Account-based editing** (`/r/:slug/edit`) for the signed-in owner and authorized co-editors.

## Tech

- [TanStack Start](https://tanstack.com/start) (React 19, file-based routing, server functions)
- Tailwind CSS 4
- MySQL/MariaDB via Drizzle ORM and `mysql2`
- Zod for validation on both client and server
- Node.js server for GoDaddy hosting

## Running locally

Use Node.js 22.12 or newer and a dedicated MySQL/MariaDB database for this app. Set `DB_HOST`, `DB_USER`,
`DB_PASSWORD`, and `DB_NAME` in the Resume server environment. `DB_PORT` defaults to 3306. Set `DB_SSL=true`
when the database requires TLS with a trusted certificate. These values belong to the Resume database, not the
separate Social Match database.

```bash
npm ci
npm run db:migrate
npm run dev
```

Schema changes live in `db/schema.ts`; generate migrations with `npx drizzle-kit generate --name <change_name>`.
Migrations in `db/migrations` must be applied explicitly with `npm run db:migrate` before running the new code.
The initial MySQL migration creates new tables; it does not copy data from the old database.

For production, set `NODE_ENV=production` and the database and authentication environment variables, run the
database migration and `npm run build`, then start or restart the Node app with `npm start`. The server uses
`PORT` (default 3000). Do not put database credentials in frontend `VITE_` variables or commit them to the repo.

## Social sign-in deployment

Google and GitHub sign-in is handled by the Social Match backend. Configure
`RESUME_FRONTEND_URL=https://relationshipresume.tigerhost.domains` and a
high-entropy `RESUME_OAUTH_HANDOFF_SECRET` in the backend environment. Set the
same secret in the Relationship Resume server environment; it is used only
server-side and must not use a `VITE_` prefix. The backend creates short-lived,
single-use handoff codes and the Resume server exchanges them privately.
The existing `RESUME_INTEGRATION_SECRET` must also match between the two server
environments for Resume invites; keep that separate from the handoff secret.

The frontend API/site URLs default to
`https://smbe.tigerhost.domains` and
`https://socialmatch.tigerhost.domains`; override them at build time with
`VITE_SOCIAL_MATCH_API_URL` and `VITE_SOCIAL_MATCH_SITE_URL` if the GoDaddy
domains change. Keep the existing Google and GitHub callback URLs pointed at
the backend.

Existing identity-service accounts and their old resumes are not automatically transferred.

Identity details are self-attested, not independently verified by Google or GitHub. Members enter them on Resume;
eligible owners can send an invite to Social Match, sign in with the same provider account, and confirm their
information and Social Match policies there. Resume requires age 18; Social Match requires age 21. Under-18
submissions lock the Resume identity. Eligible members can correct their details on Resume; this invalidates
their Social Match link and outstanding invites, so they must send a new invite and confirm again.

Deploy the backend and both frontends with their matching server-side secrets and their **separate** GoDaddy
databases. Apply the Resume migration before starting its new server; verify the database connections, social
sign-in, invite confirmation and correction on the deployed sites before directing members to the flow.

## Ideas for later

- Optional accounts so people can manage several resumes
- Photo upload
- A "Request a date" form on each resume
- Unpublish / delete from the edit screen
