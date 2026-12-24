import express from 'express'
import { getRequestListener } from '@hono/node-server'
import { fileURLToPath } from 'node:url'
import server from './dist/server/server.js'

const port = Number(process.env.PORT || '3000')
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be a valid TCP port.')
}

const app = express()
app.use(express.static(fileURLToPath(new URL('./dist/client/', import.meta.url))))
app.use(getRequestListener(server.fetch, { overrideGlobalObjects: false }))
app.listen(port, () => console.log(`Relationship Resume listening on port ${port}.`))
