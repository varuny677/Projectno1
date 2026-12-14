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

export interface StoredUser extends PublicUser {
  passwordHash: string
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
  adoStoryId: string | null
  adoStoryTitle: string | null
  adoSource: string | null
  questions: Question[]
  createdAt: string
}

export interface AssessmentSummaryItem extends Assessment {
  questionCount: number
  submissionCount: number
  submittedByMe: boolean
}

export type AnswerValue = string | number

export interface Submission {
  id: string
  assessmentId: string
  smeId: string
  yearsExperience: number
  aiToolExperience: AiToolExperience
  answers: Record<string, AnswerValue>
  submittedAt: string
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace -- Express request augmentation
  namespace Express {
    interface Request {
      user?: PublicUser
    }
  }
}

export {}
