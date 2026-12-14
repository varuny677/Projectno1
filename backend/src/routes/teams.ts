import { Router } from 'express'
import { generateQuestionnaireDraft } from '../ai'
import { requireAuth, requireRole } from '../auth'
import { HttpError } from '../errors'
import { findTeamsMeeting, getMeetingInsights, listTeamsMeetings } from '../teams/client'
import type { MeetingInsights } from '../teams/types'

export const teamsRouter = Router()

teamsRouter.use(requireAuth, requireRole('fde'))

teamsRouter.get('/meetings', async (_req, res, next) => {
  try {
    res.json(await listTeamsMeetings())
  } catch (error) {
    next(error)
  }
})

teamsRouter.get('/meetings/:id/insights', async (req, res, next) => {
  try {
    const insights = await getMeetingInsights(req.params.id)
    if (!insights) throw new HttpError(404, 'Meeting not found')
    res.json({ insights })
  } catch (error) {
    next(error)
  }
})

function buildMeetingContext(insights: MeetingInsights): string {
  const lines: string[] = [
    'Teams meeting: ' + insights.meeting.subject,
    'When: ' + insights.meeting.startDateTime + ' to ' + insights.meeting.endDateTime,
    'Organiser: ' + insights.meeting.organizerDisplayName,
    '',
    'Facilitator/Copilot AI summary notes:',
  ]
  insights.notes.forEach((note, index) => {
    lines.push('', index + 1 + '. ' + note.title, note.text)
    for (const subpoint of note.subpoints) {
      lines.push('- ' + subpoint.title + ': ' + subpoint.text)
    }
  })
  if (insights.actionItems.length > 0) {
    lines.push('', 'Action items from the AI summary:')
    for (const item of insights.actionItems) {
      lines.push('- ' + item.title + ' (' + item.ownerDisplayName + '): ' + item.text)
    }
  }
  return lines.join('\n').slice(0, 60000)
}

// Fetch-on-demand: pull the facilitator summary for the selected meeting and
// generate a questionnaire draft from it, exactly like an ADO story packet.
teamsRouter.post('/meetings/:id/generate-questionnaire', async (req, res, next) => {
  try {
    const meeting = await findTeamsMeeting(req.params.id)
    if (!meeting) throw new HttpError(404, 'Meeting not found')
    const insights = await getMeetingInsights(meeting.id)
    if (!insights || !insights.insightsAvailable) {
      throw new HttpError(
        409,
        'No facilitator summary is available for this meeting yet. Insights appear after the meeting ends (can take up to ~4 hours) and require transcription to have been on.',
      )
    }
    const result = await generateQuestionnaireDraft(meeting.subject, buildMeetingContext(insights))
    res.json({
      ...result,
      meeting: { id: meeting.id, title: meeting.subject, source: insights.source },
      notesUsed: insights.notes.length,
    })
  } catch (error) {
    next(error)
  }
})
