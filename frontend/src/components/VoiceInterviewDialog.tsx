import CallEndIcon from '@mui/icons-material/CallEnd'
import MicIcon from '@mui/icons-material/Mic'
import MicOffIcon from '@mui/icons-material/MicOff'
import PersonIcon from '@mui/icons-material/Person'
import SmartToyIcon from '@mui/icons-material/SmartToy'
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  LinearProgress,
  Paper,
  Stack,
  Typography,
} from '@mui/material'
import { useEffect, useRef, useState } from 'react'
import { createVoiceSession, voiceWebSocketUrl } from '../lib/api'
import type { AiToolExperience, Assessment, VoiceQuestionState } from '../types'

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
          'Voice connection failed. Check your connection and try again, or use the typed form.',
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
          : 'Could not start voice mode. Check microphone permission, or use the typed form.',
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
      <DialogTitle sx={{ pb: 1 }}>
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
          <Stack
            sx={{
              alignItems: 'center',
              justifyContent: 'center',
              width: 40,
              height: 40,
              borderRadius: 2,
              bgcolor: 'primary.main',
              color: 'primary.contrastText',
            }}
          >
            <MicIcon />
          </Stack>
          <Box>
            <Typography variant="h6" sx={{ lineHeight: 1.2 }}>
              Voice interview
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {assessment?.title ?? 'Questionnaire'}
            </Typography>
          </Box>
        </Stack>
      </DialogTitle>

      <DialogContent>
        <Stack spacing={2.5}>
          {!voiceSupported ? (
            <Alert severity="warning">
              This browser does not support the microphone streaming this feature needs (try a
              recent Chrome or Edge). The typed form below works everywhere.
            </Alert>
          ) : null}
          <Alert severity="info">
            Your voice is processed live by Gemini. Only the transcript and your answers are saved —
            audio is not stored. The interviewer asks one question at a time and records an answer
            only after you confirm it. You can stop anytime and continue in the typed form.
          </Alert>

          {error ? <Alert severity="error">{error}</Alert> : null}

          <Paper variant="outlined" sx={{ p: 2.5, bgcolor: '#fbf8f1' }}>
            <Stack spacing={1.25}>
              <Stack
                direction="row"
                sx={{ justifyContent: 'space-between', alignItems: 'baseline' }}
              >
                <Typography
                  variant="overline"
                  color="secondary.main"
                  sx={{ fontWeight: 700, letterSpacing: '0.1em' }}
                >
                  {currentQuestion
                    ? 'Question ' + currentQuestion.index + ' of ' + currentQuestion.total
                    : 'Not started'}
                </Typography>
                <Chip
                  size="small"
                  label={status}
                  color={
                    status === 'completed'
                      ? 'success'
                      : status === 'speaking'
                        ? 'secondary'
                        : 'primary'
                  }
                  variant="outlined"
                  sx={{ textTransform: 'capitalize' }}
                />
              </Stack>
              <LinearProgress
                variant="determinate"
                value={progressPercent}
                sx={{
                  height: 8,
                  borderRadius: 99,
                  bgcolor: '#ece5d3',
                  '& .MuiLinearProgress-bar': { bgcolor: 'secondary.main', borderRadius: 99 },
                }}
              />
              <Typography
                variant="h6"
                sx={{ fontFamily: '"Fraunces", Georgia, serif', fontWeight: 560, lineHeight: 1.35 }}
              >
                {currentQuestion
                  ? currentQuestion.text
                  : status === 'completed'
                    ? 'All done — thank you.'
                    : 'Press Start and the interviewer will greet you, then ask the first question.'}
              </Typography>
              {currentQuestion?.type === 'mcq' ? (
                <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap' }}>
                  {currentQuestion.options.map((option) => (
                    <Chip key={option} label={option} variant="outlined" size="small" />
                  ))}
                </Stack>
              ) : null}
              {currentQuestion?.type === 'statement' ? (
                <Typography variant="body2" color="text.secondary">
                  Answer with strongly disagree / disagree / neutral / agree / strongly agree — or a
                  number 1–5.
                </Typography>
              ) : null}
            </Stack>
          </Paper>

          <Box
            sx={{
              height: 260,
              overflowY: 'auto',
              border: '1px solid',
              borderColor: 'divider',
              borderRadius: 2,
              bgcolor: 'background.paper',
              p: 2,
            }}
          >
            {transcript.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                Transcript will appear here as you talk.
              </Typography>
            ) : (
              <Stack spacing={1.75}>
                {transcript.map((line, index) => (
                  <Stack
                    key={index}
                    direction="row"
                    spacing={1.25}
                    sx={{ alignItems: 'flex-start' }}
                  >
                    <Avatar
                      sx={{
                        width: 28,
                        height: 28,
                        fontSize: 13,
                        bgcolor: line.role === 'assistant' ? 'primary.main' : 'secondary.main',
                      }}
                    >
                      {line.role === 'assistant' ? (
                        <SmartToyIcon fontSize="small" />
                      ) : (
                        <PersonIcon fontSize="small" />
                      )}
                    </Avatar>
                    <Typography variant="body2" sx={{ lineHeight: 1.6, pt: 0.35 }}>
                      <strong>{line.role === 'assistant' ? 'Interviewer' : 'You'}:</strong>{' '}
                      {line.text}
                    </Typography>
                  </Stack>
                ))}
              </Stack>
            )}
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
                  sx={{ border: '1px solid', borderColor: 'divider' }}
                >
                  {isMuted ? <MicOffIcon /> : <MicIcon />}
                </IconButton>
                <Typography variant="body2" color="text.secondary">
                  {isMuted
                    ? 'Microphone muted — the interviewer cannot hear you.'
                    : 'Speaking is live. You can interrupt the interviewer.'}
                </Typography>
              </>
            ) : null}
            {status === 'completed' ? (
              <Alert severity="success" sx={{ flexGrow: 1 }}>
                Submitted. Thank you — your answers were recorded privately.
              </Alert>
            ) : null}
          </Stack>
        </Stack>
      </DialogContent>
    </Dialog>
  )
}
