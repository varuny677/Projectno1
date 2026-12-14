import { config } from '../config'
import { HttpError } from '../errors'
import { getDemoMeetingInsights, getDemoMeetings } from './demoData'
import type { MeetingInsights, TeamsMeeting } from './types'

// Microsoft Graph client for Teams meeting AI insights (Copilot/Facilitator
// summaries). App-only auth via client credentials; a Copilot-licensed
// organiser user id is configured because insights are fetched on behalf
// of that user. Without the env vars the synthetic demo provider is used.

export function isTeamsConfigured(): boolean {
  return Boolean(
    config.teams.tenantId &&
    config.teams.clientId &&
    config.teams.clientSecret &&
    config.teams.organizerUserId,
  )
}

interface TokenCache {
  value: string
  expiresAt: number
}

let tokenCache: TokenCache | null = null

async function getGraphToken(): Promise<string> {
  if (tokenCache && tokenCache.expiresAt > Date.now() + 60_000) return tokenCache.value
  const body = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: config.teams.clientId,
    client_secret: config.teams.clientSecret,
    scope: 'https://graph.microsoft.com/.default',
  })
  const response = await fetch(
    'https://login.microsoftonline.com/' + config.teams.tenantId + '/oauth2/v2.0/token',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    },
  )
  const json = (await response.json().catch(() => null)) as {
    access_token?: string
    expires_in?: number
    error_description?: string
  } | null
  if (!response.ok || !json?.access_token) {
    throw new HttpError(
      502,
      'Microsoft Graph authentication failed: ' + (json?.error_description ?? response.status),
    )
  }
  tokenCache = {
    value: json.access_token,
    expiresAt: Date.now() + (json.expires_in ?? 3600) * 1000,
  }
  return tokenCache.value
}

async function graphJson<T>(path: string): Promise<T> {
  const token = await getGraphToken()
  const response = await fetch('https://graph.microsoft.com/v1.0' + path, {
    headers: { Authorization: 'Bearer ' + token },
  })
  const json = (await response.json().catch(() => null)) as
    (T & { error?: { message?: string } }) | null
  if (!response.ok) {
    throw new HttpError(
      502,
      'Microsoft Graph request failed (' + response.status + '): ' + (json?.error?.message ?? path),
    )
  }
  return json as T
}

function organizerPath(): string {
  return '/users/' + encodeURIComponent(config.teams.organizerUserId)
}

interface GraphDateTime {
  dateTime?: string
  timeZone?: string
}

interface GraphCalendarEvent {
  id: string
  subject?: string
  start?: GraphDateTime
  end?: GraphDateTime
  isOnlineMeeting?: boolean
  onlineMeeting?: { joinUrl?: string }
  organizer?: { emailAddress?: { name?: string } }
}

async function listMeetingsFromGraph(): Promise<TeamsMeeting[]> {
  const select =
    '$select=id,subject,start,end,isOnlineMeeting,onlineMeeting,organizer&$top=25&$orderby=start/dateTime%20desc'
  const result = await graphJson<{ value?: GraphCalendarEvent[] }>(
    organizerPath() + '/calendar/events?' + select,
  )
  return (result.value ?? [])
    .filter((event) => event.isOnlineMeeting && event.onlineMeeting?.joinUrl)
    .map((event) => ({
      id: event.id,
      subject: event.subject ?? '(no subject)',
      startDateTime: event.start?.dateTime ?? '',
      endDateTime: event.end?.dateTime ?? '',
      organizerDisplayName: event.organizer?.emailAddress?.name ?? '',
      joinUrl: event.onlineMeeting?.joinUrl ?? null,
      insightsStatus: 'unknown' as const,
    }))
}

interface GraphAiInsight {
  id: string
  recapUrl?: string
  meetingNotes?: {
    title?: string
    text?: string
    subpoints?: { title?: string; text?: string }[]
  }[]
  actionItems?: { title?: string; text?: string; ownerDisplayName?: string }[]
}

async function fetchInsightsFromGraph(meeting: TeamsMeeting): Promise<MeetingInsights> {
  if (!meeting.joinUrl) throw new HttpError(404, 'Meeting not found')
  const filter = encodeURIComponent("JoinWebUrl eq '" + meeting.joinUrl + "'")
  const onlineMeetings = await graphJson<{ value?: { id: string }[] }>(
    organizerPath() + '/onlineMeetings?$filter=' + filter,
  )
  const onlineMeetingId = onlineMeetings.value?.[0]?.id
  if (!onlineMeetingId) {
    return {
      source: 'graph',
      meeting: { ...meeting, insightsStatus: 'unknown' },
      insightsAvailable: false,
      notes: [],
      actionItems: [],
      recapUrl: null,
      fetchedAt: new Date().toISOString(),
    }
  }
  const insightsBase =
    '/copilot' + organizerPath() + '/onlineMeetings/' + onlineMeetingId + '/aiInsights'
  const list = await graphJson<{ value?: GraphAiInsight[] }>(insightsBase)
  const first = list.value?.[0]
  if (!first) {
    return {
      source: 'graph',
      meeting: { ...meeting, insightsStatus: 'pending' },
      insightsAvailable: false,
      notes: [],
      actionItems: [],
      recapUrl: null,
      fetchedAt: new Date().toISOString(),
    }
  }
  const insight = await graphJson<GraphAiInsight>(insightsBase + '/' + first.id).catch(() => first)
  return {
    source: 'graph',
    meeting: { ...meeting, insightsStatus: 'available' },
    insightsAvailable: true,
    notes: (insight.meetingNotes ?? []).map((note) => ({
      title: note.title ?? '',
      text: note.text ?? '',
      subpoints: (note.subpoints ?? []).map((sub) => ({
        title: sub.title ?? '',
        text: sub.text ?? '',
      })),
    })),
    actionItems: (insight.actionItems ?? []).map((item) => ({
      title: item.title ?? '',
      text: item.text ?? '',
      ownerDisplayName: item.ownerDisplayName ?? '',
    })),
    recapUrl: insight.recapUrl ?? null,
    fetchedAt: new Date().toISOString(),
  }
}

export async function listTeamsMeetings(): Promise<{
  source: 'demo' | 'graph'
  meetings: TeamsMeeting[]
}> {
  if (!isTeamsConfigured()) return { source: 'demo', meetings: getDemoMeetings() }
  return { source: 'graph', meetings: await listMeetingsFromGraph() }
}

export async function getMeetingInsights(meetingId: string): Promise<MeetingInsights | null> {
  if (!isTeamsConfigured()) return getDemoMeetingInsights(meetingId)
  const { meetings } = await listTeamsMeetings()
  const meeting = meetings.find((item) => item.id === meetingId)
  if (!meeting) return null
  return fetchInsightsFromGraph(meeting)
}

export async function findTeamsMeeting(meetingId: string): Promise<TeamsMeeting | null> {
  const { meetings } = await listTeamsMeetings()
  return meetings.find((item) => item.id === meetingId) ?? null
}
