import { drizzle } from 'drizzle-orm/mysql2'
import { createDatabasePool } from './connection.mjs'
import * as schema from './schema.js'

export const pool = createDatabasePool()
export const db = drizzle({ client: pool, schema, mode: 'default' })
