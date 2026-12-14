import type {
  AdoHierarchyResponse,
  Assessment,
  AssessmentSummary,
  CreateAssessmentInput,
  CreateVoiceSessionResponse,
  GeneratedQuestionnaireDraft,
  MeetingInsights,
  TeamsMeeting,
  StoryDesign,
  PublicUser,
  Role,
} from '../types'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000'
export const TOKEN_STORAGE_KEY = 'expert-signal-token'

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY)
}

export function storeToken(token: string): void {
  localStorage.setItem(TOKEN_STORAGE_KEY, token)
}

export function clearStoredToken(): void {
  localStorage.removeItem(TOKEN_STORAGE_KEY)
}

interface ErrorBody {
  error?: string
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken()
  const response = await fetch(API_BASE_URL + path, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
      ...(init.headers ?? {}),
    },
  })
  const body = (await response.json().catch(() => null)) as (T & ErrorBody) | null
  if (!response.ok) {
    throw new Error(body?.error ?? 'Request failed with status ' + response.status)
  }
  return body as T
}

export async function loginRequest(
  email: string,
  password: string,
): Promise<{ token: string; user: PublicUser }> {
  return request('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) })
}

export async function fetchMe(): Promise<PublicUser> {
  const data = await request<{ user: PublicUser }>('/api/auth/me')
  return data.user
}

export async function fetchAssessments(): Promise<Assessment[]> {
  const data = await request<{ assessments: Assessment[] }>('/api/assessments')
  return data.assessments
}

export async function fetchSummary(id: string): Promise<AssessmentSummary> {
  return request<AssessmentSummary>('/api/assessments/' + id + '/summary')
}

export async function createAssessment(input: CreateAssessmentInput): Promise<Assessment> {
  const data = await request<{ assessment: Assessment }>('/api/assessments', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return data.assessment
}

export async function submitAssessment(
  id: string,
  input: {
    yearsExperience: number
    aiToolExperience: PublicUser['aiToolExperience']
    answers: Record<string, string | number>
  },
): Promise<void> {
  await request('/api/assessments/' + id + '/submit', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export async function pingAi(): Promise<{ reply: string; model: string }> {
  return request('/api/ai/ping', { method: 'POST', body: JSON.stringify({}) })
}

export async function generateQuestionnaireDraft(
  processTitle: string,
  processContext: string,
): Promise<{ draft: GeneratedQuestionnaireDraft; model: string }> {
  return request('/api/ai/generate-questionnaire', {
    method: 'POST',
    body: JSON.stringify({ processTitle, processContext }),
  })
}

export function dashboardPathForRole(role: Role): string {
  return role === 'fde' ? '/fde' : '/sme'
}

export async function fetchAdoHierarchy(): Promise<AdoHierarchyResponse> {
  return request<AdoHierarchyResponse>('/api/ado/hierarchy')
}

export async function fetchStoryDesign(id: string): Promise<StoryDesign> {
  const data = await request<{ design: StoryDesign }>('/api/ado/stories/' + id + '/design')
  return data.design
}

export async function generateQuestionnaireFromStory(id: string): Promise<{
  draft: GeneratedQuestionnaireDraft
  model: string
  story: { id: string; title: string; source: 'demo' | 'ado' }
  attachmentsUsed: string[]
}> {
  return request('/api/ado/stories/' + id + '/generate-questionnaire', {
    method: 'POST',
    body: JSON.stringify({}),
  })
}

export async function createVoiceSession(
  assessmentId: string,
  yearsExperience: number,
  aiToolExperience: NonNullable<PublicUser['aiToolExperience']>,
): Promise<CreateVoiceSessionResponse> {
  return request('/api/voice/sessions', {
    method: 'POST',
    body: JSON.stringify({ assessmentId, yearsExperience, aiToolExperience }),
  })
}

export function voiceWebSocketUrl(ticket: string): string {
  const apiBase = API_BASE_URL.replace(/^http/, 'ws')
  return apiBase + '/api/voice/live?ticket=' + encodeURIComponent(ticket)
}

export async function fetchTeamsMeetings(): Promise<{
  source: 'demo' | 'graph'
  meetings: TeamsMeeting[]
}> {
  return request('/api/teams/meetings')
}

export async function fetchMeetingInsights(id: string): Promise<MeetingInsights> {
  const data = await request<{ insights: MeetingInsights }>(
    '/api/teams/meetings/' + encodeURIComponent(id) + '/insights',
  )
  return data.insights
}

export async function generateQuestionnaireFromMeeting(id: string): Promise<{
  draft: GeneratedQuestionnaireDraft
  model: string
  meeting: { id: string; title: string; source: 'demo' | 'graph' }
  notesUsed: number
}> {
  return request('/api/teams/meetings/' + encodeURIComponent(id) + '/generate-questionnaire', {
    method: 'POST',
    body: JSON.stringify({}),
  })
}
