# The Relationship Resume

A one-page "resume" for your love life. Anyone can write one — objective, ideal candidate, core qualities, likes,
dislikes, dealbreakers, love languages, relevant experience and references — watch it typeset live, then publish it
to a shareable link for dating profiles, bios, or matchmaking friends.

## Features

- **Landing page** (`/`) with a full example resume.
- **Builder** (`/create`) with a live, side-by-side preview, tag inputs with suggestions, ranked love languages,
  repeatable experience and reference entries, and four accent "inks".
- **Shareable resume page** (`/r/:slug`) with copy-link and print-friendly styling.
- **Private editing** (`/r/:slug/edit?key=…`) — no account needed; a secret edit key is issued on publish and
  remembered in the creator's browser.

## Tech

- [TanStack Start](https://tanstack.com/start) (React 19, file-based routing, server functions)
- Tailwind CSS 4
- MariaDB 10.11 via Drizzle ORM, sign-in via Better Auth (Google / GitHub)
- Zod for validation on both client and server
- Deployed on Render (`render.yaml`)

## Running locally

```bash
npm install
export DATABASE_URL='mysql://user:password@127.0.0.1:3306/resume'
export BETTER_AUTH_SECRET=<random string> BETTER_AUTH_URL=http://localhost:3000
export GITHUB_CLIENT_ID=… GITHUB_CLIENT_SECRET=…   # and/or GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET
npm run db:migrate
npm run dev
```

Create a new, empty MariaDB database and a database user with permission to create and modify tables and indexes.
On GoDaddy Hosted Databases, the app reads `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, and `DB_NAME` directly;
`DB_PORT` defaults to 3306. These variables take precedence over `DATABASE_URL`, and TLS is enabled by default.
Alternatively, set `DATABASE_URL` to a MySQL connection URL, URL-encoding special characters in the username and
password; TLS for URL-based connections must be enabled with `DATABASE_SSL=true`.
The host must be reachable from the Node app: `localhost` refers to the app's own server, not necessarily the
server running phpMyAdmin. For a Unix socket on the same host, set `DATABASE_SOCKET_PATH` to the socket path.
The server certificate must be trusted; if GoDaddy supplies a CA certificate, set `NODE_EXTRA_CA_CERTS` to its
file path and restart the app. For a trusted local connection without TLS, set `DATABASE_SSL=false`. Never send
database credentials over an untrusted connection without TLS.

Schema changes live in `db/schema.ts`; generate a migration with `npx drizzle-kit generate --name <change_name>`.
`npm start` applies pending migrations from `db/migrations` before the server starts. The old PostgreSQL migrations
are not applied to MariaDB, and this setup does not migrate existing PostgreSQL data. Back up the database before
deploying schema changes: MariaDB DDL can commit even if a migration later fails, so inspect and repair a failed
migration before retrying. Set `PROXY_EMAILS` (comma-separated) to give admins edit access to any resume.

To run the MariaDB integration test, apply the migrations to a separate test database and run
`TEST_DATABASE_URL='mysql://user:password@127.0.0.1:3306/resume_test' npm run test:mariadb`.

## Ideas for later

- Optional accounts so people can manage several resumes
- Photo upload
- A "Request a date" form on each resume
- Unpublish / delete from the edit screen
