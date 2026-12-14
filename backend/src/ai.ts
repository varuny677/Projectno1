import { z } from 'zod'
import { config } from './config'
import { HttpError } from './errors'

export interface GeneratedQuestionnaireDraft {
  title: string
  description: string
  questions: { type: 'mcq' | 'statement'; text: string; options: string[] }[]
}

const draftSchema = z.object({
  title: z.string().optional(),
  description: z.string().optional(),
  questions: z
    .array(
      z.object({
        type: z.enum(['mcq', 'statement']),
        text: z.string().trim().min(5),
        options: z.array(z.string().trim().min(1)).optional(),
      }),
    )
    .min(4)
    .max(10),
})

interface ChatResponse {
  model?: string
  choices?: { message?: { content?: string } }[]
  error?: { message?: string }
}

// The only place the OpenRouter key is used. Server-side only.
export async function callOpenRouter(
  messages: { role: string; content: string }[],
  maxTokens: number,
  temperature = 0.3,
): Promise<{ reply: string; model: string }> {
  if (!config.openRouter.apiKey) {
    throw new HttpError(503, 'OPENROUTER_API_KEY is not configured on the backend')
  }
  const response = await fetch(config.openRouter.baseUrl + '/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + config.openRouter.apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: config.openRouter.model,
      messages,
      max_tokens: maxTokens,
      temperature,
      reasoning: { effort: 'low' },
    }),
  })
  const json = (await response.json().catch(() => null)) as ChatResponse | null
  if (!response.ok) {
    throw new HttpError(
      502,
      'OpenRouter request failed: ' + (json?.error?.message ?? response.status),
    )
  }
  return {
    reply: json?.choices?.[0]?.message?.content ?? '',
    model: json?.model ?? config.openRouter.model,
  }
}

function extractJsonObject(text: string): unknown {
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start === -1 || end === -1 || end <= start) {
    throw new HttpError(502, 'AI did not return a questionnaire. Please try again.')
  }
  try {
    return JSON.parse(text.slice(start, end + 1)) as unknown
  } catch {
    throw new HttpError(502, 'AI returned malformed output. Please try again.')
  }
}

// Generates a reviewable draft questionnaire from a process title + context
// blob. Callers (manual AI panel, ADO story) must let the FDE edit the draft.
export async function generateQuestionnaireDraft(
  processTitle: string,
  processContext: string,
): Promise<{ draft: GeneratedQuestionnaireDraft; model: string }> {
  const prompt = [
    'You design a short discovery questionnaire for subject matter experts (SMEs).',
    'An FDE (forward deployed engineer) will review and edit your draft before publishing, so favour clear,',
    'neutral questions an SME can answer from their own real cases in about five minutes total.',
    '',
    'Process title: ' + processTitle,
    'Process context provided by the FDE:',
    processContext,
    '',
    'Design 6 questions in total:',
    '- 3 MCQ questions about how the work actually happens (actual steps, workarounds,',
    '  exceptions, tools used, where judgement is needed). Each MCQ needs 3-5 short,',
    '  mutually exclusive options in plain language.',
    '- 3 statement questions the SME rates from 1 (strongly disagree) to 5 (strongly agree),',
    '  covering documentation accuracy, how common exceptions are, and automation suitability.',
    'Avoid leading questions. Avoid asking about AI hype; ask about the current real process.',
    'Where the context shows experts disagree, ask questions that surface the difference',
    '(e.g. by site, role or case type) instead of assuming one true process.',
    '',
    'Respond with ONLY a JSON object, no markdown fences, in exactly this shape:',
    '{"title": "<short questionnaire title>", "description": "<2-3 sentences telling SMEs to answer privately from their own experience, about 5 minutes>", "questions": [{"type": "mcq", "text": "...", "options": ["...", "..."]}, {"type": "statement", "text": "..."}]}',
  ].join('\n')

  const result = await callOpenRouter(
    [
      { role: 'system', content: 'You return only valid JSON matching the requested shape.' },
      { role: 'user', content: prompt },
    ],
    3072,
  )

  const parsed = draftSchema.safeParse(extractJsonObject(result.reply))
  if (!parsed.success) {
    throw new HttpError(502, 'AI returned an invalid questionnaire. Please try again.')
  }
  const questions = parsed.data.questions.map((question) => {
    if (question.type === 'mcq' && (!question.options || question.options.length < 2)) {
      throw new HttpError(502, 'AI returned an MCQ without enough options. Please try again.')
    }
    return {
      type: question.type,
      text: question.text,
      options: question.type === 'mcq' ? (question.options ?? []) : [],
    }
  })
  return {
    draft: {
      title: parsed.data.title?.trim() || processTitle,
      description:
        parsed.data.description?.trim() ||
        'Please answer privately from your own recent experience. This takes about five minutes.',
      questions,
    },
    model: result.model,
  }
}
