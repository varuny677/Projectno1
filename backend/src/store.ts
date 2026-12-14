import bcrypt from 'bcryptjs'
import crypto from 'node:crypto'
import { db } from './db'
import type {
  AiToolExperience,
  AnswerValue,
  Assessment,
  AssessmentStatus,
  AssessmentSummaryItem,
  PublicUser,
  Question,
  QuestionType,
  Role,
  StoredUser,
  Submission,
  VoiceSession,
  VoiceTranscriptEntry,
} from './types'

interface UserRow {
  id: string
  name: string
  email: string
  password_hash: string
  role: Role
  title: string
  years_experience: number | null
  ai_tool_experience: AiToolExperience | null
}

interface AssessmentRow {
  id: string
  title: string
  description: string
  status: AssessmentStatus
  created_by: string
  ado_story_id: string | null
  ado_story_title: string | null
  ado_source: string | null
  teams_meeting_id: string | null
  teams_meeting_title: string | null
  teams_source: string | null
  created_at: string
}

interface QuestionRow {
  id: string
  type: QuestionType
  text: string
  options_json: string
}

export interface CreateQuestionInput {
  type: QuestionType
  text: string
  options?: string[]
}

export interface CreateAssessmentInput {
  title: string
  description: string
  status: AssessmentStatus
  questions: CreateQuestionInput[]
  adoStoryId?: string
  adoStoryTitle?: string
  adoSource?: 'demo' | 'ado'
  teamsMeetingId?: string
  teamsMeetingTitle?: string
  teamsSource?: 'demo' | 'graph'
}

function toStoredUser(row: UserRow): StoredUser {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    title: row.title,
    yearsExperience: row.years_experience,
    aiToolExperience: row.ai_tool_experience,
    passwordHash: row.password_hash,
  }
}

export function toPublicUser(user: StoredUser): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    title: user.title,
    yearsExperience: user.yearsExperience,
    aiToolExperience: user.aiToolExperience,
  }
}

export function findUserByEmail(email: string): StoredUser | undefined {
  const row = db.prepare('SELECT * FROM users WHERE email = ?').get(email.toLowerCase()) as
    UserRow | undefined
  return row ? toStoredUser(row) : undefined
}

export function findUserById(id: string): StoredUser | undefined {
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as UserRow | undefined
  return row ? toStoredUser(row) : undefined
}

function listQuestions(assessmentId: string): Question[] {
  const rows = db
    .prepare('SELECT * FROM questions WHERE assessment_id = ? ORDER BY sort_order ASC')
    .all(assessmentId) as QuestionRow[]
  return rows.map((row) => ({
    id: row.id,
    type: row.type,
    text: row.text,
    options: JSON.parse(row.options_json) as string[],
  }))
}

function toAssessment(row: AssessmentRow): Assessment {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    status: row.status,
    createdBy: row.created_by,
    adoStoryId: row.ado_story_id,
    adoStoryTitle: row.ado_story_title,
    adoSource: row.ado_source,
    teamsMeetingId: row.teams_meeting_id,
    teamsMeetingTitle: row.teams_meeting_title,
    teamsSource: row.teams_source,
    questions: listQuestions(row.id),
    createdAt: row.created_at,
  }
}

function withMeta(assessment: Assessment, smeId?: string): AssessmentSummaryItem {
  const submissionRow = db
    .prepare('SELECT COUNT(*) AS c FROM submissions WHERE assessment_id = ?')
    .get(assessment.id) as { c: number }
  const submittedRow = smeId
    ? db
        .prepare('SELECT id FROM submissions WHERE assessment_id = ? AND sme_id = ?')
        .get(assessment.id, smeId)
    : undefined
  return {
    ...assessment,
    questionCount: assessment.questions.length,
    submissionCount: Number(submissionRow.c),
    submittedByMe: Boolean(submittedRow),
  }
}

export function listAssessmentsForUser(user: PublicUser): AssessmentSummaryItem[] {
  const rows = db
    .prepare('SELECT * FROM assessments ORDER BY created_at DESC')
    .all() as AssessmentRow[]
  return rows
    .map(toAssessment)
    .filter((assessment) => user.role === 'fde' || assessment.status === 'published')
    .map((assessment) => withMeta(assessment, user.role === 'sme' ? user.id : undefined))
}

export function getAssessmentById(id: string): Assessment | undefined {
  const row = db.prepare('SELECT * FROM assessments WHERE id = ?').get(id) as
    AssessmentRow | undefined
  return row ? toAssessment(row) : undefined
}

export function getAssessmentSummaryItem(
  id: string,
  smeId?: string,
): AssessmentSummaryItem | undefined {
  const assessment = getAssessmentById(id)
  return assessment ? withMeta(assessment, smeId) : undefined
}

export function createAssessment(input: CreateAssessmentInput, createdBy: string): Assessment {
  const id = crypto.randomUUID()
  const insertAssessment = db.prepare(
    'INSERT INTO assessments (id, title, description, status, created_by, ado_story_id, ado_story_title, ado_source, teams_meeting_id, teams_meeting_title, teams_source) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
  )
  const insertQuestion = db.prepare(
    'INSERT INTO questions (id, assessment_id, type, text, options_json, sort_order) VALUES (?, ?, ?, ?, ?, ?)',
  )
  db.transaction(() => {
    insertAssessment.run(
      id,
      input.title,
      input.description,
      input.status,
      createdBy,
      input.adoStoryId ?? null,
      input.adoStoryTitle ?? null,
      input.adoSource ?? null,
      input.teamsMeetingId ?? null,
      input.teamsMeetingTitle ?? null,
      input.teamsSource ?? null,
    )
    input.questions.forEach((question, index) => {
      insertQuestion.run(
        crypto.randomUUID(),
        id,
        question.type,
        question.text,
        JSON.stringify(question.type === 'mcq' ? (question.options ?? []) : []),
        index,
      )
    })
  })()
  const created = getAssessmentById(id)
  if (!created) throw new Error('Failed to create assessment')
  return created
}

export function hasSubmission(assessmentId: string, smeId: string): boolean {
  const row = db
    .prepare('SELECT id FROM submissions WHERE assessment_id = ? AND sme_id = ?')
    .get(assessmentId, smeId)
  return Boolean(row)
}

export function createSubmission(input: {
  assessmentId: string
  smeId: string
  yearsExperience: number
  aiToolExperience: AiToolExperience
  answers: Record<string, AnswerValue>
}): Submission {
  const id = crypto.randomUUID()
  const submittedAt = new Date().toISOString()
  db.transaction(() => {
    db.prepare(
      'INSERT INTO submissions (id, assessment_id, sme_id, years_experience, ai_tool_experience, submitted_at) VALUES (?, ?, ?, ?, ?, ?)',
    ).run(
      id,
      input.assessmentId,
      input.smeId,
      input.yearsExperience,
      input.aiToolExperience,
      submittedAt,
    )
    const insertAnswer = db.prepare(
      'INSERT INTO answers (submission_id, question_id, value_json) VALUES (?, ?, ?)',
    )
    for (const [questionId, value] of Object.entries(input.answers)) {
      insertAnswer.run(id, questionId, JSON.stringify(value))
    }
  })()
  return { id, ...input, submittedAt }
}

export function listSubmissions(assessmentId: string): Submission[] {
  const rows = db
    .prepare('SELECT * FROM submissions WHERE assessment_id = ? ORDER BY submitted_at ASC')
    .all(assessmentId) as {
    id: string
    assessment_id: string
    sme_id: string
    years_experience: number
    ai_tool_experience: AiToolExperience
    submitted_at: string
  }[]
  return rows.map((row) => {
    const answerRows = db
      .prepare('SELECT question_id, value_json FROM answers WHERE submission_id = ?')
      .all(row.id) as { question_id: string; value_json: string }[]
    const answers: Record<string, AnswerValue> = {}
    for (const answer of answerRows) {
      answers[answer.question_id] = JSON.parse(answer.value_json) as AnswerValue
    }
    return {
      id: row.id,
      assessmentId: row.assessment_id,
      smeId: row.sme_id,
      yearsExperience: row.years_experience,
      aiToolExperience: row.ai_tool_experience,
      answers,
      submittedAt: row.submitted_at,
    }
  })
}

interface SeedUser {
  name: string
  email: string
  password: string
  role: Role
  title: string
  yearsExperience: number | null
  aiToolExperience: AiToolExperience | null
}

// Demo-only seed accounts for iteration 1. Replace with a real user-management flow later.
const seedUsers: SeedUser[] = [
  {
    name: 'Aarav Mehta',
    email: 'fde@demo.local',
    password: 'Fde@123',
    role: 'fde',
    title: 'Forward Deployed Engineer',
    yearsExperience: null,
    aiToolExperience: 'regular',
  },
  {
    name: 'Priya Nair',
    email: 'sme@demo.local',
    password: 'Sme@123',
    role: 'sme',
    title: 'SME — Operations',
    yearsExperience: 12,
    aiToolExperience: 'regular',
  },
  {
    name: 'Rohan Verma',
    email: 'sme2@demo.local',
    password: 'Sme@123',
    role: 'sme',
    title: 'SME — Field Service',
    yearsExperience: 4,
    aiToolExperience: 'basic',
  },
]

export function seedDatabase(): void {
  const userCount = db.prepare('SELECT COUNT(*) AS c FROM users').get() as { c: number }
  if (Number(userCount.c) === 0) {
    const insertUser = db.prepare(
      'INSERT INTO users (id, name, email, password_hash, role, title, years_experience, ai_tool_experience) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    )
    db.transaction(() => {
      for (const user of seedUsers) {
        insertUser.run(
          crypto.randomUUID(),
          user.name,
          user.email,
          bcrypt.hashSync(user.password, 10),
          user.role,
          user.title,
          user.yearsExperience,
          user.aiToolExperience,
        )
      }
    })()
  }

  const assessmentCount = db.prepare('SELECT COUNT(*) AS c FROM assessments').get() as { c: number }
  if (Number(assessmentCount.c) === 0) {
    const fde = findUserByEmail('fde@demo.local')
    if (!fde) throw new Error('Seed FDE user missing')
    createAssessment(
      {
        title: 'Process discovery — how the work really gets done',
        description:
          'A short, private questionnaire for SMEs. Answer from your own real cases — there is no group consensus to match.',
        status: 'published',
        questions: [
          {
            type: 'mcq',
            text: 'How do you usually complete this task in practice?',
            options: [
              'I follow the documented process exactly',
              'I follow it, with frequent practical workarounds',
              'I mostly rely on my own experience',
              'It varies a lot from case to case',
            ],
          },
          {
            type: 'statement',
            text: 'The documented process describes the real work accurately enough for a newcomer to follow.',
          },
          {
            type: 'statement',
            text: 'Exceptions and non-standard cases are a common part of this work.',
          },
          {
            type: 'statement',
            text: 'Most steps in this process could be automated without human judgement.',
          },
          {
            type: 'mcq',
            text: 'What most often blocks the work from going smoothly?',
            options: [
              'Missing or late information',
              'System or access issues',
              'Judgement needed for exceptions',
              'Approvals and hand-offs',
              'Nothing much — it usually runs fine',
            ],
          },
          {
            type: 'statement',
            text: 'I am confident my answers above reflect how this work actually happens day to day.',
          },
        ],
      },
      fde.id,
    )
  }
}

interface VoiceSessionRow {
  id: string
  sme_id: string
  assessment_id: string
  provider: string
  model: string
  status: VoiceSession['status']
  current_question_id: string | null
  years_experience: number
  ai_tool_experience: AiToolExperience
  draft_answers_json: string
  transcript_json: string
  created_at: string
  updated_at: string
  ended_at: string | null
}

function toVoiceSession(row: VoiceSessionRow): VoiceSession {
  return {
    id: row.id,
    smeId: row.sme_id,
    assessmentId: row.assessment_id,
    provider: row.provider,
    model: row.model,
    status: row.status,
    currentQuestionId: row.current_question_id,
    yearsExperience: row.years_experience,
    aiToolExperience: row.ai_tool_experience,
    draftAnswers: JSON.parse(row.draft_answers_json) as Record<string, AnswerValue>,
    transcript: JSON.parse(row.transcript_json) as VoiceTranscriptEntry[],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    endedAt: row.ended_at,
  }
}

export function createVoiceSession(input: {
  smeId: string
  assessmentId: string
  model: string
  firstQuestionId: string | null
  yearsExperience: number
  aiToolExperience: AiToolExperience
}): VoiceSession {
  const id = crypto.randomUUID()
  db.prepare(
    'INSERT INTO voice_sessions (id, sme_id, assessment_id, model, current_question_id, years_experience, ai_tool_experience) VALUES (?, ?, ?, ?, ?, ?, ?)',
  ).run(
    id,
    input.smeId,
    input.assessmentId,
    input.model,
    input.firstQuestionId,
    input.yearsExperience,
    input.aiToolExperience,
  )
  const created = getVoiceSession(id)
  if (!created) throw new Error('Failed to create voice session')
  return created
}

export function getVoiceSession(id: string): VoiceSession | undefined {
  const row = db.prepare('SELECT * FROM voice_sessions WHERE id = ?').get(id) as
    VoiceSessionRow | undefined
  return row ? toVoiceSession(row) : undefined
}

export function hasActiveVoiceSession(smeId: string, assessmentId: string): boolean {
  const row = db
    .prepare(
      "SELECT id FROM voice_sessions WHERE sme_id = ? AND assessment_id = ? AND status = 'active'",
    )
    .get(smeId, assessmentId)
  return Boolean(row)
}

export function updateVoiceSessionState(
  id: string,
  patch: {
    currentQuestionId: string | null
    draftAnswers: Record<string, AnswerValue>
    transcript: VoiceTranscriptEntry[]
  },
): void {
  db.prepare(
    'UPDATE voice_sessions SET current_question_id = ?, draft_answers_json = ?, transcript_json = ?, updated_at = ? WHERE id = ?',
  ).run(
    patch.currentQuestionId,
    JSON.stringify(patch.draftAnswers),
    JSON.stringify(patch.transcript),
    new Date().toISOString(),
    id,
  )
}

export function finishVoiceSession(id: string, status: 'completed' | 'ended' | 'error'): void {
  db.prepare('UPDATE voice_sessions SET status = ?, ended_at = ?, updated_at = ? WHERE id = ?').run(
    status,
    new Date().toISOString(),
    new Date().toISOString(),
    id,
  )
}
