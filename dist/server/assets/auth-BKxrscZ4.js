import { createHash, randomBytes, createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { eq, and, gt } from "drizzle-orm";
import { Secret, TOTP } from "otpauth";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import { mysqlTable, datetime, int, boolean, text, varchar, index, date, json } from "drizzle-orm/mysql-core";
import { b as getCookie, s as setCookie, d as deleteCookie } from "../server.js";
const resumes = mysqlTable("resumes", {
  id: int().autoincrement().primaryKey(),
  slug: varchar({ length: 60 }).notNull().unique(),
  editToken: varchar("edit_token", { length: 64 }).notNull(),
  // Authenticated member id of the owner. Null for pre-account resumes claimed with a private edit link.
  ownerId: varchar("owner_id", { length: 255 }),
  // Lower-cased emails of members the owner has invited to co-edit.
  editorEmails: json("editor_emails").$type().notNull(),
  name: varchar({ length: 80 }).notNull(),
  age: varchar({ length: 10 }).notNull().default(""),
  location: varchar({ length: 80 }).notNull().default(""),
  headline: varchar({ length: 120 }).notNull().default(""),
  objective: text().notNull(),
  lookingFor: text("looking_for").notNull(),
  qualities: json().$type().notNull(),
  likes: json().$type().notNull(),
  dislikes: json().$type().notNull(),
  dealbreakers: json().$type().notNull(),
  loveLanguages: json("love_languages").$type().notNull(),
  experience: json().$type().notNull(),
  references: json().$type().notNull(),
  contact: varchar({ length: 160 }).notNull().default(""),
  accent: varchar({ length: 20 }).notNull().default("rose"),
  // How the owner's verified name appears on the page: 'first-initial', 'first' or 'full'. The name itself always
  // comes from member_profiles; `name` and `age` above are a snapshot written on each save.
  nameStyle: varchar("name_style", { length: 20 }).notNull().default("first-initial"),
  createdAt: datetime("created_at", { fsp: 3 }).defaultNow().notNull(),
  updatedAt: datetime("updated_at", { fsp: 3 }).defaultNow().notNull()
});
const memberMfa = mysqlTable("member_mfa", {
  userId: varchar("user_id", { length: 255 }).primaryKey(),
  secret: text().notNull(),
  enabled: boolean().notNull().default(false),
  // Last accepted 30-second time step, so a code can't be replayed.
  lastStep: int("last_step").notNull().default(0),
  failedAttempts: int("failed_attempts").notNull().default(0),
  lockedUntil: datetime("locked_until", { fsp: 3 }),
  createdAt: datetime("created_at", { fsp: 3 }).defaultNow().notNull(),
  updatedAt: datetime("updated_at", { fsp: 3 }).defaultNow().notNull()
});
const mfaSessions = mysqlTable(
  "mfa_sessions",
  {
    tokenHash: varchar("token_hash", { length: 64 }).primaryKey(),
    userId: varchar("user_id", { length: 255 }).notNull(),
    expiresAt: datetime("expires_at", { fsp: 3 }).notNull()
  },
  (t) => [index("mfa_sessions_user_id_idx").on(t.userId)]
);
const memberProfiles = mysqlTable("member_profiles", {
  userId: varchar("user_id", { length: 255 }).primaryKey(),
  provider: varchar({ length: 20 }).notNull(),
  providerEmail: varchar("provider_email", { length: 254 }),
  legalName: varchar("legal_name", { length: 80 }),
  // 'provider' when the name came from Google/GitHub, 'attested' when the member typed it in.
  nameSource: varchar("name_source", { length: 20 }),
  birthDate: date("birth_date", { mode: "string" }),
  sex: varchar({ length: 20 }),
  policyVersion: varchar("policy_version", { length: 40 }),
  attestedAt: datetime("attested_at", { fsp: 3 }),
  // Set when the member reported an age under 18. Nothing else about them is kept, and the check can't be retried.
  refusedAt: datetime("refused_at", { fsp: 3 }),
  createdAt: datetime("created_at", { fsp: 3 }).defaultNow().notNull(),
  updatedAt: datetime("updated_at", { fsp: 3 }).defaultNow().notNull()
});
const schema = /* @__PURE__ */ Object.freeze(/* @__PURE__ */ Object.defineProperty({
  __proto__: null,
  memberMfa,
  memberProfiles,
  mfaSessions,
  resumes
}, Symbol.toStringTag, { value: "Module" }));
const required = (name) => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} must be configured for the Resume database.`);
  return value;
};
const port = Number(process.env.DB_PORT || "3306");
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("DB_PORT must be a valid TCP port.");
}
const pool = mysql.createPool({
  host: required("DB_HOST"),
  port,
  user: required("DB_USER"),
  password: required("DB_PASSWORD"),
  database: required("DB_NAME"),
  timezone: "Z",
  charset: "utf8mb4",
  ssl: process.env.DB_SSL === "true" ? { rejectUnauthorized: true } : void 0
});
const db = drizzle({ client: pool, schema, mode: "default" });
const SOCIAL_PROVIDERS = ["google", "github"];
const PROVIDER_LABELS = { google: "Google", github: "GitHub" };
const MIN_AGE_RESUME = 18;
const MIN_AGE_SOCIAL_MATCH = 21;
const IDENTITY_POLICY_VERSION = "2026-10-08";
const IDENTITY_REQUIRED = "Identity check required.";
const SOCIAL_SIGN_IN_REQUIRED = "Password sign-in has been retired. Please sign in with Google or GitHub.";
const SEXES = { female: "Female", male: "Male", intersex: "Intersex" };
const NAME_STYLES = ["first-initial", "first", "full"];
function socialProviderOf(user) {
  if (!user) return null;
  return SOCIAL_PROVIDERS.includes(user.provider) ? user.provider : null;
}
function ageOn(birthDate, today = /* @__PURE__ */ new Date()) {
  const [y, m, d] = birthDate.split("-").map(Number);
  let age = today.getUTCFullYear() - y;
  const month = today.getUTCMonth() + 1;
  if (month < m || month === m && today.getUTCDate() < d) age--;
  return age;
}
function displayName(legalName, style) {
  const parts = legalName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "";
  if (style === "full" || parts.length === 1) return parts.join(" ");
  if (style === "first") return parts[0];
  return `${parts[0]} ${parts[parts.length - 1][0]?.toUpperCase()}.`;
}
const namePattern = new RegExp("^(?=(?:.*\\p{L}){2})[\\p{L}\\p{M}' .-]+$", "u");
const legalNameSchema = z.string().trim().max(80).regex(namePattern, "Enter your real name as letters only — no handles or emoji.");
const identityInputSchema = z.object({
  /** Only used when the Google/GitHub account didn't share a name. Otherwise the provider's name wins. */
  legalName: legalNameSchema.optional(),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter your date of birth.").refine((v) => {
    const date2 = /* @__PURE__ */ new Date(`${v}T00:00:00Z`);
    return !Number.isNaN(date2.getTime()) && date2.toISOString().slice(0, 10) === v;
  }, "That date of birth isn’t a real date.").refine((v) => {
    const age = ageOn(v);
    return age >= 0 && age <= 120;
  }, "Check your date of birth."),
  sex: z.enum(Object.keys(SEXES), { error: "Select your sex." }),
  attest: z.literal(true, { error: "Please confirm the details are true." })
});
const SOCIAL_MATCH_SITE = "https://socialmatch.tigerhost.domains";
const SOCIAL_MATCH_API = "https://smbe.tigerhost.domains";
const COOKIE = "rr_mfa";
const SESSION_HOURS = 12;
const MAX_FAILURES = 5;
const LOCK_MINUTES = 10;
const PERIOD = 30;
function newSecret() {
  return new Secret({ size: 20 }).base32;
}
function totpFor(secret, label) {
  return new TOTP({
    issuer: "The Relationship Resume",
    label,
    algorithm: "SHA1",
    digits: 6,
    period: PERIOD,
    secret: Secret.fromBase32(secret)
  });
}
const hash = (token) => createHash("sha256").update(token).digest("hex");
async function getMfaRow(userId) {
  const [row] = await db.select().from(memberMfa).where(eq(memberMfa.userId, userId)).limit(1);
  return row;
}
async function checkCode(userId, code) {
  const row = await getMfaRow(userId);
  if (!row) throw new Error("Two-factor authentication is not set up.");
  if (row.lockedUntil && row.lockedUntil > /* @__PURE__ */ new Date()) {
    throw new Error("Too many incorrect codes. Please wait a few minutes and try again.");
  }
  const delta = totpFor(row.secret, userId).validate({ token: code.replace(/\s/g, ""), window: 1 });
  const step = Math.floor(Date.now() / 1e3 / PERIOD) + (delta ?? 0);
  if (delta === null || step <= row.lastStep) {
    const failures = row.failedAttempts + 1;
    await db.update(memberMfa).set({
      failedAttempts: failures >= MAX_FAILURES ? 0 : failures,
      lockedUntil: failures >= MAX_FAILURES ? new Date(Date.now() + LOCK_MINUTES * 6e4) : row.lockedUntil,
      updatedAt: /* @__PURE__ */ new Date()
    }).where(eq(memberMfa.userId, userId));
    throw new Error("That code didn't match. Check your authenticator app and try again.");
  }
  await db.update(memberMfa).set({ lastStep: step, failedAttempts: 0, lockedUntil: null, updatedAt: /* @__PURE__ */ new Date() }).where(eq(memberMfa.userId, userId));
}
async function startMfaSession(userId) {
  const token = randomBytes(32).toString("base64url");
  await db.insert(mfaSessions).values({
    tokenHash: hash(token),
    userId,
    expiresAt: new Date(Date.now() + SESSION_HOURS * 36e5)
  });
  setCookie(COOKIE, token, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_HOURS * 3600
  });
}
async function endMfaSessions(userId) {
  await db.delete(mfaSessions).where(eq(mfaSessions.userId, userId));
  deleteCookie(COOKIE, { path: "/" });
}
async function hasMfaSession(userId) {
  const token = getCookie(COOKIE);
  if (!token) return false;
  const [row] = await db.select({ userId: mfaSessions.userId }).from(mfaSessions).where(and(eq(mfaSessions.tokenHash, hash(token)), eq(mfaSessions.userId, userId), gt(mfaSessions.expiresAt, /* @__PURE__ */ new Date()))).limit(1);
  return !!row;
}
async function mfaState(userId) {
  const row = await getMfaRow(userId);
  const enabled = !!row?.enabled;
  return { enabled, verified: enabled ? await hasMfaSession(userId) : true };
}
async function endCurrentMfaSession() {
  const token = getCookie(COOKIE);
  if (token) await db.delete(mfaSessions).where(eq(mfaSessions.tokenHash, hash(token)));
  deleteCookie(COOKIE, { path: "/" });
}
async function getProfile(userId) {
  const [row] = await db.select().from(memberProfiles).where(eq(memberProfiles.userId, userId)).limit(1);
  return row;
}
function statusOf(row) {
  if (!row) return "missing";
  if (row.refusedAt) return "refused";
  return row.legalName && row.birthDate && row.sex ? "verified" : "missing";
}
function identityOf(row) {
  if (statusOf(row) !== "verified" || !row) return null;
  return {
    legalName: row.legalName,
    age: ageOn(row.birthDate),
    sex: row.sex,
    provider: row.provider
  };
}
async function requireIdentity(user, minAge) {
  const row = await getProfile(user.id);
  const status = statusOf(row);
  if (status === "refused") throw new Error("Relationship Resumes are for members 18 and over.");
  const identity = identityOf(row);
  if (!identity) throw new Error(IDENTITY_REQUIRED);
  if (identity.age < minAge) throw new Error(`This is open to members ${minAge} and over.`);
  return identity;
}
const SESSION_COOKIE = "rr_auth";
const SESSION_SECONDS = 60 * 60;
const isProduction = true;
const resumeUserSchema = z.object({
  id: z.string(),
  name: z.string().nullable(),
  email: z.email().nullable(),
  provider: z.enum(SOCIAL_PROVIDERS),
  subject: z.string().min(1).max(255),
  roles: z.array(z.string())
});
function authSecret() {
  const secret = process.env.RESUME_OAUTH_HANDOFF_SECRET;
  if (!secret) throw new Error("Resume social sign-in is not configured.");
  return secret;
}
function encodeSession(user) {
  const payload = Buffer.from(JSON.stringify({
    ...user,
    expiresAt: Math.floor(Date.now() / 1e3) + SESSION_SECONDS
  })).toString("base64url");
  const signature = createHmac("sha256", authSecret()).update(payload).digest("base64url");
  return `${payload}.${signature}`;
}
function readSession() {
  const token = getCookie(SESSION_COOKIE);
  if (!token) return null;
  const invalid = () => {
    deleteCookie(SESSION_COOKIE, { path: "/" });
    return null;
  };
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra) return invalid();
  const expected = createHmac("sha256", authSecret()).update(payload).digest();
  let actual;
  try {
    actual = Buffer.from(signature, "base64url");
  } catch {
    return null;
  }
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return invalid();
  try {
    const session = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (typeof session.id !== "string" || typeof session.name !== "string" && session.name !== null || typeof session.email !== "string" && session.email !== null || !SOCIAL_PROVIDERS.includes(session.provider) || typeof session.subject !== "string" || !session.subject || session.subject.length > 255 || !Array.isArray(session.roles) || !session.roles.every((role) => typeof role === "string") || typeof session.expiresAt !== "number" || session.expiresAt <= Math.floor(Date.now() / 1e3)) {
      return invalid();
    }
    return {
      id: session.id,
      name: session.name,
      email: session.email,
      provider: session.provider,
      subject: session.subject,
      roles: session.roles
    };
  } catch {
    return invalid();
  }
}
function writeSession(user) {
  setCookie(SESSION_COOKIE, encodeSession(user), {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_SECONDS
  });
}
function clearResumeSession() {
  deleteCookie(SESSION_COOKIE, { path: "/" });
}
async function getServerUser() {
  const user = readSession();
  if (!user) return null;
  const [mfa, profile] = await Promise.all([mfaState(user.id), getProfile(user.id)]);
  return {
    ...user,
    mfaPending: !mfa.verified,
    identity: statusOf(profile)
  };
}
async function getConfiguredSocialProviders() {
  authSecret();
  const response = await fetch(`${SOCIAL_MATCH_API}/api/auth/providers?client=relationshipresume`, {
    cache: "no-store"
  });
  if (!response.ok) throw new Error("Social sign-in options could not be loaded.");
  const result = z.object({ providers: z.array(z.string()) }).safeParse(await response.json());
  if (!result.success) throw new Error("The sign-in service returned an invalid provider list.");
  const configured = result.data.providers;
  return SOCIAL_PROVIDERS.filter((provider) => configured.includes(provider));
}
async function completeOAuthHandoff(code) {
  const response = await fetch(`${SOCIAL_MATCH_API}/api/auth/handoff/exchange`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-resume-oauth-secret": authSecret()
    },
    body: JSON.stringify({ code }),
    cache: "no-store"
  });
  if (!response.ok) {
    if (response.status === 503) throw new Error("Social sign-in is not configured yet. Please try again later.");
    throw new Error("This sign-in link expired or could not be verified. Please start again.");
  }
  const result = z.object({ user: resumeUserSchema }).safeParse(await response.json());
  if (!result.success) {
    throw new Error("The sign-in service returned an invalid account.");
  }
  const sessionUser = result.data.user;
  writeSession(sessionUser);
  return sessionUser;
}
export {
  legalNameSchema as A,
  SOCIAL_MATCH_SITE as B,
  SOCIAL_SIGN_IN_REQUIRED as C,
  SEXES as D,
  IDENTITY_REQUIRED as I,
  MIN_AGE_SOCIAL_MATCH as M,
  NAME_STYLES as N,
  PROVIDER_LABELS as P,
  SOCIAL_MATCH_API as S,
  memberMfa as a,
  endCurrentMfaSession as b,
  checkCode as c,
  db as d,
  endMfaSessions as e,
  memberProfiles as f,
  getMfaRow as g,
  requireIdentity as h,
  identityInputSchema as i,
  displayName as j,
  getProfile as k,
  identityOf as l,
  mfaState as m,
  newSecret as n,
  MIN_AGE_RESUME as o,
  getServerUser as p,
  getConfiguredSocialProviders as q,
  resumes as r,
  startMfaSession as s,
  totpFor as t,
  completeOAuthHandoff as u,
  statusOf as v,
  clearResumeSession as w,
  socialProviderOf as x,
  ageOn as y,
  IDENTITY_POLICY_VERSION as z
};
