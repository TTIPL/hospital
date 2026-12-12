import cors from 'cors'
import express from 'express'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import apiRoutes from './routes/apiRoutes.js'
import { closeDatabase, connectDatabase } from './config/database.js'

const app = express()
const port = Number(process.env.PORT || 4000)
const clientBuildDirectory = fileURLToPath(new URL('../dist/', import.meta.url))
const clientIndexFile = resolve(clientBuildDirectory, 'index.html')

app.use(cors())
app.use(express.json({ limit: '15mb' }))
app.use('/api', apiRoutes)
app.use('/api', (_req, res) => res.status(404).json({ error: 'API route not found' }))

if (existsSync(clientIndexFile)) {
  app.use(express.static(clientBuildDirectory))
  app.get(/.*/, (req, res, next) => {
    if (!req.accepts('html')) return next()
    res.sendFile(clientIndexFile, (error) => {
      if (error) next(error)
    })
  })
}

app.use((error, _req, res, _next) => {
  console.error(error)
  const status = error.status || (error.type === 'entity.parse.failed' || error.code === 'ER_NO_REFERENCED_ROW_2'
    ? 400
    : error.code === 'ER_ROW_IS_REFERENCED_2' ? 409 : 500)
  const message = error.type === 'entity.parse.failed'
    ? 'Invalid JSON request body'
    : error.code === 'ER_NO_REFERENCED_ROW_2'
      ? 'One or more relationship IDs do not exist'
      : error.code === 'ER_ROW_IS_REFERENCED_2'
        ? 'This record is referenced by other records'
        : 'Internal server error'
  res.status(status).json({ error: status === 500 ? message : error.message || message })
})

async function startServer() {
  const { databaseName } = await connectDatabase()
  const server = app.listen(port, () => {
    console.log(`Wellnest web app and API listening on port ${port}`)
    console.log(`MySQL database ready: ${databaseName}`)
  })

  const shutdown = async () => {
    server.close(async () => {
      await closeDatabase()
      process.exit(0)
    })
  }
  process.on('SIGINT', shutdown)
  process.on('SIGTERM', shutdown)
}

startServer().catch((error) => {
  console.error('Unable to start the API. Check the MySQL host, port, user, and password.', error.message)
  process.exitCode = 1
})