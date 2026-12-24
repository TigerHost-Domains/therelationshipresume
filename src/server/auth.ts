import '@tanstack/react-start/server-only'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { deleteCookie, getCookie, setCookie } from '@tanstack/react-start/server'
import { z } from 'zod'
import { SOCIAL_PROVIDERS, type ResumeUser } from '@/lib/member'
import { SOCIAL_MATCH_API } from '@/lib/social-match'
import { mfaState } from '@/server/mfa'
import { getProfile, statusOf, type IdentityStatus } from '@/server/members'

const SESSION_COOKIE = 'rr_auth'
const SESSION_SECONDS = 60 * 60
const isProduction = process.env.NODE_ENV === 'production' || process.env.APP_ENV === 'production'
const resumeUserSchema = z.object({
  id: z.string(),
  name: z.string().nullable(),
  email: z.email().nullable(),
  provider: z.enum(SOCIAL_PROVIDERS),
  subject: z.string().min(1).max(255),
  roles: z.array(z.string()),
})

export type SessionUser = ResumeUser & {
  mfaPending: boolean
  identity: IdentityStatus
}

function authSecret() {
  const secret = process.env.RESUME_OAUTH_HANDOFF_SECRET
  if (!secret) throw new Error('Resume social sign-in is not configured.')
  return secret
}

function encodeSession(user: ResumeUser) {
  const payload = Buffer.from(JSON.stringify({
    ...user,
    expiresAt: Math.floor(Date.now() / 1000) + SESSION_SECONDS,
  })).toString('base64url')
  const signature = createHmac('sha256', authSecret()).update(payload).digest('base64url')
  return `${payload}.${signature}`
}

function readSession(): ResumeUser | null {
  const token = getCookie(SESSION_COOKIE)
  if (!token) return null
  const invalid = () => {
    deleteCookie(SESSION_COOKIE, { path: '/' })
    return null
  }

  const [payload, signature, extra] = token.split('.')
  if (!payload || !signature || extra) return invalid()
  const expected = createHmac('sha256', authSecret()).update(payload).digest()
  let actual: Buffer
  try {
    actual = Buffer.from(signature, 'base64url')
  } catch {
    return null
  }
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return invalid()

  try {
    const session = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as Partial<ResumeUser> & {
      expiresAt?: number
    }
    if (
      typeof session.id !== 'string' ||
      typeof session.name !== 'string' && session.name !== null ||
      typeof session.email !== 'string' && session.email !== null ||
      !SOCIAL_PROVIDERS.includes(session.provider as ResumeUser['provider']) ||
      typeof session.subject !== 'string' || !session.subject || session.subject.length > 255 ||
      !Array.isArray(session.roles) ||
      !session.roles.every((role) => typeof role === 'string') ||
      typeof session.expiresAt !== 'number' ||
      session.expiresAt <= Math.floor(Date.now() / 1000)
    ) {
      return invalid()
    }
    return {
      id: session.id,
      name: session.name,
      email: session.email,
      provider: session.provider as ResumeUser['provider'],
      subject: session.subject,
      roles: session.roles,
    }
  } catch {
    return invalid()
  }
}

function writeSession(user: ResumeUser) {
  setCookie(SESSION_COOKIE, encodeSession(user), {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_SECONDS,
  })
}

export function clearResumeSession() {
  deleteCookie(SESSION_COOKIE, { path: '/' })
}

export async function getServerUser(): Promise<SessionUser | null> {
  const user = readSession()
  if (!user) return null
  const [mfa, profile] = await Promise.all([mfaState(user.id), getProfile(user.id)])
  return {
    ...user,
    mfaPending: !mfa.verified,
    identity: statusOf(profile),
  }
}

export async function getConfiguredSocialProviders() {
  authSecret()
  const response = await fetch(`${SOCIAL_MATCH_API}/api/auth/providers?client=relationshipresume`, {
    cache: 'no-store',
  })
  if (!response.ok) throw new Error('Social sign-in options could not be loaded.')
  const result = z.object({ providers: z.array(z.string()) }).safeParse(await response.json())
  if (!result.success) throw new Error('The sign-in service returned an invalid provider list.')
  const configured = result.data.providers
  return SOCIAL_PROVIDERS.filter((provider) => configured.includes(provider))
}

export async function completeOAuthHandoff(code: string) {
  const response = await fetch(`${SOCIAL_MATCH_API}/api/auth/handoff/exchange`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-resume-oauth-secret': authSecret(),
    },
    body: JSON.stringify({ code }),
    cache: 'no-store',
  })
  if (!response.ok) {
    if (response.status === 503) throw new Error('Social sign-in is not configured yet. Please try again later.')
    throw new Error('This sign-in link expired or could not be verified. Please start again.')
  }

  const result = z.object({ user: resumeUserSchema }).safeParse(await response.json())
  if (!result.success) {
    throw new Error('The sign-in service returned an invalid account.')
  }

  const sessionUser: ResumeUser = result.data.user
  const proxyEmails = (process.env.PROXY_EMAILS ?? '')
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean)
  if (sessionUser.email && proxyEmails.includes(sessionUser.email.toLowerCase()) && !sessionUser.roles.includes('proxy')) {
    sessionUser.roles.push('proxy')
  }
  writeSession(sessionUser)
  return sessionUser
}
