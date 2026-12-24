import assert from 'node:assert/strict'
import { createHmac, randomBytes } from 'node:crypto'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { readdir, readFile } from 'node:fs/promises'
import { createServer as createHttpServer } from 'node:http'
import { createServer } from 'node:net'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import mysql from 'mysql2/promise'
import { fromCrossJSON, toJSONAsync } from 'seroval'

const root = fileURLToPath(new URL('..', import.meta.url))
const host = process.env.TEST_DB_HOST
const database = process.env.TEST_DB_NAME
if (host !== '127.0.0.1' || !database?.endsWith('_test')) {
  throw new Error('Integration tests require a local 127.0.0.1 database with a name ending in _test.')
}

test('Shared sign-in, invites, corrections, and refusals work with MariaDB', { timeout: 60000 }, async (t) => {
  const pool = mysql.createPool({
    host,
    port: Number(process.env.TEST_DB_PORT || '3306'),
    user: process.env.TEST_DB_USER,
    password: process.env.TEST_DB_PASSWORD,
    database,
  })
  const suffix = randomBytes(8).toString('hex')
  const ownerId = `test-owner-${suffix}`
  const editorId = `test-editor-${suffix}`
  const raceId = `test-race-${suffix}`
  const editorEmail = `${editorId}@example.invalid`
  const secret = randomBytes(32).toString('hex')
  let slug
  let child
  let socialServer
  t.after(async () => {
    if (child && child.exitCode === null) {
      const exited = once(child, 'exit')
      child.kill('SIGTERM')
      const timeout = setTimeout(() => child.kill('SIGKILL'), 2000)
      await exited
      clearTimeout(timeout)
    }
    if (socialServer) await new Promise((resolve, reject) => socialServer.close((error) => error ? reject(error) : resolve()))
    if (slug) await pool.execute('DELETE FROM resumes WHERE slug = ?', [slug])
    await pool.execute('DELETE FROM member_profiles WHERE user_id = ?', [ownerId])
    await pool.execute('DELETE FROM member_profiles WHERE user_id = ?', [raceId])
    await pool.end()
  })

  await pool.execute(
    'INSERT INTO member_profiles (user_id, provider, legal_name, birth_date, sex) VALUES (?, ?, ?, ?, ?)',
    [ownerId, 'google', 'Test Member', '1990-01-01', 'female'],
  )

  const files = await readdir(`${root}/dist/server/assets`)
  const bundle = files.find((file) => /^resumes\.functions-.*\.js$/.test(file))
  assert.ok(bundle, 'Build the application before running the database test.')
  const memberBundle = files.find((file) => /^members\.functions-.*\.js$/.test(file))
  const authBundle = files.find((file) => /^auth\.functions-.*\.js$/.test(file))
  assert.ok(memberBundle && authBundle, 'Build the application before running the database test.')
  const source = (await Promise.all([bundle, memberBundle, authBundle].map((file) => readFile(`${root}/dist/server/assets/${file}`, 'utf8')))).join('\n')
  const socialUrl = process.env.TEST_SOCIAL_MATCH_API_URL
  let socialStatus = 204
  const invalidations = []
  const invitations = []
  if (socialUrl) {
    assert.equal(socialUrl, 'http://127.0.0.1:38099')
    const serverSources = await Promise.all(files.filter((file) => file.endsWith('.js')).map((file) => readFile(`${root}/dist/server/assets/${file}`, 'utf8')))
    assert.ok(serverSources.some((content) => content.includes(socialUrl)), 'Build with VITE_SOCIAL_MATCH_API_URL set to the local test URL.')
    socialServer = createHttpServer(async (req, res) => {
      if (req.url === '/api/auth/providers?client=relationshipresume') {
        res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ providers: ['google', 'github'] }))
        return
      }
      const chunks = []
      for await (const chunk of req) chunks.push(chunk)
      const body = JSON.parse(Buffer.concat(chunks).toString())
      if (req.url === '/api/auth/handoff/exchange') {
        assert.equal(req.headers['x-resume-oauth-secret'], secret)
        assert.equal(body.code, 'x'.repeat(43))
        res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({
          user: {
            id: ownerId, email: `${ownerId}@example.invalid`, name: 'Test Member',
            provider: 'google', subject: ownerId, roles: [],
          },
        }))
      } else if (req.url === '/api/integrations/relationship-resume/invites') {
        assert.equal(req.headers['x-integration-secret'], 'local-test-integration-secret')
        invitations.push(body)
        res.writeHead(201, { 'content-type': 'application/json' }).end(JSON.stringify({
          joinUrl: 'https://socialmatch.tigerhost.domains/join?invite=test',
        }))
      } else {
        assert.equal(req.url, '/api/integrations/relationship-resume/invalidate')
        assert.equal(req.headers['x-integration-secret'], 'local-test-integration-secret')
        invalidations.push(body)
        res.writeHead(socialStatus).end()
      }
    })
    socialServer.listen(38099, '127.0.0.1')
    await once(socialServer, 'listening')
  }
  const functionId = (name) => {
    const match = source.match(new RegExp(`const ${name}_createServerFn_handler = createServerRpc\\(\\{\\s*id: "([a-f0-9]+)"`))
    assert.ok(match, `Missing server function: ${name}`)
    return match[1]
  }

  const listener = createServer()
  listener.listen(0, '127.0.0.1')
  await once(listener, 'listening')
  const port = listener.address().port
  await new Promise((resolve, reject) => listener.close((error) => error ? reject(error) : resolve()))
  const base = `http://127.0.0.1:${port}`
  let output = ''
  child = spawn(process.execPath, ['server.mjs'], {
    cwd: root,
    env: {
      ...process.env,
      DB_HOST: host,
      DB_PORT: process.env.TEST_DB_PORT || '3306',
      DB_USER: process.env.TEST_DB_USER,
      DB_PASSWORD: process.env.TEST_DB_PASSWORD,
      DB_NAME: database,
      DATABASE_SSL: 'false',
      NODE_ENV: 'production',
      RESUME_OAUTH_HANDOFF_SECRET: secret,
      RESUME_INTEGRATION_SECRET: 'local-test-integration-secret',
      PROXY_EMAILS: `${ownerId}@example.invalid`,
      PORT: String(port),
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  child.stdout.on('data', (data) => { output += data.toString() })
  child.stderr.on('data', (data) => { output += data.toString() })
  let ready = false
  for (let attempt = 0; attempt < 100; attempt++) {
    if (child.exitCode !== null) throw new Error(`Test server exited: ${output}`)
    try {
      ready = (await fetch(base)).ok
      if (ready) break
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 100))
    }
  }
  assert.ok(ready, `Test server did not start: ${output}`)

  const cookie = (id, email) => {
    const payload = Buffer.from(JSON.stringify({
      id, email, name: 'Test Member', provider: 'google', subject: id, roles: [],
      expiresAt: Math.floor(Date.now() / 1000) + 3600,
    })).toString('base64url')
    const signature = createHmac('sha256', secret).update(payload).digest('base64url')
    return `rr_auth=${payload}.${signature}`
  }
  const call = async (name, session, data, captureCookie = false) => {
    const response = await fetch(`${base}/_serverFn/${functionId(name)}`, {
      method: data === undefined ? 'GET' : 'POST',
      headers: {
        origin: base,
        cookie: session,
        'x-tsr-serverFn': 'true',
        accept: 'application/json',
        ...(data === undefined ? {} : { 'content-type': 'application/json' }),
      },
      body: data === undefined ? undefined : JSON.stringify(await toJSONAsync({ data })),
    })
    assert.equal(response.status, 200, await response.clone().text())
    const result = fromCrossJSON(await response.json(), {})
    assert.equal(result.error, undefined)
    return captureCookie ? { result: result.result, cookie: response.headers.get('set-cookie') } : result.result
  }

  const owner = cookie(ownerId, `${ownerId}@example.invalid`)
  if (socialUrl) {
    assert.deepEqual(await call('getSocialProviders', ''), ['google', 'github'])
    const login = await call('completeSocialLogin', '', { code: 'x'.repeat(43) }, true)
    assert.equal(login.result.ok, true)
    assert.match(login.cookie, /rr_auth=/)
    const publicUser = await call('getCurrentUser', login.cookie)
    assert.equal(publicUser.id, ownerId)
    assert.deepEqual(publicUser.roles, ['proxy'])
    assert.equal('subject' in publicUser, false)
  }
  const created = await call('createResume', owner, {
    name: '', age: '', nameStyle: 'full', location: '', headline: '',
    objective: 'Database integration test', lookingFor: '', qualities: [],
    likes: [], dislikes: [], dealbreakers: [], loveLanguages: [], experience: [],
    references: [], contact: '', accent: 'rose',
  })
  slug = created.slug
  assert.ok(slug)
  await call('updateEditors', owner, { slug, emails: [editorEmail] })
  const editorResumes = await call('listMyResumes', cookie(editorId, editorEmail))
  assert.ok(editorResumes.some((resume) => resume.slug === slug && resume.role === 'co-editor'))

  const page = await fetch(`${base}/r/${slug}`)
  assert.equal(page.status, 200)
  assert.match(await page.text(), /Database integration test/)

  if (socialUrl) {
    const correction = { legalName: 'Test Member', birthDate: '1991-02-03', sex: 'intersex', attest: true }
    assert.equal((await call('sendToSocialMatch', owner, { slug })).ok, true)
    assert.deepEqual(invitations[0], {
      slug, name: 'Test Member', dateOfBirth: '1990-01-01', sex: 'female',
      memberId: ownerId, provider: 'google', subject: ownerId,
    })
    socialStatus = 503
    await assert.rejects(call('correctIdentity', owner, correction))
    let [profiles] = await pool.execute('SELECT birth_date, sex FROM member_profiles WHERE user_id = ?', [ownerId])
    assert.equal(profiles[0].sex, 'female')
    socialStatus = 204
    assert.equal((await call('correctIdentity', owner, correction)).status, 'verified')
    ;[profiles] = await pool.execute('SELECT birth_date, sex FROM member_profiles WHERE user_id = ?', [ownerId])
    assert.equal(profiles[0].sex, 'intersex')
    assert.equal(profiles[0].birth_date.toISOString().slice(0, 10), '1991-02-03')
    assert.deepEqual(invalidations.slice(0, 2), [{ memberId: ownerId }, { memberId: ownerId }])
    assert.equal((await call('sendToSocialMatch', owner, { slug })).ok, true)
    assert.equal(invitations[1].dateOfBirth, '1991-02-03')
    assert.equal(invitations[1].sex, 'intersex')

    const racingMember = cookie(raceId, `${raceId}@example.invalid`)
    const underage = { ...correction, birthDate: `${new Date().getUTCFullYear() - 10}-01-01` }
    const results = await Promise.allSettled([
      call('submitIdentity', racingMember, correction),
      call('submitIdentity', racingMember, underage),
    ])
    assert.equal(results[1].status, 'fulfilled')
    assert.equal(results[1].value.status, 'refused')
    ;[profiles] = await pool.execute('SELECT refused_at, legal_name, birth_date, sex FROM member_profiles WHERE user_id = ?', [raceId])
    assert.ok(profiles[0].refused_at)
    assert.equal(profiles[0].legal_name, null)
    assert.equal(profiles[0].birth_date, null)
    assert.equal(profiles[0].sex, null)
    await assert.rejects(call('submitIdentity', racingMember, correction))
    assert.equal((await call('correctIdentity', owner, underage)).status, 'refused')
    const hiddenPage = await fetch(`${base}/r/${slug}`)
    assert.equal(hiddenPage.status, 404)
    assert.doesNotMatch(await hiddenPage.text(), /Database integration test/)
  }
})
