import type { MeetingInsights, TeamsMeeting } from './types'

// Synthetic Teams meetings for the pilot. Used whenever the MS Graph app
// registration env vars are not configured, mirroring the ADO demo layer.

function hoursAgo(hours: number): string {
  return new Date(Date.now() - hours * 60 * 60 * 1000).toISOString()
}

export function getDemoMeetings(): TeamsMeeting[] {
  return [
    {
      id: 'demo-meeting-2',
      subject: 'SME process walkthrough — laptop provisioning exceptions',
      startDateTime: hoursAgo(3),
      endDateTime: hoursAgo(2),
      organizerDisplayName: 'Aarav Mehta',
      joinUrl: 'https://teams.microsoft.com/l/meetup-join/demo-2',
      insightsStatus: 'available',
    },
    {
      id: 'demo-meeting-1',
      subject: 'Automation discovery — new joiner onboarding kickoff',
      startDateTime: hoursAgo(26),
      endDateTime: hoursAgo(25),
      organizerDisplayName: 'Aarav Mehta',
      joinUrl: 'https://teams.microsoft.com/l/meetup-join/demo-1',
      insightsStatus: 'available',
    },
    {
      id: 'demo-meeting-3',
      subject: 'Automation prioritisation review',
      startDateTime: hoursAgo(0.5),
      endDateTime: hoursAgo(0),
      organizerDisplayName: 'Priya Nair',
      joinUrl: 'https://teams.microsoft.com/l/meetup-join/demo-3',
      insightsStatus: 'pending',
    },
  ]
}

const demoInsights: Record<string, Pick<MeetingInsights, 'notes' | 'actionItems'>> = {
  'demo-meeting-1': {
    notes: [
      {
        title: 'Current onboarding flow as discussed',
        text: 'The group walked through the current new-joiner IT onboarding flow: HR confirms the joiner, IT operations picks or orders hardware, applies the standard image, records the asset in a personal spreadsheet, and ships the device.',
        subpoints: [
          {
            title: 'Tracking gap',
            text: 'Participants noted that pending requests live in a personal spreadsheet, so nobody can see who is waiting on whom.',
          },
          {
            title: 'Approval delays',
            text: 'Manager approvals for hardware and licences were repeatedly called out as the longest waiting step.',
          },
        ],
      },
      {
        title: 'Where views diverged',
        text: 'Warehouse hiring was described as tablet-first by one SME, while another said all roles still start with a laptop request. Exception handling for specialist software also differed by site.',
        subpoints: [
          {
            title: 'Open question',
            text: 'Whether the request form or current practice reflects the real device policy needs SME confirmation.',
          },
        ],
      },
    ],
    actionItems: [
      {
        title: 'Confirm device policy by role and site',
        text: 'Priya to confirm whether warehouse joiners receive tablets first in current practice.',
        ownerDisplayName: 'Priya Nair',
      },
      {
        title: 'Map approval waiting steps',
        text: 'Rohan to list where manager approvals block provisioning and how follow-ups happen today.',
        ownerDisplayName: 'Rohan Verma',
      },
    ],
  },
  'demo-meeting-2': {
    notes: [
      {
        title: 'Provisioning exceptions in practice',
        text: 'SMEs described three recurring exceptions: hardware stock-outs for specialist models, late licence approvals, and urgent joiners whose accounts are created before hardware arrives.',
        subpoints: [
          {
            title: 'Workarounds',
            text: 'Chasing managers on chat and keeping a personal spreadsheet were described as the main workarounds.',
          },
          {
            title: 'Automation candidates',
            text: 'Participants agreed that status visibility across pending requests would help regardless of device type.',
          },
        ],
      },
    ],
    actionItems: [
      {
        title: 'Share exception examples',
        text: 'Each SME to bring two recent exception cases to the next session.',
        ownerDisplayName: 'Priya Nair',
      },
    ],
  },
}

export function getDemoMeetingInsights(meetingId: string): MeetingInsights | null {
  const meeting = getDemoMeetings().find((item) => item.id === meetingId)
  if (!meeting) return null
  const insights = demoInsights[meetingId]
  return {
    source: 'demo',
    meeting,
    insightsAvailable: Boolean(insights),
    notes: insights?.notes ?? [],
    actionItems: insights?.actionItems ?? [],
    recapUrl: null,
    fetchedAt: new Date().toISOString(),
  }
}
