import { Router } from 'express'
import { z } from 'zod'
import { requireAuth, requireRole } from '../auth'
import { config } from '../config'
import { HttpError } from '../errors'
import {
  createVoiceSession,
  finishVoiceSession,
  getAssessmentById,
  getVoiceSession,
  hasActiveVoiceSession,
  hasSubmission,
} from '../store'
import { createVoiceTicket } from '../voice/geminiBridge'
import { getVoiceSessionState } from '../voice/sessionService'

const createSessionSchema = z.object({
  assessmentId: z.string().min(1),
  yearsExperience: z.number().int().min(0).max(60),
  aiToolExperience: z.enum(['none', 'basic', 'regular', 'advanced']),
})

export const voiceRouter = Router()

voiceRouter.use(requireAuth, requireRole('sme'))

// Creates a DB-backed voice session and a one-time 60s ticket the browser
// presents when opening the bridge WebSocket. The Gemini key never leaves
// the backend.
voiceRouter.post('/sessions', (req, res, next) => {
  try {
    if (!config.gemini.apiKey) {
      throw new HttpError(
        503,
        'Voice mode is not configured yet (GEMINI_API_KEY missing on the server). You can use the typed form.',
      )
    }
    const input = createSessionSchema.parse(req.body)
    const assessment = getAssessmentById(input.assessmentId)
    if (!assessment || assessment.status !== 'published') {
      throw new HttpError(404, 'Published assessment not found')
    }
    if (hasSubmission(assessment.id, req.user!.id)) {
      throw new HttpError(409, 'You have already submitted this questionnaire')
    }
    if (hasActiveVoiceSession(req.user!.id, assessment.id)) {
      throw new HttpError(409, 'You already have an active voice session for this questionnaire.')
    }
    const session = createVoiceSession({
      smeId: req.user!.id,
      assessmentId: assessment.id,
      model: config.gemini.liveModel,
      firstQuestionId: assessment.questions[0]?.id ?? null,
      yearsExperience: input.yearsExperience,
      aiToolExperience: input.aiToolExperience,
    })
    res.status(201).json({
      sessionId: session.id,
      ticket: createVoiceTicket(session.id, req.user!.id),
      model: session.model,
      wsPath: '/api/voice/live',
      ticketExpiresInSeconds: 60,
    })
  } catch (error) {
    next(error)
  }
})

voiceRouter.get('/sessions/:id', (req, res, next) => {
  try {
    const session = getVoiceSession(req.params.id)
    if (!session || session.smeId !== req.user!.id)
      throw new HttpError(404, 'Voice session not found')
    const assessment = getAssessmentById(session.assessmentId)
    if (!assessment) throw new HttpError(404, 'Assessment not found')
    res.json({ state: getVoiceSessionState(session, assessment), transcript: session.transcript })
  } catch (error) {
    next(error)
  }
})

voiceRouter.post('/sessions/:id/end', (req, res, next) => {
  try {
    const session = getVoiceSession(req.params.id)
    if (!session || session.smeId !== req.user!.id)
      throw new HttpError(404, 'Voice session not found')
    if (session.status === 'active') finishVoiceSession(session.id, 'ended')
    res.json({ ok: true })
  } catch (error) {
    next(error)
  }
})
