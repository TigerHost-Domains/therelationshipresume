import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { clearResumeSession, completeOAuthHandoff, getConfiguredSocialProviders, getServerUser } from '@/server/auth'
import { getProfile, statusOf } from '@/server/members'
import { mfaState } from '@/server/mfa'

const redirectSchema = z.string().max(2048).regex(/^\/(?!\/)/, 'Invalid return path.')

export const getCurrentUser = createServerFn({ method: 'GET' }).handler(async () => {
  const user = await getServerUser()
  if (!user) return null
  const { subject: _subject, ...publicUser } = user
  return publicUser
})

export const getSocialProviders = createServerFn({ method: 'GET' }).handler(async () => getConfiguredSocialProviders())

export const completeSocialLogin = createServerFn({ method: 'POST' })
  .validator(z.object({ code: z.string().regex(/^[A-Za-z0-9_-]{40,50}$/) }))
  .handler(async ({ data }) => {
    await completeOAuthHandoff(data.code)
    return { ok: true }
  })

export const getNextStepAfterSignIn = createServerFn({ method: 'GET' })
  .validator(z.object({ redirect: redirectSchema }))
  .handler(async ({ data }) => {
    const user = await getServerUser()
    if (!user) return null

    const mfa = await mfaState(user.id)
    if (!mfa.verified) return `/login?mode=mfa&redirect=${encodeURIComponent(data.redirect)}`

    const profile = await getProfile(user.id)
    if (statusOf(profile) === 'missing') return `/verify?redirect=${encodeURIComponent(data.redirect)}`
    return data.redirect
  })

export const signOut = createServerFn({ method: 'POST' }).handler(async () => {
  clearResumeSession()
  return { ok: true }
})
