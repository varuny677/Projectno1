import CallEndIcon from '@mui/icons-material/CallEnd'
import CloseIcon from '@mui/icons-material/Close'
import MicIcon from '@mui/icons-material/Mic'
import MicOffIcon from '@mui/icons-material/MicOff'
import PersonIcon from '@mui/icons-material/Person'
import SmartToyIcon from '@mui/icons-material/SmartToy'
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  LinearProgress,
  Stack,
  Typography,
} from '@mui/material'
import { useEffect, useRef, useState } from 'react'
import { createVoiceSession, voiceWebSocketUrl } from '../lib/api'
import { colors, fonts } from '../theme'
import type { AiToolExperience, Assessment, VoiceQuestionState } from '../types'
import { MonoLabel, SignalTrace, Stamp } from './ui'

interface TranscriptLine {
  role: 'sme' | 'assistant' | 'system'
  text: string
}

interface VoiceStateEvent {
  state: {
    currentQuestion: VoiceQuestionState | null
    draftAnswers: Record<string, string | number>
    answeredCount: number
    totalQuestions: number
  }
}

interface VoiceInterviewDialogProps {
  open: boolean
  assessment: Assessment | null
  yearsExperience: number
  aiToolExperience: AiToolExperience
  onClose: () => void
  onAnswersUpdate: (answers: Record<string, string | number>) => void
  onSubmitted: () => void
}

type VoiceStatus = 'idle' | 'connecting' | 'listening' | 'speaking' | 'completed'

function encodeBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer)
  let binary = ''
  const chunkSize = 8192
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize))
  }
  return btoa(binary)
}

function decodeBase64ToSamples(base64: string): Float32Array<ArrayBuffer> {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  const pcmBytes = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
  const int16 = new Int16Array(pcmBytes)
  const samples = new Float32Array(new ArrayBuffer(int16.length * 4))
  for (let i = 0; i < int16.length; i++) samples[i] = int16[i] / 32768
  return samples
}

const voiceSupported =
  typeof window !== 'undefined' &&
  Boolean(navigator.mediaDevices?.getUserMedia) &&
  'AudioWorkletNode' in window

export function VoiceInterviewDialog({
  open,
  assessment,
  yearsExperience,
  aiToolExperience,
  onClose,
  onAnswersUpdate,
  onSubmitted,
}: VoiceInterviewDialogProps) {
  const [status, setStatus] = useState<VoiceStatus>('idle')
  const [transcript, setTranscript] = useState<TranscriptLine[]>([])
  const [currentQuestion, setCurrentQuestion] = useState<VoiceQuestionState | null>(null)
  const [answeredCount, setAnsweredCount] = useState(0)
  const [isMuted, setIsMuted] = useState(false)
  const [error, setError] = useState('')

  const socketRef = useRef<WebSocket | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const inputContextRef = useRef<AudioContext | null>(null)
  const workletNodeRef = useRef<AudioWorkletNode | null>(null)
  const playbackContextRef = useRef<AudioContext | null>(null)
  const scheduledSourcesRef = useRef<AudioBufferSourceNode[]>([])
  const nextPlayTimeRef = useRef(0)
  const mutedRef = useRef(false)
  const submittedRef = useRef(false)

  function stopPlayback() {
    for (const source of scheduledSourcesRef.current) {
      try {
        source.stop()
      } catch {
        // already finished playing
      }
    }
    scheduledSourcesRef.current = []
    const playbackContext = playbackContextRef.current
    if (playbackContext) nextPlayTimeRef.current = playbackContext.currentTime
  }

  function cleanupAudio() {
    stopPlayback()
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    workletNodeRef.current?.disconnect()
    workletNodeRef.current = null
    void inputContextRef.current?.close().catch(() => undefined)
    inputContextRef.current = null
    void playbackContextRef.current?.close().catch(() => undefined)
    playbackContextRef.current = null
  }

  function stopInterview() {
    const socket = socketRef.current
    if (socket && socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ type: 'end' }))
      socket.close()
    }
    socketRef.current = null
    cleanupAudio()
    setStatus('idle')
  }

  useEffect(() => {
    return () => {
      const socket = socketRef.current
      if (socket && socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ type: 'end' }))
        socket.close()
      }
      streamRef.current?.getTracks().forEach((track) => track.stop())
      void inputContextRef.current?.close().catch(() => undefined)
      void playbackContextRef.current?.close().catch(() => undefined)
    }
  }, [])

  function playAudioChunk(base64: string) {
    if (!playbackContextRef.current) {
      playbackContextRef.current = new AudioContext({ sampleRate: 24000 })
      nextPlayTimeRef.current = playbackContextRef.current.currentTime
    }
    const context = playbackContextRef.current
    const samples = decodeBase64ToSamples(base64)
    if (samples.length === 0) return
    const buffer = context.createBuffer(1, samples.length, 24000)
    buffer.copyToChannel(samples, 0)
    const source = context.createBufferSource()
    source.buffer = buffer
    source.connect(context.destination)
    const startTime = Math.max(context.currentTime + 0.03, nextPlayTimeRef.current)
    source.start(startTime)
    nextPlayTimeRef.current = startTime + buffer.duration
    scheduledSourcesRef.current.push(source)
    source.onended = () => {
      scheduledSourcesRef.current = scheduledSourcesRef.current.filter((item) => item !== source)
    }
    setStatus('speaking')
  }

  async function startInterview() {
    if (!assessment) return
    setError('')
    setTranscript([])
    setCurrentQuestion(null)
    setAnsweredCount(0)
    submittedRef.current = false
    setStatus('connecting')
    try {
      const session = await createVoiceSession(
        assessment.id,
        yearsExperience,
        aiToolExperience ?? 'basic',
      )
      const socket = new WebSocket(voiceWebSocketUrl(session.ticket))
      socketRef.current = socket

      socket.onmessage = (event) => {
        let message: Record<string, unknown>
        try {
          message = JSON.parse(String(event.data)) as Record<string, unknown>
        } catch {
          return
        }
        if (message.type === 'ready') {
          setStatus('listening')
        } else if (message.type === 'audio' && typeof message.data === 'string') {
          playAudioChunk(message.data)
        } else if (message.type === 'transcript') {
          const role = message.role === 'assistant' ? 'assistant' : 'sme'
          const text = typeof message.text === 'string' ? message.text : ''
          if (text.trim()) setTranscript((current) => [...current, { role, text }])
        } else if (message.type === 'state') {
          const state = (message as unknown as VoiceStateEvent).state
          setCurrentQuestion(state.currentQuestion)
          setAnsweredCount(state.answeredCount)
          onAnswersUpdate(state.draftAnswers)
        } else if (message.type === 'interrupted') {
          stopPlayback()
          setStatus('listening')
        } else if (message.type === 'turn_complete') {
          setStatus((current) => (current === 'completed' ? current : 'listening'))
        } else if (message.type === 'session_completed') {
          submittedRef.current = true
          setStatus('completed')
          cleanupAudio()
          const finishedSocket = socketRef.current
          socketRef.current = null
          finishedSocket?.close()
          window.setTimeout(() => onSubmitted(), 600)
        } else if (message.type === 'error') {
          setError(typeof message.error === 'string' ? message.error : 'Voice connection error.')
        }
      }
      socket.onerror = () => {
        setError(
          'Voice connection failed. Check your connection and try again, or use the typed sheet.',
        )
        setStatus('idle')
      }
      socket.onclose = () => {
        if (!submittedRef.current)
          setStatus((current) => (current === 'completed' ? current : 'idle'))
        cleanupAudio()
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      })
      streamRef.current = stream
      const inputContext = new AudioContext({ sampleRate: 16000 })
      inputContextRef.current = inputContext
      await inputContext.audioWorklet.addModule('/audio-worklet/pcm16-processor.js')
      const source = inputContext.createMediaStreamSource(stream)
      const node = new AudioWorkletNode(inputContext, 'pcm16-processor')
      workletNodeRef.current = node
      node.port.onmessage = (event: MessageEvent) => {
        if (mutedRef.current) return
        if (socket.readyState !== WebSocket.OPEN) return
        socket.send(
          JSON.stringify({ type: 'audio', data: encodeBase64(event.data as ArrayBuffer) }),
        )
      }
      source.connect(node)
      node.connect(inputContext.destination)
    } catch (startError) {
      setError(
        startError instanceof Error
          ? startError.message
          : 'Could not start voice mode. Check microphone permission, or use the typed sheet.',
      )
      setStatus('idle')
      cleanupAudio()
    }
  }

  function toggleMute() {
    const nextMuted = !isMuted
    setIsMuted(nextMuted)
    mutedRef.current = nextMuted
    streamRef.current?.getAudioTracks().forEach((track) => {
      track.enabled = !nextMuted
    })
  }

  function handleClose() {
    if (socketRef.current) stopInterview()
    onClose()
  }

  const isActive = status === 'connecting' || status === 'listening' || status === 'speaking'
  const totalQuestions = currentQuestion?.total ?? assessment?.questions.length ?? 0
  const progressPercent = totalQuestions > 0 ? (answeredCount / totalQuestions) * 100 : 0

  return (
    <Dialog open={open} onClose={handleClose} fullWidth maxWidth="md">
      <DialogTitle sx={{ p: 0 }}>
        <Box sx={{ display: 'flex', alignItems: 'stretch' }}>
          <Box
            sx={{
              flexGrow: 1,
              display: 'flex',
              alignItems: 'center',
              gap: 1.5,
              px: { xs: 2, sm: 2.5 },
              py: 2,
              bgcolor: 'text.primary',
              color: colors.bone,
            }}
          >
            <Box
              sx={{
                width: 38,
                height: 38,
                display: 'grid',
                placeItems: 'center',
                border: '1px solid rgba(241,235,221,0.34)',
                flexShrink: 0,
              }}
            >
              <MicIcon fontSize="small" />
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <MonoLabel sx={{ color: 'rgba(241,235,221,0.5)', fontSize: 8.5 }}>
                Live interview / Gemini
              </MonoLabel>
              <Typography
                sx={{ fontFamily: fonts.serif, fontSize: 28, lineHeight: 0.95, color: colors.bone }}
              >
                Voice interview
              </Typography>
              <Typography
                noWrap
                sx={{
                  mt: 0.4,
                  fontFamily: fonts.mono,
                  fontSize: 8.5,
                  color: 'rgba(241,235,221,0.5)',
                }}
              >
                {assessment?.title ?? 'Questionnaire'}
              </Typography>
            </Box>
          </Box>
          <IconButton
            aria-label="Close voice interview"
            onClick={handleClose}
            sx={{
              borderRadius: 0,
              px: 2,
              color: colors.bone,
              bgcolor: 'text.primary',
              borderLeft: '1px solid rgba(241,235,221,0.22)',
              '&:hover': { bgcolor: colors.inkSoft, color: colors.bone },
            }}
          >
            <CloseIcon />
          </IconButton>
        </Box>
      </DialogTitle>

      <DialogContent sx={{ p: { xs: 2, sm: 3 }, bgcolor: 'background.default' }}>
        <Stack spacing={2}>
          {!voiceSupported ? (
            <Alert severity="warning">
              This browser does not support the microphone streaming voice mode needs (try a recent
              Chrome or Edge). The typed sheet works everywhere.
            </Alert>
          ) : null}
          <Box
            sx={{
              border: '1px solid',
              borderColor: 'divider',
              borderLeft: '3px solid',
              borderLeftColor: 'primary.main',
              bgcolor: colors.cobaltSoft,
              px: 2,
              py: 1.5,
            }}
          >
            <Typography sx={{ fontSize: 12, lineHeight: 1.65, color: 'text.secondary' }}>
              Your voice is processed live by Gemini. Only the transcript and your answers are saved
              — audio is not stored. An answer is recorded only after you confirm it. You can stop
              anytime and continue on the typed sheet.
            </Typography>
          </Box>

          {error ? <Alert severity="error">{error}</Alert> : null}

          <Box sx={{ border: '1px solid', borderColor: 'divider', bgcolor: 'background.paper' }}>
            <Box
              sx={{
                px: 2,
                py: 1.5,
                borderBottom: '1px solid',
                borderColor: 'divider',
                bgcolor: colors.paperDeep,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 2,
              }}
            >
              <MonoLabel color="secondary.main">
                {currentQuestion
                  ? 'Question ' + currentQuestion.index + ' of ' + currentQuestion.total
                  : 'Session not started'}
              </MonoLabel>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                {isActive ? <Box sx={{ width: 6, height: 6, bgcolor: colors.vermilion }} /> : null}
                <Stamp
                  label={status}
                  color={
                    status === 'completed'
                      ? 'success.main'
                      : status === 'speaking'
                        ? 'secondary.main'
                        : 'primary.main'
                  }
                />
              </Stack>
            </Box>

            <Box sx={{ p: { xs: 2, sm: 2.5 } }}>
              <Stack
                direction="row"
                sx={{ alignItems: 'baseline', justifyContent: 'space-between', gap: 2 }}
              >
                <MonoLabel>
                  {answeredCount} of {Math.max(0, totalQuestions)} confirmed
                </MonoLabel>
                <MonoLabel>{Math.round(progressPercent)}%</MonoLabel>
              </Stack>
              <LinearProgress
                variant="determinate"
                value={progressPercent}
                sx={{
                  mt: 0.75,
                  bgcolor: colors.rule,
                  '& .MuiLinearProgress-bar': { bgcolor: colors.cobalt },
                }}
              />
              <Typography
                sx={{
                  fontFamily: fonts.serif,
                  fontSize: { xs: 27, sm: 34 },
                  lineHeight: 1.12,
                  mt: 2,
                  maxWidth: '30ch',
                }}
              >
                {currentQuestion
                  ? currentQuestion.text
                  : status === 'completed'
                    ? 'All done — thank you.'
                    : 'Press start and the interviewer will greet you, then ask the first question.'}
              </Typography>
              {currentQuestion?.type === 'mcq' ? (
                <Stack
                  direction="row"
                  spacing={0.75}
                  sx={{ flexWrap: 'wrap', gap: 0.75, mt: 1.75 }}
                >
                  {currentQuestion.options.map((option, index) => (
                    <Box
                      key={option}
                      sx={{
                        px: 1,
                        py: 0.5,
                        border: '1px solid',
                        borderColor: 'divider',
                        fontFamily: fonts.mono,
                        fontSize: 9,
                        letterSpacing: '0.04em',
                      }}
                    >
                      {String.fromCharCode(65 + index)} · {option}
                    </Box>
                  ))}
                </Stack>
              ) : null}
              {currentQuestion?.type === 'statement' ? (
                <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', mt: 1.75 }}>
                  {[1, 2, 3, 4, 5].map((value) => (
                    <Box
                      key={value}
                      sx={{
                        width: 30,
                        height: 30,
                        display: 'grid',
                        placeItems: 'center',
                        border: '1px solid',
                        borderColor: 'divider',
                        fontFamily: fonts.serif,
                        fontSize: 18,
                      }}
                    >
                      {value}
                    </Box>
                  ))}
                  <MonoLabel sx={{ ml: 0.5, fontSize: 8.5 }}>
                    Strongly disagree → strongly agree
                  </MonoLabel>
                </Stack>
              ) : null}
            </Box>
          </Box>

          <Box sx={{ border: '1px solid', borderColor: 'divider', bgcolor: 'background.paper' }}>
            <Box
              sx={{
                px: 2,
                py: 1.25,
                borderBottom: '1px solid',
                borderColor: 'divider',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 2,
              }}
            >
              <MonoLabel>Transcript / live</MonoLabel>
              <MonoLabel>{transcript.length} lines</MonoLabel>
            </Box>
            <Box
              sx={{
                height: 260,
                overflowY: 'auto',
                bgcolor: colors.paperDeep,
                p: 2,
              }}
            >
              {transcript.length === 0 ? (
                <Box sx={{ py: 2 }}>
                  <Typography
                    sx={{
                      fontFamily: fonts.serif,
                      fontSize: 26,
                      lineHeight: 1.1,
                      color: 'text.secondary',
                    }}
                  >
                    The transcript will appear here as you talk.
                  </Typography>
                  <SignalTrace
                    seed={6}
                    height={40}
                    color={colors.rule}
                    sx={{ mt: 2, maxWidth: 360 }}
                  />
                </Box>
              ) : (
                <Stack spacing={1.5}>
                  {transcript.map((line, index) => (
                    <Stack
                      key={index}
                      direction="row"
                      spacing={1.25}
                      sx={{ alignItems: 'flex-start' }}
                    >
                      <Box
                        sx={{
                          width: 24,
                          height: 24,
                          flexShrink: 0,
                          display: 'grid',
                          placeItems: 'center',
                          bgcolor: line.role === 'assistant' ? 'primary.main' : 'secondary.main',
                          color: colors.paper,
                        }}
                      >
                        {line.role === 'assistant' ? (
                          <SmartToyIcon sx={{ fontSize: 14 }} />
                        ) : (
                          <PersonIcon sx={{ fontSize: 14 }} />
                        )}
                      </Box>
                      <Box sx={{ minWidth: 0 }}>
                        <MonoLabel sx={{ fontSize: 8, letterSpacing: '0.1em' }}>
                          {line.role === 'assistant' ? 'Interviewer' : 'You'}
                        </MonoLabel>
                        <Typography sx={{ mt: 0.15, fontSize: 13.5, lineHeight: 1.65 }}>
                          {line.text}
                        </Typography>
                      </Box>
                    </Stack>
                  ))}
                </Stack>
              )}
            </Box>
          </Box>

          <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
            {!isActive && status !== 'completed' ? (
              <Button
                variant="contained"
                size="large"
                startIcon={<MicIcon />}
                onClick={() => void startInterview()}
                disabled={!voiceSupported || !assessment}
              >
                Start voice interview
              </Button>
            ) : null}
            {isActive ? (
              <>
                <Button
                  variant="contained"
                  color="error"
                  size="large"
                  startIcon={<CallEndIcon />}
                  onClick={stopInterview}
                >
                  End interview
                </Button>
                <IconButton
                  aria-label={isMuted ? 'Unmute microphone' : 'Mute microphone'}
                  onClick={toggleMute}
                  sx={{
                    border: '1px solid',
                    borderColor: 'text.primary',
                    '&:hover': { bgcolor: colors.paperDeep },
                  }}
                >
                  {isMuted ? <MicOffIcon /> : <MicIcon />}
                </IconButton>
                <Typography sx={{ fontFamily: fonts.mono, fontSize: 9, color: 'text.secondary' }}>
                  {isMuted
                    ? 'Microphone muted — the interviewer cannot hear you.'
                    : 'Live. You can interrupt the interviewer.'}
                </Typography>
              </>
            ) : null}
            {status === 'completed' ? (
              <Alert severity="success" sx={{ flexGrow: 1 }}>
                Submitted. Thank you — your answers were recorded privately.
              </Alert>
            ) : null}
          </Stack>

          <Box sx={{ pt: 1.25, borderTop: '1px dashed', borderColor: 'divider' }}>
            <MonoLabel sx={{ fontSize: 8 }}>
              Audio is never stored · Transcript and confirmed answers only
            </MonoLabel>
          </Box>
        </Stack>
      </DialogContent>
    </Dialog>
  )
}
