import { Router } from 'express'
import { z } from 'zod'
import { requireAuth, requireRole } from '../auth'
import { HttpError } from '../errors'
import {
  createAssessment,
  createSubmission,
  getAssessmentById,
  hasSubmission,
  listAssessmentsForUser,
  listSubmissions,
} from '../store'
import type { Assessment, Question, Submission } from '../types'

const questionSchema = z
  .object({
    type: z.enum(['mcq', 'statement']),
    text: z.string().trim().min(5),
    options: z.array(z.string().trim().min(1)).optional(),
  })
  .superRefine((question, ctx) => {
    if (question.type === 'mcq' && (!question.options || question.options.length < 2)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'MCQ questions need at least 2 options',
        path: ['options'],
      })
    }
  })

const createAssessmentSchema = z.object({
  title: z.string().trim().min(3),
  description: z.string().trim().min(1),
  status: z.enum(['draft', 'published']).default('draft'),
  questions: z.array(questionSchema).min(1).max(20),
  adoStoryId: z.string().trim().max(64).optional(),
  adoStoryTitle: z.string().trim().max(300).optional(),
  adoSource: z.enum(['demo', 'ado']).optional(),
  teamsMeetingId: z.string().trim().max(400).optional(),
  teamsMeetingTitle: z.string().trim().max(300).optional(),
  teamsSource: z.enum(['demo', 'graph']).optional(),
})

const submitSchema = z.object({
  yearsExperience: z.number().int().min(0).max(60),
  aiToolExperience: z.enum(['none', 'basic', 'regular', 'advanced']),
  answers: z.record(z.string(), z.union([z.string(), z.number()])),
})

export const assessmentsRouter = Router()

assessmentsRouter.use(requireAuth)

assessmentsRouter.get('/', (req, res) => {
  res.json({ assessments: listAssessmentsForUser(req.user!) })
})

assessmentsRouter.get('/:id', (req, res, next) => {
  try {
    const assessment = getAssessmentById(req.params.id)
    if (!assessment || (req.user!.role === 'sme' && assessment.status !== 'published')) {
      throw new HttpError(404, 'Assessment not found')
    }
    res.json({ assessment })
  } catch (error) {
    next(error)
  }
})

assessmentsRouter.post('/', requireRole('fde'), (req, res, next) => {
  try {
    const input = createAssessmentSchema.parse(req.body)
    const assessment = createAssessment(input, req.user!.id)
    res.status(201).json({ assessment })
  } catch (error) {
    next(error)
  }
})

function validateAnswers(assessment: Assessment, answers: Record<string, string | number>): void {
  for (const question of assessment.questions) {
    const value = answers[question.id]
    if (value === undefined || value === '') {
      throw new HttpError(400, 'Missing answer for question: ' + question.text)
    }
    if (question.type === 'mcq' && !question.options.includes(String(value))) {
      throw new HttpError(400, 'Invalid MCQ answer for question: ' + question.text)
    }
    if (question.type === 'statement') {
      const numeric = Number(value)
      if (!Number.isInteger(numeric) || numeric < 1 || numeric > 5) {
        throw new HttpError(
          400,
          'Statement answers must be a whole number from 1 to 5: ' + question.text,
        )
      }
    }
  }
}

assessmentsRouter.post('/:id/submit', requireRole('sme'), (req, res, next) => {
  try {
    const input = submitSchema.parse(req.body)
    const assessment = getAssessmentById(req.params.id)
    if (!assessment || assessment.status !== 'published') {
      throw new HttpError(404, 'Published assessment not found')
    }
    if (hasSubmission(assessment.id, req.user!.id)) {
      throw new HttpError(409, 'You have already submitted this questionnaire')
    }
    validateAnswers(assessment, input.answers)
    const submission = createSubmission({
      assessmentId: assessment.id,
      smeId: req.user!.id,
      yearsExperience: input.yearsExperience,
      aiToolExperience: input.aiToolExperience,
      answers: input.answers,
    })
    res.status(201).json({ submission })
  } catch (error) {
    next(error)
  }
})

interface SegmentSummary {
  label: string
  total: number
  distribution: { label: string; count: number }[]
  average: number | null
  agreePercent: number | null
}

interface QuestionSummary {
  question: Question
  total: number
  distribution: { label: string; count: number }[]
  average: number | null
  agreePercent: number | null
  segments: {
    byExperience: SegmentSummary[]
    byAiExperience: SegmentSummary[]
  }
}

function summarizeQuestionBase(
  question: Question,
  submissions: Submission[],
): Omit<QuestionSummary, 'segments'> {
  const values = submissions
    .map((submission) => submission.answers[question.id])
    .filter((value) => value !== undefined)
  if (question.type === 'mcq') {
    return {
      question,
      total: values.length,
      distribution: question.options.map((option) => ({
        label: option,
        count: values.filter((value) => value === option).length,
      })),
      average: null,
      agreePercent: null,
    }
  }
  const numericValues = values.map(Number)
  const agreeCount = numericValues.filter((value) => value >= 4).length
  return {
    question,
    total: values.length,
    distribution: [1, 2, 3, 4, 5].map((score) => ({
      label: String(score),
      count: numericValues.filter((value) => value === score).length,
    })),
    average:
      numericValues.length > 0
        ? Math.round(
            (numericValues.reduce((sum, value) => sum + value, 0) / numericValues.length) * 100,
          ) / 100
        : null,
    agreePercent:
      numericValues.length > 0 ? Math.round((agreeCount / numericValues.length) * 100) : null,
  }
}

function summarizeWithSegments(question: Question, submissions: Submission[]): QuestionSummary {
  const base = summarizeQuestionBase(question, submissions)
  const segment = (label: string, subset: Submission[]): SegmentSummary => {
    const result = summarizeQuestionBase(question, subset)
    return {
      label,
      total: result.total,
      distribution: result.distribution,
      average: result.average,
      agreePercent: result.agreePercent,
    }
  }
  return {
    ...base,
    segments: {
      byExperience: [
        segment(
          '0-4 years',
          submissions.filter((s) => s.yearsExperience <= 4),
        ),
        segment(
          '5-9 years',
          submissions.filter((s) => s.yearsExperience >= 5 && s.yearsExperience <= 9),
        ),
        segment(
          '10+ years',
          submissions.filter((s) => s.yearsExperience >= 10),
        ),
      ],
      byAiExperience: (['none', 'basic', 'regular', 'advanced'] as const).map((level) =>
        segment(
          level,
          submissions.filter((s) => s.aiToolExperience === level),
        ),
      ),
    },
  }
}

assessmentsRouter.get('/:id/summary', requireRole('fde'), (req, res, next) => {
  try {
    const assessment = getAssessmentById(req.params.id)
    if (!assessment) throw new HttpError(404, 'Assessment not found')
    const submissions = listSubmissions(assessment.id)
    res.json({
      assessment,
      totalSubmissions: submissions.length,
      questions: assessment.questions.map((question) =>
        summarizeWithSegments(question, submissions),
      ),
      submissionsByExperience: submissions.map((submission) => ({
        yearsExperience: submission.yearsExperience,
        aiToolExperience: submission.aiToolExperience,
        submittedAt: submission.submittedAt,
      })),
    })
  } catch (error) {
    next(error)
  }
})
