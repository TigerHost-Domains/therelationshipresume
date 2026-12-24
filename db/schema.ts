import { boolean, date, datetime, index, int, json, mysqlTable, text, varchar } from 'drizzle-orm/mysql-core'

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

export const resumes = mysqlTable('resumes', {
  id: int().autoincrement().primaryKey(),
  slug: varchar({ length: 60 }).notNull().unique(),
  editToken: varchar('edit_token', { length: 64 }).notNull(),
  // Authenticated member id of the owner. Null for pre-account resumes claimed with a private edit link.
  ownerId: varchar('owner_id', { length: 255 }),
  // Lower-cased emails of members the owner has invited to co-edit.
  editorEmails: json('editor_emails').$type<string[]>().notNull(),
  name: varchar({ length: 80 }).notNull(),
  age: varchar({ length: 10 }).notNull().default(''),
  location: varchar({ length: 80 }).notNull().default(''),
  headline: varchar({ length: 120 }).notNull().default(''),
  objective: text().notNull(),
  lookingFor: text('looking_for').notNull(),
  qualities: json().$type<string[]>().notNull(),
  likes: json().$type<string[]>().notNull(),
  dislikes: json().$type<string[]>().notNull(),
  dealbreakers: json().$type<string[]>().notNull(),
  loveLanguages: json('love_languages').$type<string[]>().notNull(),
  experience: json().$type<ExperienceEntry[]>().notNull(),
  references: json().$type<ReferenceEntry[]>().notNull(),
  contact: varchar({ length: 160 }).notNull().default(''),
  accent: varchar({ length: 20 }).notNull().default('rose'),
  // How the owner's verified name appears on the page: 'first-initial', 'first' or 'full'. The name itself always
  // comes from member_profiles; `name` and `age` above are a snapshot written on each save.
  nameStyle: varchar('name_style', { length: 20 }).notNull().default('first-initial'),
  createdAt: datetime('created_at', { fsp: 3 }).defaultNow().notNull(),
  updatedAt: datetime('updated_at', { fsp: 3 }).defaultNow().notNull(),
})

// Optional authenticator-app (TOTP) two-factor auth, layered on top of OAuth sign-in. One row per member who has
// started setup; `enabled` flips once they confirm a first code.
export const memberMfa = mysqlTable('member_mfa', {
  userId: varchar('user_id', { length: 255 }).primaryKey(),
  secret: text().notNull(),
  enabled: boolean().notNull().default(false),
  // Last accepted 30-second time step, so a code can't be replayed.
  lastStep: int('last_step').notNull().default(0),
  failedAttempts: int('failed_attempts').notNull().default(0),
  lockedUntil: datetime('locked_until', { fsp: 3 }),
  createdAt: datetime('created_at', { fsp: 3 }).defaultNow().notNull(),
  updatedAt: datetime('updated_at', { fsp: 3 }).defaultNow().notNull(),
})

// Browser sessions that have passed the two-factor check. The cookie holds a random token; only its SHA-256 is stored.
export const mfaSessions = mysqlTable(
  'mfa_sessions',
  {
    tokenHash: varchar('token_hash', { length: 64 }).primaryKey(),
    userId: varchar('user_id', { length: 255 }).notNull(),
    expiresAt: datetime('expires_at', { fsp: 3 }).notNull(),
  },
  (t) => [index('mfa_sessions_user_id_idx').on(t.userId)],
)

// Each member's identity on file. The name comes from their Google/GitHub account (or is sworn when the account
// shares none); date of birth and sex are self-attested and eligible members can correct them.
export const memberProfiles = mysqlTable('member_profiles', {
  userId: varchar('user_id', { length: 255 }).primaryKey(),
  provider: varchar({ length: 20 }).notNull(),
  providerEmail: varchar('provider_email', { length: 254 }),
  legalName: varchar('legal_name', { length: 80 }),
  // 'provider' when the name came from Google/GitHub, 'attested' when the member typed it in.
  nameSource: varchar('name_source', { length: 20 }),
  birthDate: date('birth_date', { mode: 'string' }),
  sex: varchar({ length: 20 }),
  policyVersion: varchar('policy_version', { length: 40 }),
  attestedAt: datetime('attested_at', { fsp: 3 }),
  // Set when the member reported an age under 18; identity fields are cleared and the check can't be retried.
  refusedAt: datetime('refused_at', { fsp: 3 }),
  createdAt: datetime('created_at', { fsp: 3 }).defaultNow().notNull(),
  updatedAt: datetime('updated_at', { fsp: 3 }).defaultNow().notNull(),
})
