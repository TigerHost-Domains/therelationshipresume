# AGENTS.md

The Relationship Resume: a builder where anyone writes a dating-focused, one-page resume and shares it by link.

## Architecture

- **TanStack Start** app (`src/routes`, file-based); `server.mjs` serves the production Node build.
- A dedicated GoDaddy MariaDB database through Drizzle and `mysql2`. Schema: `db/schema.ts`, client:
  `db/index.ts`, migrations: `db/migrations/`. `npm start` applies pending migrations through `migrate.mjs`
  before starting the server; never hand-edit applied migrations or recreate the initial schema.
- Tables include `resumes`, `member_profiles`, `member_mfa`, `mfa_sessions`, and legacy Better Auth tables.
  List-like resume fields are JSON columns.

## Key files

| Path | Purpose |
| --- | --- |
| `src/lib/resume.ts` | Zod schema (`resumeInputSchema`) shared by client and server, accent palette, love languages, sample resume |
| `src/components/ResumeSheet.tsx` | The rendered resume page; used on landing, builder preview, and shared page |
| `src/components/ResumeEditor.tsx` | Builder form + live preview, used by create and edit routes |
| `src/components/SiteHeader.tsx` | Header, footer, monogram |
| `src/lib/edit-keys.ts` | localStorage map of slug → edit key |
| `src/routes/index.tsx` | Landing page |
| `src/routes/create.tsx`, `src/lib/drafts.ts` | New resume; two autosaved localStorage draft slots (`?draft=1\|2`) |
| `src/routes/r/$slug/index.tsx` | Public resume (`?published=true` shows share/edit links after publishing) |
| `src/routes/r/$slug/edit.tsx` | Edit (owner, co-editors, proxy roles) + owner's co-editor panel; `?key=` only claims legacy resumes |
| `src/routes/login.tsx` | Google/GitHub sign-in and the two-factor code screen (`?redirect=` returns the member afterwards) |
| `src/routes/verify.tsx`, `src/components/IdentityOnFile.tsx` | One-time identity check (name from provider, sworn date of birth + sex) and the locked summary |
| `src/lib/member.ts`, `src/server/members.ts`, `src/server/members.functions.ts` | Identity rules (providers, 18/21 age gates, policy version, name styles), `requireIdentity`, `getMyIdentity` / `submitIdentity` |
| `src/server/auth.ts`, `src/server/auth.functions.ts`, `src/middleware/identity.ts`, `src/lib/identity-context.tsx` | Social Match OAuth handoff, signed Resume session, server user lookup, middleware, client auth state |
| `src/routes/account.tsx`, `src/server/mfa.ts`, `src/server/mfa.functions.ts` | Account page: the member's resume links (`listMyResumes`, owned + co-edited) and optional authenticator-app (TOTP) two-factor setup/disable, code checks, 2FA browser sessions |
| `src/components/SocialMatchConnect.tsx`, `src/server/social-match.ts`, `src/lib/social-match.ts` | "Add to Social Match" button/dialog on the public resume page (and, compact, on each account-page resume row) and the server-side client that requests a Social Match Game invite for the resume |

## Non-obvious decisions

- **Ownership.** Publishing requires sign-in; `owner_id` stores the Social Match backend member id.
  Edit permission (`access()` in `resumes.functions.ts`) = owner, a co-editor (`editor_emails`, managed by the owner),
  or a member whose verified email is listed in the `PROXY_EMAILS` env var (comma-separated; they get the `proxy` role). Every edit
  server function re-checks this; the UI checks are cosmetic. Viewing stays public.
- **Legacy edit tokens.** Resumes predating accounts have no owner; the first signed-in member who opens a valid
  `?key=` edit link claims them. `edit_token` is still generated but no longer shown. `toPublic()` strips it, along with
  owner and editor fields — never return the raw row to the client.
- **Sign-in is Google or GitHub only**, via the Social Match backend. A short-lived, single-use server-to-server
  handoff uses the shared `RESUME_OAUTH_HANDOFF_SECRET`. Existing Better Auth accounts are not automatically linked.
- **Truthful identity.** `member_profiles` holds each member's name (from the provider; typed only if the provider
  shared none), sworn date of birth and sex, policy version and attestation time. Eligible members may correct
  their identity; corrections invalidate their Social Match links and outstanding invites. Under-18 answers clear
  identity fields and lock the account. Resumes never trust typed name/age: the server derives them
  from the *owner's* profile (`name_style` picks first / first + initial / full) and `toPublic()` adds sex and
  `verifiedVia`. Publishing and editing need `requireIdentity(user, 18)`; `IDENTITY_REQUIRED` → `/verify`.
- **Two-factor is ours.** `member_mfa` holds each member's TOTP secret; passing a code sets an httpOnly
  `rr_mfa` cookie backed by a hashed row in `mfa_sessions` (12h). `requireAuthMiddleware` enforces it for publishing
  and editing (`MFA_REQUIRED` error → `/login?mode=mfa`); `requireSignInMiddleware` skips it for the 2FA endpoints.
- `/create` autosaves up to two drafts in localStorage (signed in or not); publishing clears that slot.
- Slugs are `<name-slug>-<6 random chars>` so they're friendly but not guessable/enumerable.
- Design system: Fraunces (display), Instrument Sans (body), IBM Plex Mono (labels), loaded from Google Fonts in
  `__root.tsx`. Colour tokens (`paper`, `sheet`, `ink`, `rose`, `blush`, `rule`) are in `src/styles.css` `@theme`;
  `btn-primary`, `btn-ghost`, `field`, `label` are `@utility` classes. Each resume's accent is applied via the
  `--accent` CSS variable.
- **Landing page is "after hours".** `src/routes/index.tsx` uses a dark palette (`night`, `velvet`, `cream`, `smoke`,
  `gold`, `ember` tokens; `.after-hours`, `.film-grain`, `.gold-foil` classes) inspired by the companion site, The
  Social Match Game (https://socialmatch.tigerhost.domains/). `SiteHeader` / `SiteFooter` take `tone="dark"` there; the
  rest of the app stays on the light paper theme.
- **Social Match Game handshake.** The Social Match Game has no passwords and no hand-entered resume links: members
  sign in there with Google/GitHub only, and resumes arrive through an invite. `sendToSocialMatch` (the resume's owner
  only, verified and 21+, 2FA enforced) calls `createSocialMatchInvite`, which POSTs
  `{ slug, name, dateOfBirth, sex, memberId, provider, subject }` to
  `/api/integrations/relationship-resume/invites` with the `x-integration-secret: $RESUME_INTEGRATION_SECRET` header
  and gets back `{ invite, expiresAt (7 days), joinUrl }`. The dialog sends the member to `joinUrl`
  (`socialmatch.tigerhost.domains/join?invite=…`); there the same member and exact provider account must sign in,
  confirm the transferred information, and accept Social Match policies. The invite call stays server-side.
- `.no-print` hides chrome when a resume is printed.

## Conventions

- `@/` alias → `src/`. Strict TypeScript. Server functions use `.inputValidator(...)` with Zod schemas.
- Match the editorial tone in copy: resume/hiring puns, warm and witty, never cheesy.
- UI chrome (headings, buttons, links, nav, field labels, eyebrows, page titles) is Title Case (Chicago: lowercase
  a/an/the, short conjunctions and prepositions unless first/last). Body copy, hints, placeholders, errors and
  user-data strings (`LOVE_LANGUAGES`, suggestions, sample resume) stay sentence case.
- Resume field limits live in `LIMITS` (`src/lib/resume.ts`); the schema and the builder's counters both read it.
