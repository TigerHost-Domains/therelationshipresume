import { createPool } from 'mysql2/promise'

export function createDatabasePool() {
  const uri = process.env.DATABASE_URL
  const { DB_HOST: host, DB_PORT: port, DB_USER: user, DB_PASSWORD: password, DB_NAME: database } = process.env
  const hasDbSettings = [host, port, user, password, database].some((value) => value !== undefined)
  let connection
  if (hasDbSettings) {
    if (!host || !user || password === undefined || !database) {
      throw new Error('DB_HOST, DB_USER, DB_PASSWORD, and DB_NAME must all be set')
    }
    if (port !== undefined && (!/^\d+$/.test(port) || Number(port) < 1 || Number(port) > 65535)) {
      throw new Error('DB_PORT must be a valid port number')
    }
    connection = { host, port: port === undefined ? 3306 : Number(port), user, password, database }
  } else {
    if (!uri) throw new Error('Set DATABASE_URL or the DB_HOST, DB_USER, DB_PASSWORD, and DB_NAME variables')
    if (new URL(uri).protocol !== 'mysql:') throw new Error('DATABASE_URL must use the mysql:// scheme')
    connection = { uri }
  }

  const ssl = process.env.DATABASE_SSL
  if (ssl && ssl !== 'true' && ssl !== 'false') throw new Error('DATABASE_SSL must be true or false')

  return createPool({
    ...connection,
    timezone: 'Z',
    charset: 'UTF8MB4_BIN',
    socketPath: process.env.DATABASE_SOCKET_PATH,
    ssl: (ssl === 'true' || (ssl === undefined && hasDbSettings)) ? {} : undefined,
  })
}
