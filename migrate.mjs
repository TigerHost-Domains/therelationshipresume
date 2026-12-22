import { drizzle } from 'drizzle-orm/mysql2'
import { migrate } from 'drizzle-orm/mysql2/migrator'
import { createDatabasePool } from './db/connection.mjs'

const pool = createDatabasePool()
try {
  await migrate(drizzle({ client: pool }), { migrationsFolder: './db/migrations' })
} finally {
  await pool.end()
}
console.log('Migrations applied')
