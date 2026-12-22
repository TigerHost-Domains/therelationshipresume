import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { and, DrizzleQueryError, eq, isNull, sql } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/mysql2'
import { createPool } from 'mysql2/promise'
import * as schema from '../db/schema.ts'

const uri = process.env.TEST_DATABASE_URL
if (!uri) throw new Error('TEST_DATABASE_URL must point to a migrated test database')

const pool = createPool({ uri, timezone: 'Z', charset: 'UTF8MB4_BIN' })
const db = drizzle({ client: pool, schema, mode: 'default' })
const id = randomUUID()

test('MariaDB preserves resume data, ownership and authentication', async () => {
  const slug = `test-${id}`
  const email = `test-${id}@example.invalid`
  const password = 'test-password-not-used-outside-this-test'
  try {
    await db.insert(schema.resumes).values({
      slug,
      editToken: 'test-token',
      name: 'Test 🧡',
      editorEmails: [email],
      experience: [{ role: 'Role', place: 'Place', years: '2020', description: 'Hi 🧡' }],
    })
    const [resume] = await db.select().from(schema.resumes).where(eq(schema.resumes.slug, slug))
    assert.equal(resume.name, 'Test 🧡')
    assert.deepEqual(resume.editorEmails, [email])
    assert.equal(resume.experience[0].description, 'Hi 🧡')
    assert.deepEqual(resume.likes, [])
    assert.ok(resume.createdAt instanceof Date)

    const matches = await db.select({ slug: schema.resumes.slug }).from(schema.resumes)
      .where(and(eq(schema.resumes.slug, slug), sql`json_contains(${schema.resumes.editorEmails}, ${JSON.stringify(email)})`))
    assert.equal(matches.length, 1)

    await db.update(schema.resumes).set({ ownerId: id })
      .where(and(eq(schema.resumes.slug, slug), isNull(schema.resumes.ownerId)))
    await db.update(schema.resumes).set({ ownerId: 'other' })
      .where(and(eq(schema.resumes.slug, slug), isNull(schema.resumes.ownerId)))
    const [claimed] = await db.select().from(schema.resumes).where(eq(schema.resumes.slug, slug))
    assert.equal(claimed.ownerId, id)

    await db.insert(schema.memberProfiles).values({ userId: id, provider: 'google', birthDate: '2000-01-01' })
    await assert.rejects(db.insert(schema.memberProfiles).values({ userId: id, provider: 'google' }), (error) => {
      assert.ok(error instanceof DrizzleQueryError)
      assert.equal(error.cause?.code, 'ER_DUP_ENTRY')
      return true
    })
    const [profile] = await db.select().from(schema.memberProfiles).where(eq(schema.memberProfiles.userId, id))
    assert.equal(profile.birthDate, '2000-01-01')

    await db.insert(schema.memberMfa).values({ userId: id, secret: 'first' })
    await db.insert(schema.memberMfa).values({ userId: id, secret: 'second' })
      .onDuplicateKeyUpdate({ set: { secret: 'second' } })
    const [mfa] = await db.select().from(schema.memberMfa).where(eq(schema.memberMfa.userId, id))
    assert.equal(mfa.secret, 'second')
    assert.equal(mfa.enabled, false)

    const auth = betterAuth({
      baseURL: 'http://localhost:3000',
      secret: 'test-secret-for-mariadb-integration-only-123456',
      database: drizzleAdapter(db, {
        provider: 'mysql',
        schema: {
          user: schema.authUsers,
          session: schema.authSessions,
          account: schema.authAccounts,
          verification: schema.authVerifications,
        },
        transaction: true,
      }),
      emailAndPassword: { enabled: true },
    })
    const response = await auth.api.signUpEmail({
      body: { name: 'Test', email, password },
      asResponse: true,
    })
    assert.equal(response.status, 200, await response.clone().text())
    const cookie = response.headers.get('set-cookie')
    assert.ok(cookie)
    const session = await auth.api.getSession({ headers: new Headers({ cookie }) })
    assert.equal(session?.user.email, email)
  } finally {
    await db.delete(schema.resumes).where(eq(schema.resumes.slug, slug))
    await db.delete(schema.memberProfiles).where(eq(schema.memberProfiles.userId, id))
    await db.delete(schema.memberMfa).where(eq(schema.memberMfa.userId, id))
    await db.delete(schema.authUsers).where(eq(schema.authUsers.email, email))
    await pool.end()
  }
})
