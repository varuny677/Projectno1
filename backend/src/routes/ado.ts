import { Router } from 'express'
import { generateQuestionnaireDraft } from '../ai'
import { requireAuth, requireRole } from '../auth'
import { getHierarchy, getStoryDesign } from '../ado/client'
import { HttpError } from '../errors'
import type { StoryDesign } from '../ado/types'

export const adoRouter = Router()

adoRouter.use(requireAuth, requireRole('fde'))

adoRouter.get('/hierarchy', async (_req, res, next) => {
  try {
    res.json(await getHierarchy())
  } catch (error) {
    next(error)
  }
})

adoRouter.get('/stories/:id/design', async (req, res, next) => {
  try {
    const design = await getStoryDesign(req.params.id)
    if (!design) throw new HttpError(404, 'User story not found')
    res.json({ design })
  } catch (error) {
    next(error)
  }
})

function buildStoryContext(design: StoryDesign): string {
  const lines: string[] = [
    'ADO source: ' + design.source,
    'Epic: ' + (design.epicTitle ?? '(none)'),
    'Feature: ' + (design.featureTitle ?? '(none)'),
    'User story: ' + design.title,
    '',
    'Description:',
    design.descriptionText.slice(0, 8000),
    '',
    'Acceptance criteria:',
    design.acceptanceCriteriaText.slice(0, 4000),
    '',
    'Discussion comments on the story (may disagree — surface the differences):',
    ...design.comments.map((comment) => '- ' + comment.author + ': ' + comment.text.slice(0, 1200)),
    '',
    'Attached file contents (extracted text):',
  ]
  for (const attachment of design.attachments) {
    lines.push('', '--- File: ' + attachment.fileName + ' ---')
    lines.push(attachment.extractedText || attachment.note || '(no readable text)')
  }
  // Hard cap so a 60 MB deck can never blow the model prompt.
  return lines.join('\n').slice(0, 60000)
}

adoRouter.post('/stories/:id/generate-questionnaire', async (req, res, next) => {
  try {
    const design = await getStoryDesign(req.params.id)
    if (!design) throw new HttpError(404, 'User story not found')
    const result = await generateQuestionnaireDraft(design.title, buildStoryContext(design))
    res.json({
      ...result,
      story: { id: design.id, title: design.title, source: design.source },
      attachmentsUsed: design.attachments.map((attachment) => attachment.fileName),
    })
  } catch (error) {
    next(error)
  }
})
