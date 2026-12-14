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
  adoStoryId: string | null
  adoStoryTitle: string | null
  adoSource: string | null
  teamsMeetingId: string | null
  teamsMeetingTitle: string | null
  teamsSource: string | null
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
  adoStoryId?: string
  adoStoryTitle?: string
  adoSource?: 'demo' | 'ado'
  teamsMeetingId?: string
  teamsMeetingTitle?: string
  teamsSource?: 'demo' | 'graph'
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

export type AdoWorkItemType = 'Epic' | 'Feature' | 'User Story'

export interface AdoTreeNode {
  id: string
  workItemType: AdoWorkItemType
  title: string
  state: string
  parentId: string | null
  children: AdoTreeNode[]
}

export interface StoryComment {
  author: string
  text: string
  createdAt: string
}

export interface StoryAttachment {
  id: string
  fileName: string
  sizeBytes: number
  extractedText: string
  truncated: boolean
  note?: string
}

export interface StoryDesign {
  source: 'demo' | 'ado'
  id: string
  title: string
  workItemType: AdoWorkItemType
  state: string
  epicTitle: string | null
  featureTitle: string | null
  descriptionText: string
  acceptanceCriteriaText: string
  comments: StoryComment[]
  attachments: StoryAttachment[]
}

export interface AdoHierarchyResponse {
  source: 'demo' | 'ado'
  epics: AdoTreeNode[]
}

export interface VoiceQuestionState {
  questionId: string
  type: QuestionType
  text: string
  options: string[]
  index: number
  total: number
}

export interface VoiceSessionState {
  sessionId: string
  status: string
  currentQuestion: VoiceQuestionState | null
  draftAnswers: Record<string, string | number>
  answeredCount: number
  totalQuestions: number
}

export interface CreateVoiceSessionResponse {
  sessionId: string
  ticket: string
  model: string
  wsPath: string
  ticketExpiresInSeconds: number
}

export interface TeamsMeeting {
  id: string
  subject: string
  startDateTime: string
  endDateTime: string
  organizerDisplayName: string
  joinUrl: string | null
  insightsStatus: 'available' | 'pending' | 'unknown'
}

export interface MeetingNote {
  title: string
  text: string
  subpoints: { title: string; text: string }[]
}

export interface MeetingActionItem {
  title: string
  text: string
  ownerDisplayName: string
}

export interface MeetingInsights {
  source: 'demo' | 'graph'
  meeting: TeamsMeeting
  insightsAvailable: boolean
  notes: MeetingNote[]
  actionItems: MeetingActionItem[]
  recapUrl: string | null
  fetchedAt: string
}
