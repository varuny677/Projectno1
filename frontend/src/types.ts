export type Role = 'fde' | 'sme'
export type AiToolExperience = 'none' | 'basic' | 'regular' | 'advanced'
export type QuestionType = 'mcq' | 'statement'
export type AssessmentStatus = 'draft' | 'published'

export interface PublicUser {
  id: string
  name: string
  email: string
  role: Role
  title: string
  yearsExperience: number | null
  aiToolExperience: AiToolExperience | null
}

export interface Question {
  id: string
  type: QuestionType
  text: string
  options: string[]
}

export interface Assessment {
  id: string
  title: string
  description: string
  status: AssessmentStatus
  createdBy: string
  questions: Question[]
  createdAt: string
  questionCount: number
  submissionCount: number
  submittedByMe: boolean
}

export interface QuestionDraft {
  type: QuestionType
  text: string
  optionsText: string
}

export interface CreateAssessmentInput {
  title: string
  description: string
  status: AssessmentStatus
  questions: { type: QuestionType; text: string; options?: string[] }[]
}

export interface SegmentSummary {
  label: string
  total: number
  distribution: { label: string; count: number }[]
  average: number | null
  agreePercent: number | null
}

export interface QuestionSummary {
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

export interface GeneratedQuestionnaireDraft {
  title: string
  description: string
  questions: { type: QuestionType; text: string; options: string[] }[]
}

export interface AssessmentSummary {
  assessment: Assessment
  totalSubmissions: number
  questions: QuestionSummary[]
  submissionsByExperience: {
    yearsExperience: number
    aiToolExperience: AiToolExperience
    submittedAt: string
  }[]
}
