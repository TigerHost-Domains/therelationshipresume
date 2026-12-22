import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { createDatabasePool } from '../db/connection.mjs'

const keys = ['DATABASE_URL', 'DATABASE_SSL', 'DATABASE_SOCKET_PATH', 'DB_HOST', 'DB_PORT', 'DB_USER', 'DB_PASSWORD', 'DB_NAME']
const original = Object.fromEntries(keys.map((key) => [key, process.env[key]]))

function setEnvironment(values) {
  for (const key of keys) delete process.env[key]
  Object.assign(process.env, values)
}

afterEach(() => {
  for (const key of keys) {
    if (original[key] === undefined) delete process.env[key]
    else process.env[key] = original[key]
  }
})

test('uses GoDaddy variables with verified TLS and takes precedence over DATABASE_URL', async () => {
  setEnvironment({
    DATABASE_URL: 'postgres://old-configuration',
    DB_HOST: 'db.example.invalid',
    DB_USER: 'test-user',
    DB_PASSWORD: 'test-password',
    DB_NAME: 'test-database',
  })
  const pool = createDatabasePool()
  try {
    const config = pool.pool.config.connectionConfig
    assert.equal(config.host, 'db.example.invalid')
    assert.equal(config.port, 3306)
    assert.equal(config.user, 'test-user')
    assert.equal(config.password, 'test-password')
    assert.equal(config.database, 'test-database')
    assert.ok(config.ssl)
    assert.notEqual(config.ssl.rejectUnauthorized, false)
  } finally {
    await pool.end()
  }
})

test('accepts a custom port and explicitly disabled TLS for local databases', async () => {
  setEnvironment({
    DB_HOST: '127.0.0.1',
    DB_PORT: '3307',
    DB_USER: 'test-user',
    DB_PASSWORD: '',
    DB_NAME: 'test-database',
    DATABASE_SSL: 'false',
  })
  const pool = createDatabasePool()
  try {
    assert.equal(pool.pool.config.connectionConfig.port, 3307)
    assert.equal(pool.pool.config.connectionConfig.ssl, false)
  } finally {
    await pool.end()
  }
})

test('rejects incomplete or invalid GoDaddy variables instead of falling back', () => {
  setEnvironment({ DATABASE_URL: 'mysql://localhost/test', DB_HOST: 'localhost' })
  assert.throws(() => createDatabasePool(), /DB_HOST, DB_USER, DB_PASSWORD, and DB_NAME/)
  setEnvironment({ DB_HOST: 'localhost', DB_USER: 'user', DB_PASSWORD: 'password', DB_NAME: 'test', DB_PORT: '3306oops' })
  assert.throws(() => createDatabasePool(), /DB_PORT/)
})

test('continues to support DATABASE_URL', async () => {
  setEnvironment({ DATABASE_URL: 'mysql://user:password@localhost:3307/test' })
  const pool = createDatabasePool()
  try {
    assert.equal(pool.pool.config.connectionConfig.port, 3307)
    assert.equal(pool.pool.config.connectionConfig.database, 'test')
    assert.equal(pool.pool.config.connectionConfig.ssl, false)
  } finally {
    await pool.end()
  }
})
