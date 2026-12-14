import { Router } from 'express'
import { z } from 'zod'
import { callOpenRouter, generateQuestionnaireDraft } from '../ai'
import { requireAuth, requireRole } from '../auth'

const generateSchema = z.object({
  processTitle: z.string().trim().min(3).max(120),
  processContext: z.string().trim().min(20).max(4000),
})

export const aiRouter = Router()

// Server-side only: the OpenRouter key never leaves the backend.
aiRouter.post('/ping', requireAuth, requireRole('fde'), async (_req, res, next) => {
  try {
    res.json(await callOpenRouter([{ role: 'user', content: 'Reply with exactly: pong' }], 1024, 0))
  } catch (error) {
    next(error)
  }
})

aiRouter.post(
  '/generate-questionnaire',
  requireAuth,
  requireRole('fde'),
  async (req, res, next) => {
    try {
      const { processTitle, processContext } = generateSchema.parse(req.body)
      res.json(await generateQuestionnaireDraft(processTitle, processContext))
    } catch (error) {
      next(error)
    }
  },
)
