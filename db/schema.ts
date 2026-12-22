import { sql } from 'drizzle-orm'
import { boolean, customType, date, datetime, index, int, mysqlTable, text, varchar } from 'drizzle-orm/mysql-core'

export type ExperienceEntry = {
  role: string
  place: string
  years: string
  description: string
}

export type ReferenceEntry = {
  name: string
  relation: string
  quote: string
}

const utf8Text = (name = '') => text(name).charSet('utf8mb4').collate('utf8mb4_bin')
const key = (name = '') => varchar(name, { length: 255 }).charSet('utf8mb4').collate('utf8mb4_bin')
const utcNow = sql`(utc_timestamp(3))`
const jsonArray = <T>(name = '') =>
  customType<{ data: T[]; driverData: string; driverOutput: string | T[] }>({
    dataType: () => 'json',
    toDriver: (value) => JSON.stringify(value),
    fromDriver: (value) => (typeof value === 'string' ? JSON.parse(value) : value),
  })(name).notNull().default(sql`('[]')`)

export const resumes = mysqlTable('resumes', {
  id: int().autoincrement().primaryKey(),
  slug: key().notNull().unique(),
  editToken: utf8Text('edit_token').notNull(),
  // Netlify Identity user id of the member who owns this resume. Null for resumes made before accounts existed;
  // those are claimed by the first signed-in member who opens a valid private edit link.
  ownerId: key('owner_id'),
  // Lower-cased emails of members the owner has invited to co-edit.
  editorEmails: jsonArray<string>('editor_emails'),
  name: utf8Text().notNull(),
  age: utf8Text().notNull().default(''),
  location: utf8Text().notNull().default(''),
  headline: utf8Text().notNull().default(''),
  objective: utf8Text().notNull().default(''),
  lookingFor: utf8Text('looking_for').notNull().default(''),
  qualities: jsonArray<string>(),
  likes: jsonArray<string>(),
  dislikes: jsonArray<string>(),
  dealbreakers: jsonArray<string>(),
  loveLanguages: jsonArray<string>('love_languages'),
  experience: jsonArray<ExperienceEntry>(),
  references: jsonArray<ReferenceEntry>(),
  contact: utf8Text().notNull().default(''),
  accent: utf8Text().notNull().default('rose'),
  // How the owner's verified name appears on the page: 'first-initial', 'first' or 'full'. The name itself always
  // comes from member_profiles; `name` and `age` above are a snapshot written on each save.
  nameStyle: utf8Text('name_style').notNull().default('first-initial'),
  createdAt: datetime('created_at', { fsp: 3 }).default(utcNow).notNull(),
  updatedAt: datetime('updated_at', { fsp: 3 }).default(utcNow).notNull(),
})

// Optional authenticator-app (TOTP) two-factor auth, layered on top of Netlify Identity. One row per member who has
// started setup; `enabled` flips once they confirm a first code.
export const memberMfa = mysqlTable('member_mfa', {
  userId: key('user_id').primaryKey(),
  secret: utf8Text().notNull(),
  enabled: boolean().notNull().default(false),
  // Last accepted 30-second time step, so a code can't be replayed.
  lastStep: int('last_step').notNull().default(0),
  failedAttempts: int('failed_attempts').notNull().default(0),
  lockedUntil: datetime('locked_until', { fsp: 3 }),
  createdAt: datetime('created_at', { fsp: 3 }).default(utcNow).notNull(),
  updatedAt: datetime('updated_at', { fsp: 3 }).default(utcNow).notNull(),
})

// Browser sessions that have passed the two-factor check. The cookie holds a random token; only its SHA-256 is stored.
export const mfaSessions = mysqlTable(
  'mfa_sessions',
  {
    tokenHash: key('token_hash').primaryKey(),
    userId: key('user_id').notNull(),
    expiresAt: datetime('expires_at', { fsp: 3 }).notNull(),
  },
  (t) => [index('mfa_sessions_user_id_idx').on(t.userId)],
)

// Each member's identity on file. The name comes from their Google/GitHub account (or is sworn when the account
// shares none); date of birth and sex are sworn once. None of it can be changed by the member afterwards.
export const memberProfiles = mysqlTable('member_profiles', {
  userId: key('user_id').primaryKey(),
  provider: utf8Text().notNull(),
  providerEmail: utf8Text('provider_email'),
  legalName: utf8Text('legal_name'),
  // 'provider' when the name came from Google/GitHub, 'attested' when the member typed it in.
  nameSource: utf8Text('name_source'),
  birthDate: date('birth_date', { mode: 'string' }),
  sex: utf8Text(),
  policyVersion: utf8Text('policy_version'),
  attestedAt: datetime('attested_at', { fsp: 3 }),
  // Set when the member reported an age under 18. Nothing else about them is kept, and the check can't be retried.
  refusedAt: datetime('refused_at', { fsp: 3 }),
  createdAt: datetime('created_at', { fsp: 3 }).default(utcNow).notNull(),
  updatedAt: datetime('updated_at', { fsp: 3 }).default(utcNow).notNull(),
})

// Better Auth tables (sign-in with Google/GitHub). Column names follow Better Auth's defaults.
export const authUsers = mysqlTable('user', {
  id: key('id').primaryKey(),
  name: utf8Text('name').notNull(),
  email: key('email').notNull().unique(),
  emailVerified: boolean('emailVerified').notNull().default(false),
  image: utf8Text('image'),
  createdAt: datetime('createdAt', { fsp: 3 }).default(utcNow).notNull(),
  updatedAt: datetime('updatedAt', { fsp: 3 }).default(utcNow).notNull(),
})

export const authSessions = mysqlTable(
  'session',
  {
    id: key('id').primaryKey(),
    expiresAt: datetime('expiresAt', { fsp: 3 }).notNull(),
    token: key('token').notNull().unique(),
    createdAt: datetime('createdAt', { fsp: 3 }).default(utcNow).notNull(),
    updatedAt: datetime('updatedAt', { fsp: 3 }).default(utcNow).notNull(),
    ipAddress: utf8Text('ipAddress'),
    userAgent: utf8Text('userAgent'),
    userId: key('userId')
      .notNull()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
  },
  (t) => [index('session_user_id_idx').on(t.userId)],
)

export const authAccounts = mysqlTable(
  'account',
  {
    id: key('id').primaryKey(),
    accountId: utf8Text('accountId').notNull(),
    providerId: utf8Text('providerId').notNull(),
    userId: key('userId')
      .notNull()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
    accessToken: utf8Text('accessToken'),
    refreshToken: utf8Text('refreshToken'),
    idToken: utf8Text('idToken'),
    accessTokenExpiresAt: datetime('accessTokenExpiresAt', { fsp: 3 }),
    refreshTokenExpiresAt: datetime('refreshTokenExpiresAt', { fsp: 3 }),
    scope: utf8Text('scope'),
    password: utf8Text('password'),
    createdAt: datetime('createdAt', { fsp: 3 }).default(utcNow).notNull(),
    updatedAt: datetime('updatedAt', { fsp: 3 }).default(utcNow).notNull(),
  },
  (t) => [index('account_user_id_idx').on(t.userId)],
)

export const authVerifications = mysqlTable(
  'verification',
  {
    id: key('id').primaryKey(),
    identifier: key('identifier').notNull(),
    value: utf8Text('value').notNull(),
    expiresAt: datetime('expiresAt', { fsp: 3 }).notNull(),
    createdAt: datetime('createdAt', { fsp: 3 }).default(utcNow).notNull(),
    updatedAt: datetime('updatedAt', { fsp: 3 }).default(utcNow).notNull(),
  },
  (t) => [index('verification_identifier_idx').on(t.identifier)],
)
