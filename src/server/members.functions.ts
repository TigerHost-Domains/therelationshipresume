import { createServerFn } from '@tanstack/react-start'
import { db } from '../../db/index.js'
import { memberProfiles } from '../../db/schema.js'
import { eq } from 'drizzle-orm'
import {
  ageOn,
  IDENTITY_POLICY_VERSION,
  identityInputSchema,
  legalNameSchema,
  MIN_AGE_RESUME,
  MIN_AGE_SOCIAL_MATCH,
  socialProviderOf,
  type Sex,
  type SocialProvider,
} from '@/lib/member'
import { requireAuthMiddleware, requireSignInMiddleware } from '@/middleware/identity'
import { getProfile, statusOf } from '@/server/members'
import { invalidateSocialMatchIdentity } from '@/server/social-match'

/** The name the member's Google/GitHub account shared, if it reads as a real name. */
function providerName(name: string | null | undefined) {
  const parsed = legalNameSchema.safeParse(name ?? '')
  return parsed.success ? parsed.data.replace(/\s+/g, ' ') : null
}

/** The member's own identity record, for the identity check, builder and account pages. */
export const getMyIdentity = createServerFn({ method: 'GET' })
  .middleware([requireSignInMiddleware])
  .handler(async ({ context }) => {
    const { user } = context
    const row = await getProfile(user.id)
    const status = statusOf(row)
    const provider = (row?.provider as SocialProvider | undefined) ?? socialProviderOf(user)!
    const age = status === 'verified' && row?.birthDate ? ageOn(row.birthDate) : null
    return {
      status,
      provider,
      email: row?.providerEmail ?? user.email ?? null,
      // Before the check, this is what Google/GitHub sent; afterwards, what's on file.
      legalName: row?.legalName ?? providerName(user.name),
      providerName: providerName(user.name),
      nameSource: (row?.nameSource ?? (providerName(user.name) ? 'provider' : 'attested')) as 'provider' | 'attested',
      birthDate: status === 'verified' ? (row?.birthDate ?? null) : null,
      sex: status === 'verified' ? ((row?.sex as Sex | null) ?? null) : null,
      age,
      attestedAt: row?.attestedAt?.toISOString() ?? null,
      canPublish: age !== null && age >= MIN_AGE_RESUME,
      canSendToSocialMatch: age !== null && age >= MIN_AGE_SOCIAL_MATCH,
    }
  })

/**
 * Records the member's sworn identity, once. The name comes from Google/GitHub whenever it shared one; date of birth
 * and sex are attested. Under-18s are turned away and only the refusal is kept — no birth date, name or sex.
 */
export const submitIdentity = createServerFn({ method: 'POST' })
  .middleware([requireAuthMiddleware])
  .inputValidator(identityInputSchema)
  .handler(async ({ data, context }) => {
    const { user } = context
    const provider = socialProviderOf(user)!
    const now = new Date()
    return db.transaction(async (tx) => {
      // Creating the row first serializes competing first submissions for the same account.
      await tx.insert(memberProfiles).values({ userId: user.id, provider })
        .onDuplicateKeyUpdate({ set: { userId: user.id } })
      const [existing] = await tx.select().from(memberProfiles)
        .where(eq(memberProfiles.userId, user.id)).for('update')
      if (statusOf(existing) === 'refused') {
        throw new Error('Relationship Resumes are for members 18 and over.')
      }
      if (ageOn(data.birthDate, now) < MIN_AGE_RESUME) {
        await invalidateSocialMatchIdentity(user.id)
        await tx.update(memberProfiles).set({
          legalName: null, birthDate: null, sex: null, nameSource: null,
          providerEmail: null, policyVersion: null, attestedAt: null, refusedAt: now, updatedAt: now,
        }).where(eq(memberProfiles.userId, user.id))
        return { status: 'refused' as const }
      }
      if (statusOf(existing) === 'verified') {
        throw new Error('Your identity is already on file. Correct it on your account page.')
      }

      const fromProvider = providerName(user.name)
      const legalName = fromProvider ?? data.legalName
      if (!legalName) throw new Error('Enter your full legal name.')
      await tx.update(memberProfiles).set({
        providerEmail: user.email?.toLowerCase() ?? null,
        legalName,
        nameSource: fromProvider ? 'provider' : 'attested',
        birthDate: data.birthDate,
        sex: data.sex,
        policyVersion: IDENTITY_POLICY_VERSION,
        attestedAt: now,
      }).where(eq(memberProfiles.userId, user.id))
      return { status: 'verified' as const }
    })
  })

export const correctIdentity = createServerFn({ method: 'POST' })
      .middleware([requireAuthMiddleware])
      .inputValidator(identityInputSchema)
      .handler(async ({ data, context }) => {
        const now = new Date()
        return db.transaction(async (tx) => {
          const [existing] = await tx.select().from(memberProfiles)
            .where(eq(memberProfiles.userId, context.user.id)).for('update')
          if (statusOf(existing) !== 'verified' || !existing) {
            throw new Error('Your identity cannot be corrected from this account.')
          }
          const fromProvider = existing.nameSource === 'provider' ? providerName(context.user.name) : null
          const legalName = fromProvider ?? data.legalName
          if (!legalName) throw new Error('Enter your full legal name.')
          await invalidateSocialMatchIdentity(context.user.id)
          const underage = ageOn(data.birthDate, now) < MIN_AGE_RESUME
          await tx.update(memberProfiles).set(underage ? {
            legalName: null, birthDate: null, sex: null, nameSource: null,
            providerEmail: null, policyVersion: null, attestedAt: null, refusedAt: now, updatedAt: now,
          } : {
            legalName, nameSource: fromProvider ? 'provider' : 'attested', birthDate: data.birthDate, sex: data.sex,
            policyVersion: IDENTITY_POLICY_VERSION, attestedAt: now, updatedAt: now,
          }).where(eq(memberProfiles.userId, context.user.id))
          return { status: underage ? 'refused' as const : 'verified' as const }
        })
      })
