export type TeamsSource = 'demo' | 'graph'
export type InsightsStatus = 'available' | 'pending' | 'unknown'

export interface TeamsMeeting {
  id: string
  subject: string
  startDateTime: string
  endDateTime: string
  organizerDisplayName: string
  joinUrl: string | null
  insightsStatus: InsightsStatus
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
  source: TeamsSource
  meeting: TeamsMeeting
  insightsAvailable: boolean
  notes: MeetingNote[]
  actionItems: MeetingActionItem[]
  recapUrl: string | null
  fetchedAt: string
}
