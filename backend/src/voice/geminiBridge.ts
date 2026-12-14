import { randomBytes } from 'node:crypto'
import type { Server } from 'node:http'
import WebSocket, { WebSocketServer } from 'ws'
import { config } from '../config'
import { finishVoiceSession, getAssessmentById, getVoiceSession } from '../store'
import {
  appendVoiceTranscript,
  buildVoiceSystemPrompt,
  executeVoiceTool,
  getVoiceSessionState,
} from './sessionService'

// Browser <-> this bridge <-> Gemini Live.
// The bridge exists so (1) the Gemini key never leaves the backend and
// (2) tool calls execute server-side against the database, never trusting
// the browser. Audio itself is never stored — only transcript + answers.

interface VoiceTicket {
  sessionId: string
  smeId: string
  expiresAt: number
}

const tickets = new Map<string, VoiceTicket>()

export function createVoiceTicket(sessionId: string, smeId: string): string {
  const ticket = randomBytes(24).toString('hex')
  tickets.set(ticket, { sessionId, smeId, expiresAt: Date.now() + 60_000 })
  return ticket
}

function consumeVoiceTicket(ticket: string): VoiceTicket | null {
  const record = tickets.get(ticket)
  tickets.delete(ticket)
  if (!record || record.expiresAt < Date.now()) return null
  return record
}

interface GeminiInlinePart {
  inlineData?: { data?: string; mimeType?: string }
  text?: string
}

interface GeminiMessage {
  setupComplete?: unknown
  goAway?: unknown
  serverContent?: {
    inputTranscription?: { text?: string }
    outputTranscription?: { text?: string }
    modelTurn?: { parts?: GeminiInlinePart[] }
    turnComplete?: boolean
    generationComplete?: boolean
    interrupted?: boolean
  }
  toolCall?: {
    functionCalls?: { id?: string; name?: string; args?: unknown }[]
  }
}

interface BrowserMessage {
  type?: string
  data?: string
  mimeType?: string
  text?: string
}

function buildSetup(sessionId: string) {
  const session = getVoiceSession(sessionId)
  const assessment = session ? getAssessmentById(session.assessmentId) : undefined
  if (!session || !assessment) throw new Error('Voice session context missing')
  const smeName = 'the SME'
  return {
    setup: {
      model: 'models/' + config.gemini.liveModel,
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: { prebuiltVoiceConfig: { voiceName: config.gemini.voiceName } },
        },
      },
      systemInstruction: { parts: [{ text: buildVoiceSystemPrompt(assessment, smeName) }] },
      inputAudioTranscription: {},
      outputAudioTranscription: {},
      sessionResumption: {},
      tools: [
        {
          functionDeclarations: [
            {
              name: 'get_current_question',
              description: 'Get the next unanswered questionnaire question to ask aloud.',
              parameters: { type: 'OBJECT', properties: {} },
            },
            {
              name: 'search_question_context',
              description:
                'Search the questionnaire and attached ADO story material (description, comments, attachments) for snippets relevant to a query. Use to ground neutral probes; never read long extracts aloud.',
              parameters: {
                type: 'OBJECT',
                properties: { query: { type: 'STRING', description: 'Short keyword query' } },
                required: ['query'],
              },
            },
            {
              name: 'record_answer',
              description:
                'Record the SME confirmed answer for the current question. Only call after the SME explicitly confirmed your interpretation.',
              parameters: {
                type: 'OBJECT',
                properties: {
                  questionId: { type: 'STRING' },
                  value: { description: 'MCQ option text, or statement score 1-5 / level words' },
                  confirmed: { type: 'BOOLEAN' },
                  rationale: {
                    type: 'STRING',
                    description: 'One-line summary of the SME reasoning',
                  },
                },
                required: ['questionId', 'value', 'confirmed'],
              },
            },
            {
              name: 'complete_questionnaire',
              description:
                'Submit the questionnaire. Only call after the SME explicitly confirms submission.',
              parameters: {
                type: 'OBJECT',
                properties: { confirmed: { type: 'BOOLEAN' } },
                required: ['confirmed'],
              },
            },
          ],
        },
      ],
    },
  }
}

function handleClientConnection(client: WebSocket, sessionId: string): void {
  const geminiUrl =
    'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=' +
    config.gemini.apiKey
  const gemini = new WebSocket(geminiUrl)

  let userTranscriptBuffer = ''
  let assistantTranscriptBuffer = ''
  let closed = false

  const timeout = setTimeout(
    () => {
      closeAll(1008, 'voice session time limit')
    },
    12 * 60 * 1000,
  )

  function sendToBrowser(payload: unknown): void {
    if (client.readyState === WebSocket.OPEN) client.send(JSON.stringify(payload))
  }

  function flushTranscripts(): void {
    if (userTranscriptBuffer.trim()) appendVoiceTranscript(sessionId, 'sme', userTranscriptBuffer)
    if (assistantTranscriptBuffer.trim())
      appendVoiceTranscript(sessionId, 'assistant', assistantTranscriptBuffer)
    userTranscriptBuffer = ''
    assistantTranscriptBuffer = ''
  }

  function sendState(): void {
    const session = getVoiceSession(sessionId)
    const assessment = session ? getAssessmentById(session.assessmentId) : undefined
    if (session && assessment)
      sendToBrowser({ type: 'state', state: getVoiceSessionState(session, assessment) })
  }

  function closeAll(code: number, reason: string): void {
    if (closed) return
    closed = true
    clearTimeout(timeout)
    flushTranscripts()
    if (gemini.readyState === WebSocket.OPEN) gemini.close(code, reason)
    if (client.readyState === WebSocket.OPEN) client.close(code, reason)
  }

  gemini.on('open', () => {
    try {
      gemini.send(JSON.stringify(buildSetup(sessionId)))
    } catch {
      sendToBrowser({ type: 'error', error: 'Could not initialise the voice session.' })
      closeAll(1011, 'setup failed')
    }
  })

  gemini.on('message', (raw) => {
    let message: GeminiMessage
    try {
      message = JSON.parse(raw.toString()) as GeminiMessage
    } catch {
      return
    }

    if (message.setupComplete) {
      sendToBrowser({ type: 'ready' })
      sendState()
      gemini.send(
        JSON.stringify({
          clientContent: {
            turns: [
              {
                role: 'user',
                parts: [
                  {
                    text: 'Begin the voice interview now: greet me briefly, then ask the first question.',
                  },
                ],
              },
            ],
            turnComplete: true,
          },
        }),
      )
      return
    }

    if (message.toolCall?.functionCalls) {
      const calls = message.toolCall.functionCalls
      void (async () => {
        const functionResponses = []
        for (const call of calls) {
          let result: Record<string, unknown>
          try {
            result = call.name
              ? await executeVoiceTool(sessionId, call.name, call.args ?? {})
              : { error: 'Missing tool name' }
          } catch (error) {
            result = { error: error instanceof Error ? error.message : 'Tool execution failed' }
          }
          functionResponses.push({ id: call.id ?? '', name: call.name ?? '', response: { result } })
        }
        gemini.send(JSON.stringify({ toolResponse: { functionResponses } }))
        sendState()
        const session = getVoiceSession(sessionId)
        if (session?.status === 'completed') {
          sendToBrowser({ type: 'session_completed' })
          setTimeout(() => closeAll(1000, 'completed'), 1500)
        }
      })()
      return
    }

    const content = message.serverContent
    if (!content) return

    if (content.inputTranscription?.text) userTranscriptBuffer += content.inputTranscription.text
    if (content.outputTranscription?.text)
      assistantTranscriptBuffer += content.outputTranscription.text

    if (content.interrupted) {
      flushTranscripts()
      sendToBrowser({ type: 'interrupted' })
    }

    for (const part of content.modelTurn?.parts ?? []) {
      if (part.inlineData?.data) {
        sendToBrowser({
          type: 'audio',
          data: part.inlineData.data,
          mimeType: part.inlineData.mimeType ?? '',
        })
      }
    }

    if (content.turnComplete || content.generationComplete) {
      flushTranscripts()
      sendToBrowser({ type: 'turn_complete' })
      sendState()
    }

    if (message.goAway) sendToBrowser({ type: 'goaway' })
  })

  gemini.on('error', () => {
    sendToBrowser({ type: 'error', error: 'Voice provider connection failed.' })
    closeAll(1011, 'gemini error')
  })
  gemini.on('close', () => {
    if (!closed) closeAll(1000, 'gemini closed')
  })

  client.on('message', (raw) => {
    let incoming: BrowserMessage
    try {
      incoming = JSON.parse(raw.toString()) as BrowserMessage
    } catch {
      return
    }
    if (incoming.type === 'audio' && incoming.data && gemini.readyState === WebSocket.OPEN) {
      gemini.send(
        JSON.stringify({
          realtimeInput: {
            audio: { data: incoming.data, mimeType: incoming.mimeType || 'audio/pcm;rate=16000' },
          },
        }),
      )
    } else if (incoming.type === 'text' && incoming.text && gemini.readyState === WebSocket.OPEN) {
      gemini.send(JSON.stringify({ realtimeInput: { text: incoming.text } }))
    } else if (incoming.type === 'end') {
      const session = getVoiceSession(sessionId)
      if (session?.status === 'active') finishVoiceSession(sessionId, 'ended')
      closeAll(1000, 'ended by SME')
    }
  })

  client.on('close', () => {
    const session = getVoiceSession(sessionId)
    if (session?.status === 'active') finishVoiceSession(sessionId, 'ended')
    closeAll(1000, 'client disconnected')
  })
  client.on('error', () => closeAll(1011, 'client error'))
}

export function attachVoiceWebSocketServer(server: Server): void {
  const webSocketServer = new WebSocketServer({ noServer: true })
  server.on('upgrade', (request, socket, head) => {
    try {
      const url = new URL(request.url ?? '', 'http://localhost')
      if (url.pathname !== '/api/voice/live') return
      if (!config.gemini.apiKey) {
        socket.write('HTTP/1.1 503 Service Unavailable\r\n\r\n')
        socket.destroy()
        return
      }
      const ticketRecord = consumeVoiceTicket(url.searchParams.get('ticket') ?? '')
      const session = ticketRecord ? getVoiceSession(ticketRecord.sessionId) : undefined
      if (
        !ticketRecord ||
        !session ||
        session.smeId !== ticketRecord.smeId ||
        session.status !== 'active'
      ) {
        socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n')
        socket.destroy()
        return
      }
      webSocketServer.handleUpgrade(request, socket, head, (client) => {
        handleClientConnection(client, session.id)
      })
    } catch {
      socket.destroy()
    }
  })
}
