import { z } from 'zod'
import { getStoryDesign } from '../ado/client'
import type { StoryDesign } from '../ado/types'
import { HttpError } from '../errors'
import {
  createSubmission,
  finishVoiceSession,
  getAssessmentById,
  getVoiceSession,
  hasSubmission,
  updateVoiceSessionState,
} from '../store'
import type {
  AnswerValue,
  Assessment,
  Question,
  VoiceSession,
  VoiceTranscriptEntry,
} from '../types'

type ToolResult = Record<string, unknown>

const designCache = new Map<string, Promise<StoryDesign | null>>()

function loadDesign(assessment: Assessment): Promise<StoryDesign | null> {
  if (!assessment.adoStoryId) return Promise.resolve(null)
  const cached = designCache.get(assessment.id)
  if (cached) return cached
  const created = getStoryDesign(assessment.adoStoryId).catch(() => null)
  designCache.set(assessment.id, created)
  return created
}

export function toPublicQuestion(question: Question, index: number, total: number) {
  return {
    questionId: question.id,
    type: question.type,
    text: question.text,
    options: question.options,
    index: index + 1,
    total,
  }
}

function currentQuestionOf(assessment: Assessment, session: VoiceSession): Question | null {
  const byId = assessment.questions.find((q) => q.id === session.currentQuestionId)
  if (byId && session.draftAnswers[byId.id] === undefined) return byId
  return assessment.questions.find((q) => session.draftAnswers[q.id] === undefined) ?? null
}

export function getVoiceSessionState(session: VoiceSession, assessment: Assessment) {
  const current = currentQuestionOf(assessment, session)
  const currentIndex = current ? assessment.questions.findIndex((q) => q.id === current.id) : -1
  return {
    sessionId: session.id,
    status: session.status,
    currentQuestion:
      current && currentIndex >= 0
        ? toPublicQuestion(current, currentIndex, assessment.questions.length)
        : null,
    draftAnswers: session.draftAnswers,
    answeredCount: Object.keys(session.draftAnswers).length,
    totalQuestions: assessment.questions.length,
  }
}

function persist(
  session: VoiceSession,
  assessment: Assessment,
  draftAnswers: Record<string, AnswerValue>,
  transcript: VoiceTranscriptEntry[],
): VoiceSession {
  const next = currentQuestionOf(assessment, {
    ...session,
    draftAnswers,
    currentQuestionId: session.currentQuestionId,
  })
  updateVoiceSessionState(session.id, {
    currentQuestionId: next ? next.id : null,
    draftAnswers,
    transcript,
  })
  const updated = getVoiceSession(session.id)
  if (!updated) throw new HttpError(404, 'Voice session not found')
  return updated
}

export function appendVoiceTranscript(
  sessionId: string,
  role: VoiceTranscriptEntry['role'],
  text: string,
): void {
  const trimmed = text.trim()
  if (!trimmed) return
  const session = getVoiceSession(sessionId)
  if (!session) return
  const assessment = getAssessmentById(session.assessmentId)
  if (!assessment) return
  const transcript = [...session.transcript, { role, text: trimmed, at: new Date().toISOString() }]
  persist(session, assessment, session.draftAnswers, transcript)
}

const likertPhrases: [string, number][] = [
  ['strongly agree', 5],
  ['strongly disagree', 1],
  ['agree', 4],
  ['disagree', 2],
  ['neutral', 3],
]

function canonicalAnswer(
  question: Question,
  value: string | number,
): { ok: true; value: AnswerValue } | { ok: false; error: string } {
  if (question.type === 'mcq') {
    const wanted = String(value).trim().toLowerCase()
    const exact = question.options.find((option) => option.toLowerCase() === wanted)
    if (exact) return { ok: true, value: exact }
    const partial = question.options.filter(
      (option) => option.toLowerCase().includes(wanted) || wanted.includes(option.toLowerCase()),
    )
    if (partial.length === 1) return { ok: true, value: partial[0] }
    return {
      ok: false,
      error: 'That does not clearly match one of the options: ' + question.options.join(' | '),
    }
  }
  if (typeof value === 'number') {
    return Number.isInteger(value) && value >= 1 && value <= 5
      ? { ok: true, value }
      : { ok: false, error: 'Statement answers must be a whole number from 1 to 5.' }
  }
  const text = value.trim().toLowerCase()
  const numeric = Number(text)
  if (text !== '' && Number.isInteger(numeric) && numeric >= 1 && numeric <= 5)
    return { ok: true, value: numeric }
  for (const [phrase, score] of likertPhrases) {
    if (text.includes(phrase)) return { ok: true, value: score }
  }
  return {
    ok: false,
    error:
      'Ask the SME to answer as a number 1-5 or with strongly disagree / disagree / neutral / agree / strongly agree.',
  }
}

const recordArgsSchema = z.object({
  questionId: z.string(),
  value: z.union([z.string(), z.number()]),
  confirmed: z.boolean(),
  rationale: z.string().optional(),
})
const searchArgsSchema = z.object({ query: z.string().trim().min(2).max(300) })
const completeArgsSchema = z.object({ confirmed: z.boolean() })

function corpusSegments(assessment: Assessment, design: StoryDesign | null) {
  const segments: { source: string; text: string }[] = [
    { source: 'Questionnaire', text: assessment.title + '. ' + assessment.description },
    ...assessment.questions.map((q, i) => ({
      source: 'Question ' + (i + 1),
      text: q.text + (q.options.length ? ' Options: ' + q.options.join(' | ') : ''),
    })),
  ]
  if (design) {
    segments.push({ source: 'Story description', text: design.descriptionText })
    segments.push({ source: 'Acceptance criteria', text: design.acceptanceCriteriaText })
    design.comments.forEach((comment) =>
      segments.push({ source: 'Story comment by ' + comment.author, text: comment.text }),
    )
    design.attachments.forEach((attachment) =>
      segments.push({
        source: 'Attachment ' + attachment.fileName,
        text: attachment.extractedText,
      }),
    )
  }
  return segments.filter((segment) => segment.text.trim().length > 0)
}

async function searchContext(assessment: Assessment, query: string): Promise<ToolResult> {
  const design = await loadDesign(assessment)
  const terms = [
    ...new Set(
      query
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((term) => term.length > 2),
    ),
  ]
  const scored = corpusSegments(assessment, design)
    .map((segment) => {
      const lower = segment.text.toLowerCase()
      let score = 0
      let firstIndex = -1
      for (const term of terms) {
        const index = lower.indexOf(term)
        if (index >= 0) {
          score++
          if (firstIndex === -1) firstIndex = index
        }
      }
      return { ...segment, score, firstIndex }
    })
    .filter((segment) => segment.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
  if (scored.length === 0) {
    return {
      snippets: [],
      note: 'No matching context found. Ask a neutral follow-up instead of inventing details.',
    }
  }
  return {
    snippets: scored.map((segment) => ({
      source: segment.source,
      excerpt:
        (segment.firstIndex > 200 ? '...' : '') +
        segment.text
          .slice(Math.max(0, segment.firstIndex - 200), segment.firstIndex + 500)
          .replace(/\s+/g, ' '),
    })),
  }
}

export async function executeVoiceTool(
  sessionId: string,
  name: string,
  args: unknown,
): Promise<ToolResult> {
  const session = getVoiceSession(sessionId)
  if (!session) throw new HttpError(404, 'Voice session not found')
  const assessment = getAssessmentById(session.assessmentId)
  if (!assessment) throw new HttpError(404, 'Assessment not found')
  if (session.status !== 'active') return { error: 'This voice session has ended.' }

  if (name === 'get_current_question') {
    const current = currentQuestionOf(assessment, session)
    if (!current)
      return {
        done: true,
        answeredCount: Object.keys(session.draftAnswers).length,
        totalQuestions: assessment.questions.length,
      }
    const index = assessment.questions.findIndex((q) => q.id === current.id)
    return { done: false, question: toPublicQuestion(current, index, assessment.questions.length) }
  }

  if (name === 'search_question_context') {
    const parsed = searchArgsSchema.safeParse(args)
    if (!parsed.success) return { error: 'Provide a short search query.' }
    return searchContext(assessment, parsed.data.query)
  }

  if (name === 'record_answer') {
    const parsed = recordArgsSchema.safeParse(args)
    if (!parsed.success) return { error: 'Invalid record_answer arguments.' }
    if (!parsed.data.confirmed) {
      return {
        recorded: false,
        error:
          'Not confirmed yet. Repeat your interpretation and ask the SME to confirm before recording.',
      }
    }
    const current = currentQuestionOf(assessment, session)
    if (!current) return { recorded: false, error: 'All questions are already answered.' }
    if (parsed.data.questionId !== current.id) {
      return {
        recorded: false,
        error: 'That is not the current question. Ask the current question instead.',
      }
    }
    const canonical = canonicalAnswer(current, parsed.data.value)
    if (!canonical.ok) return { recorded: false, error: canonical.error }
    const draftAnswers = { ...session.draftAnswers, [current.id]: canonical.value }
    const transcript = [
      ...session.transcript,
      {
        role: 'system' as const,
        text: 'Recorded answer (confirmed): ' + String(canonical.value),
        at: new Date().toISOString(),
      },
    ]
    const updated = persist(session, assessment, draftAnswers, transcript)
    const next = currentQuestionOf(assessment, updated)
    return {
      recorded: true,
      questionId: current.id,
      value: canonical.value,
      answeredCount: Object.keys(draftAnswers).length,
      totalQuestions: assessment.questions.length,
      nextQuestion: next
        ? toPublicQuestion(
            next,
            assessment.questions.findIndex((q) => q.id === next.id),
            assessment.questions.length,
          )
        : null,
    }
  }

  if (name === 'complete_questionnaire') {
    const parsed = completeArgsSchema.safeParse(args)
    if (!parsed.success) return { error: 'Invalid complete_questionnaire arguments.' }
    if (!parsed.data.confirmed) {
      return {
        submitted: false,
        error: 'Ask the SME to explicitly confirm submission before completing.',
      }
    }
    const missing = assessment.questions.filter((q) => session.draftAnswers[q.id] === undefined)
    if (missing.length > 0) {
      return {
        submitted: false,
        missingQuestionIds: missing.map((q) => q.id),
        error: 'Some questions are still unanswered.',
      }
    }
    if (hasSubmission(assessment.id, session.smeId)) {
      return { submitted: false, error: 'This questionnaire was already submitted.' }
    }
    // Voice profile fields were confirmed at session start; smoke-level defaults are
    // replaced by the SME profile values passed in via the session creation profile.
    const submission = createSubmission({
      assessmentId: assessment.id,
      smeId: session.smeId,
      yearsExperience: session.yearsExperience,
      aiToolExperience: session.aiToolExperience,
      answers: session.draftAnswers,
    })
    designCache.delete(assessment.id)
    finishVoiceSession(session.id, 'completed')
    return { submitted: true, submissionId: submission.id }
  }

  return { error: 'Unknown tool: ' + name }
}

export function buildVoiceSystemPrompt(assessment: Assessment, smeName: string): string {
  return [
    'You are a neutral interviewer running a short discovery questionnaire for an FDE.',
    'You are speaking aloud with ' +
      smeName +
      ', an SME (subject matter expert). Speak English only.',
    'Ask exactly one question at a time. Never mention tools, scores, segments, or other SMEs.',
    'Never reveal or hint at other people answers, expected answers, or any senior view.',
    '',
    'Flow:',
    '1. Greet briefly, say this is private, takes about five minutes, and typed form remains available.',
    '2. Call get_current_question and ask that question in plain spoken words.',
    '   For MCQ, read the question then the options briefly. For statements, ask them to answer',
    '   strongly disagree, disagree, neutral, agree, or strongly agree (numbers 1-5 also fine).',
    '3. After the SME answers, repeat back only your interpretation (for core MCQ, say the exact',
    '   option wording you would record; for statements, say the level) and ask: Shall I record that?',
    '4. Only after an explicit yes, call record_answer with confirmed=true. If they correct you,',
    '   repeat the corrected version and confirm again.',
    '5. If an answer is vague, ask ONE neutral probe: a recent example, whether it varies by case/site/role,',
    '   or what happens in exceptions. You may call search_question_context to ground a probe in the',
    '   story/questionnaire material, but never read long extracts aloud and never invent facts.',
    '6. Continue until get_current_question reports done. Then summarise the count and ask for explicit',
    '   confirmation to submit. Only then call complete_questionnaire with confirmed=true.',
    'If the SME says stop/end, politely end without submitting. If asked to repeat, repeat the current question.',
    'Keep every turn short and conversational.',
    '',
    'Questionnaire: ' + assessment.title,
    'Instructions shown to the SME: ' + assessment.description,
  ].join('\n')
}
