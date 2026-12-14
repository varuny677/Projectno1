import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import { ZodError } from 'zod'
import { config } from './config'
import { HttpError } from './errors'
import { aiRouter } from './routes/ai'
import { adoRouter } from './routes/ado'
import { assessmentsRouter } from './routes/assessments'
import { voiceRouter } from './routes/voice'
import { teamsRouter } from './routes/teams'
import { authRouter } from './routes/auth'
import type { NextFunction, Request, Response } from 'express'

export function createApp() {
  const app = express()
  app.use(helmet())
  app.use(cors({ origin: config.corsOrigin }))
  app.use(express.json())

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'project1-backend' })
  })
  app.use('/api/auth', authRouter)
  app.use('/api/assessments', assessmentsRouter)
  app.use('/api/ai', aiRouter)
  app.use('/api/ado', adoRouter)
  app.use('/api/voice', voiceRouter)
  app.use('/api/teams', teamsRouter)

  app.use((_req, res) => {
    res.status(404).json({ error: 'Route not found' })
  })

  app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (error instanceof ZodError) {
      res.status(400).json({ error: 'Validation failed', details: error.flatten() })
      return
    }
    if (error instanceof HttpError) {
      res.status(error.statusCode).json({ error: error.message })
      return
    }
    res.status(500).json({ error: 'Internal server error' })
  })

  return app
}
