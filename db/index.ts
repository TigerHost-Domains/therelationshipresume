import '@tanstack/react-start/server-only'
import { drizzle } from 'drizzle-orm/mysql2'
import mysql from 'mysql2/promise'
import * as schema from './schema.js'

const required = (name: string) => {
  const value = process.env[name]
  if (!value) throw new Error(`${name} must be configured for the Resume database.`)
  return value
}

const port = Number(process.env.DB_PORT || '3306')
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('DB_PORT must be a valid TCP port.')
}

const pool = mysql.createPool({
  host: required('DB_HOST'),
  port,
  user: required('DB_USER'),
  password: required('DB_PASSWORD'),
  database: required('DB_NAME'),
  timezone: 'Z',
  charset: 'utf8mb4',
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: true } : undefined,
})

export const db = drizzle({ client: pool, schema, mode: 'default' })
