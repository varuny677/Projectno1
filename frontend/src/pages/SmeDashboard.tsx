import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import ArrowForwardIcon from '@mui/icons-material/ArrowForward'
import CheckCircleIcon from '@mui/icons-material/CheckCircle'
import MicIcon from '@mui/icons-material/Mic'
import SendIcon from '@mui/icons-material/Send'
import {
  Alert,
  Avatar,
  Box,
  Button,
  FormControl,
  InputLabel,
  LinearProgress,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { AppHeader } from '../components/AppHeader'
import { EmptyState, MonoLabel, PageFooter, Panel, Stamp } from '../components/ui'
import { VoiceInterviewDialog } from '../components/VoiceInterviewDialog'
import { useAuth } from '../context/AuthContext'
import { fetchAssessments, submitAssessment } from '../lib/api'
import { colors, fonts } from '../theme'
import type { AiToolExperience, Assessment } from '../types'

const likertLabels = ['Strongly disagree', 'Disagree', 'Neutral', 'Agree', 'Strongly agree']
const likertShort = ['Str. disagree', 'Disagree', 'Neutral', 'Agree', 'Str. agree']

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

export function SmeDashboard() {
  const { user } = useAuth()
  const [assessments, setAssessments] = useState<Assessment[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [activeQuestionIndex, setActiveQuestionIndex] = useState(0)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [yearsExperience, setYearsExperience] = useState(
    user?.yearsExperience ? String(user.yearsExperience) : '',
  )
  const [aiToolExperience, setAiToolExperience] = useState<AiToolExperience>(
    user?.aiToolExperience ?? 'basic',
  )
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [receiptTitle, setReceiptTitle] = useState('')
  const [isVoiceOpen, setIsVoiceOpen] = useState(false)

  const loadAssessments = useCallback(async () => {
    setIsLoading(true)
    setError('')
    try {
      const loaded = await fetchAssessments()
      setAssessments(loaded)
      setSelectedId((current) => current || (loaded.find((item) => !item.submittedByMe)?.id ?? ''))
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load questionnaires')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadAssessments()
  }, [loadAssessments])

  const selected = selectedId
    ? assessments.find((assessment) => assessment.id === selectedId)
    : undefined
  const selectedIndex = selected
    ? assessments.findIndex((assessment) => assessment.id === selected.id)
    : -1
  const answeredCount = selected
    ? selected.questions.filter((question) => answers[question.id]).length
    : 0
  const totalQuestions = selected?.questions.length ?? 0
  const currentQuestion = selected?.questions[activeQuestionIndex]
  const allAnswered = totalQuestions > 0 && answeredCount === totalQuestions
  const openCount = assessments.filter((assessment) => !assessment.submittedByMe).length
  const progressPercent = Math.round((answeredCount / Math.max(1, totalQuestions)) * 100)

  function selectAssessment(id: string) {
    setSelectedId(id)
    setActiveQuestionIndex(0)
    setError('')
    setReceiptTitle('')
  }

  function answerQuestion(questionId: string, value: string) {
    setAnswers((current) => ({ ...current, [questionId]: value }))
    setError('')
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selected) return
    setError('')
    const missingIndex = selected.questions.findIndex((question) => !answers[question.id])
    if (missingIndex >= 0) {
      setActiveQuestionIndex(missingIndex)
      setError(
        'Question ' +
          (missingIndex + 1) +
          ' is still open. Answer every question before submitting.',
      )
      return
    }
    const numericYears = Number(yearsExperience)
    if (!Number.isInteger(numericYears) || numericYears < 0 || numericYears > 60) {
      setError('Enter your years of experience in the field (0–60) before submitting.')
      return
    }
    setIsSubmitting(true)
    try {
      const numericAnswers: Record<string, string | number> = {}
      for (const question of selected.questions) {
        numericAnswers[question.id] =
          question.type === 'statement' ? Number(answers[question.id]) : answers[question.id]
      }
      await submitAssessment(selected.id, {
        yearsExperience: numericYears,
        aiToolExperience,
        answers: numericAnswers,
      })
      setReceiptTitle(selected.title)
      setAnswers({})
      setActiveQuestionIndex(0)
      await loadAssessments()
      setSelectedId('')
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Could not submit your answers')
    } finally {
      setIsSubmitting(false)
    }
  }

  function openVoiceMode() {
    const numericYears = Number(yearsExperience)
    if (!Number.isInteger(numericYears) || numericYears < 0 || numericYears > 60) {
      setError(
        'Confirm your years of experience above first — voice mode uses it for weighting, just like the typed sheet.',
      )
      return
    }
    setError('')
    setIsVoiceOpen(true)
  }

  function renderOptions() {
    if (!selected || !currentQuestion) return null

    const optionSx = (checked: boolean) => ({
      all: 'unset' as const,
      boxSizing: 'border-box' as const,
      cursor: 'pointer',
      border: '1px solid',
      borderColor: checked ? colors.spruce : colors.border,
      bgcolor: checked ? colors.spruceSoft : '#ffffff',
      color: checked ? colors.spruceDeep : 'text.primary',
      borderRadius: '6px',
      transition: 'border-color 120ms ease, background-color 120ms ease',
      '&:hover': { borderColor: checked ? colors.spruce : '#b6bdc0' },
      '&:focus-visible': {
        outline: '2px solid',
        outlineColor: colors.spruceBright,
        outlineOffset: 2,
      },
    })

    if (currentQuestion.type === 'mcq') {
      return (
        <Box sx={{ display: 'grid', gap: 1 }}>
          {currentQuestion.options.map((option, optionIndex) => {
            const checked = answers[currentQuestion.id] === option
            return (
              <Box
                key={option}
                component="button"
                type="button"
                aria-pressed={checked}
                onClick={() => answerQuestion(currentQuestion.id, option)}
                sx={{
                  ...optionSx(checked),
                  px: 2,
                  py: 1.35,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1.5,
                  textAlign: 'left',
                  width: '100%',
                }}
              >
                <Box
                  aria-hidden
                  sx={{
                    width: 26,
                    height: 26,
                    flexShrink: 0,
                    display: 'grid',
                    placeItems: 'center',
                    borderRadius: '4px',
                    border: '1px solid',
                    borderColor: checked ? colors.spruce : colors.border,
                    bgcolor: checked ? colors.spruce : '#ffffff',
                    color: checked ? '#ffffff' : colors.slate,
                    fontFamily: fonts.mono,
                    fontSize: 11,
                    fontWeight: 500,
                  }}
                >
                  {String.fromCharCode(65 + optionIndex)}
                </Box>
                <Typography sx={{ fontSize: 14, fontWeight: 500, flexGrow: 1, lineHeight: 1.4 }}>
                  {option}
                </Typography>
                {checked ? (
                  <CheckCircleIcon sx={{ fontSize: 19, color: 'primary.main', flexShrink: 0 }} />
                ) : (
                  <Box
                    aria-hidden
                    sx={{
                      width: 16,
                      height: 16,
                      flexShrink: 0,
                      borderRadius: '50%',
                      border: '1px solid',
                      borderColor: colors.border,
                    }}
                  />
                )}
              </Box>
            )
          })}
        </Box>
      )
    }

    return (
      <Box>
        <Box
          role="group"
          aria-label="Rate from 1, strongly disagree, to 5, strongly agree"
          sx={{
            display: 'grid',
            gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
            gap: { xs: 0.75, sm: 1 },
          }}
        >
          {likertShort.map((shortLabel, index) => {
            const value = String(index + 1)
            const checked = answers[currentQuestion.id] === value
            return (
              <Box
                key={value}
                component="button"
                type="button"
                aria-pressed={checked}
                aria-label={likertLabels[index]}
                onClick={() => answerQuestion(currentQuestion.id, value)}
                sx={{
                  ...optionSx(checked),
                  px: { xs: 0.25, sm: 0.75 },
                  py: { xs: 1.35, sm: 1.6 },
                  width: '100%',
                  textAlign: 'center',
                  bgcolor: checked ? colors.spruce : '#ffffff',
                  color: checked ? '#ffffff' : 'text.primary',
                  borderColor: checked ? colors.spruce : colors.border,
                  '&:hover': { borderColor: checked ? colors.spruce : colors.spruceBright },
                }}
              >
                <Typography
                  component="span"
                  sx={{
                    display: 'block',
                    fontSize: { xs: 22, sm: 26 },
                    fontWeight: 500,
                    lineHeight: 1,
                    color: checked ? '#ffffff' : colors.ink,
                  }}
                >
                  {index + 1}
                </Typography>
                <Typography
                  component="span"
                  sx={{
                    display: 'block',
                    mt: 0.75,
                    fontSize: { xs: 8.5, sm: 10 },
                    fontWeight: 500,
                    lineHeight: 1.25,
                    letterSpacing: '0.01em',
                    color: checked ? 'rgba(255,255,255,0.82)' : 'text.secondary',
                  }}
                >
                  {shortLabel}
                </Typography>
              </Box>
            )
          })}
        </Box>
        <Stack direction="row" sx={{ justifyContent: 'space-between', mt: 1, gap: 1 }}>
          <MonoLabel sx={{ fontSize: 9 }}>Strongly disagree</MonoLabel>
          <MonoLabel sx={{ fontSize: 9, textAlign: 'right' }}>Strongly agree</MonoLabel>
        </Stack>
      </Box>
    )
  }

  return (
    <Box>
      <AppHeader />
      <Box
        component="main"
        sx={{ maxWidth: 1280, mx: 'auto', px: { xs: 2.5, md: 5 }, py: { xs: 4, md: 6 } }}
      >
        <Stack
          direction="row"
          sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 2 }}
        >
          <MonoLabel color="primary.main">SME response portal</MonoLabel>
          <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
            <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: colors.success }} />
            <MonoLabel sx={{ fontSize: 10 }}>Private channel on</MonoLabel>
          </Stack>
        </Stack>

        <Box
          sx={{
            mt: 2,
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', lg: '1.22fr 0.78fr' },
            gap: { xs: 3.5, lg: 5 },
            alignItems: 'end',
          }}
        >
          <Box>
            <Typography
              component="h1"
              sx={{
                fontSize: { xs: 36, sm: 44, md: 52 },
                fontWeight: 300,
                lineHeight: 1.05,
                letterSpacing: '-0.03em',
                maxWidth: '16ch',
                color: colors.ink,
              }}
            >
              Your experience,
              <br />
              <Box component="span" sx={{ color: 'primary.main' }}>
                on the record.
              </Box>
            </Typography>
            <Typography
              sx={{
                mt: 2.25,
                maxWidth: '58ch',
                fontSize: { xs: 14.5, md: 15.5 },
                lineHeight: 1.75,
                color: 'text.secondary',
              }}
            >
              Answer privately, from your own real cases. Nobody sees your individual responses —
              the differences between experts are exactly what the FDE needs to learn from.
            </Typography>
            <Stack direction="row" spacing={1} sx={{ mt: 2, flexWrap: 'wrap', gap: 1 }}>
              <Stamp label="Private · one voice" />
              <Stamp label="No group answer" />
              <Stamp label="About five minutes" />
            </Stack>
          </Box>

          {user ? (
            <Panel sx={{ p: 2.5 }}>
              <Stack
                direction="row"
                sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 2 }}
              >
                <MonoLabel>Respondent</MonoLabel>
                <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
                  <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: colors.success }} />
                  <MonoLabel sx={{ fontSize: 9.5, color: 'success.main' }}>Verified</MonoLabel>
                </Stack>
              </Stack>
              <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', mt: 1.75 }}>
                <Avatar
                  sx={{
                    width: 46,
                    height: 46,
                    bgcolor: colors.spruceSoft,
                    color: colors.spruceDeep,
                    fontSize: 14,
                    fontWeight: 600,
                    border: '1px solid',
                    borderColor: '#cbe5e9',
                  }}
                >
                  {getInitials(user.name)}
                </Avatar>
                <Box sx={{ minWidth: 0 }}>
                  <Typography sx={{ fontWeight: 600, lineHeight: 1.25 }}>{user.name}</Typography>
                  <Typography sx={{ fontSize: 12.5, color: 'text.secondary' }}>
                    {user.title}
                  </Typography>
                  <MonoLabel sx={{ fontSize: 9, mt: 0.5 }}>
                    {user.yearsExperience !== null ? user.yearsExperience + ' yrs' : 'Years unset'}
                    {user.aiToolExperience ? ' · AI / ' + user.aiToolExperience : ''}
                  </MonoLabel>
                </Box>
              </Stack>
              <Box sx={{ mt: 2, pt: 1.75, borderTop: '1px solid', borderColor: 'divider' }}>
                <MonoLabel>Your context</MonoLabel>
                <Typography
                  sx={{ mt: 0.5, fontSize: 12, lineHeight: 1.65, color: 'text.secondary' }}
                >
                  Years in the field and AI familiarity only group your answers. They never rank
                  your expertise.
                </Typography>
              </Box>
            </Panel>
          ) : null}
        </Box>

        {error ? (
          <Alert severity="error" sx={{ mt: 3 }}>
            {error}
          </Alert>
        ) : null}

        <Box
          sx={{
            mt: { xs: 4, md: 5 },
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', lg: '0.76fr 1.24fr' },
            gap: { xs: 3, lg: 3.5 },
            alignItems: 'start',
          }}
        >
          <Panel sx={{ position: { lg: 'sticky' }, top: { lg: 88 } }}>
            <Box
              sx={{
                px: 2.25,
                py: 1.75,
                borderBottom: '1px solid',
                borderColor: 'divider',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 2,
              }}
            >
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <Typography sx={{ fontSize: 14, fontWeight: 600, color: colors.ink }}>
                  Assignments
                </Typography>
                <Stamp label={String(assessments.length)} />
              </Stack>
              <MonoLabel sx={{ fontSize: 9.5 }}>{openCount} open</MonoLabel>
            </Box>

            {isLoading ? (
              <Box sx={{ px: 2.25, py: 4 }}>
                <MonoLabel>Reading the board…</MonoLabel>
              </Box>
            ) : assessments.length === 0 ? (
              <Box sx={{ p: 2.5 }}>
                <Typography sx={{ fontSize: 20, fontWeight: 500, lineHeight: 1.25 }}>
                  The desk is clear.
                </Typography>
                <Typography sx={{ mt: 1, fontSize: 13, lineHeight: 1.7, color: 'text.secondary' }}>
                  No published questionnaires yet. Check back shortly.
                </Typography>
              </Box>
            ) : (
              <Box>
                {assessments.map((assessment, index) => {
                  const isSelected = assessment.id === selectedId
                  const done = assessment.submittedByMe
                  return (
                    <Box
                      key={assessment.id}
                      component="button"
                      type="button"
                      disabled={done}
                      aria-current={isSelected ? 'true' : undefined}
                      onClick={() => selectAssessment(assessment.id)}
                      sx={{
                        all: 'unset',
                        boxSizing: 'border-box',
                        cursor: done ? 'default' : 'pointer',
                        display: 'grid',
                        gridTemplateColumns: '32px 1fr auto',
                        gap: 1.5,
                        alignItems: 'center',
                        width: '100%',
                        px: 2.25,
                        py: 1.75,
                        borderBottom: '1px solid',
                        borderColor: 'divider',
                        bgcolor: isSelected ? colors.spruceSoft : 'transparent',
                        boxShadow: isSelected ? 'inset 3px 0 0 ' + colors.spruce : 'none',
                        color: 'text.primary',
                        opacity: done ? 0.55 : 1,
                        transition: 'background-color 120ms ease, box-shadow 120ms ease',
                        '&:hover': {
                          bgcolor: done
                            ? 'transparent'
                            : isSelected
                              ? colors.spruceSoft
                              : colors.surfaceTint,
                        },
                        '&:focus-visible': {
                          outline: '2px solid',
                          outlineColor: colors.spruceBright,
                          outlineOffset: -2,
                        },
                      }}
                    >
                      <Typography
                        sx={{
                          fontFamily: fonts.mono,
                          fontSize: 11,
                          color: isSelected ? colors.spruceDark : 'text.secondary',
                        }}
                      >
                        {pad(index + 1)}
                      </Typography>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography
                          sx={{
                            fontSize: 14,
                            fontWeight: isSelected ? 600 : 500,
                            lineHeight: 1.35,
                            color: isSelected ? colors.spruceDeep : colors.ink,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {assessment.title}
                        </Typography>
                        <Typography
                          sx={{
                            mt: 0.5,
                            fontSize: 11.5,
                            color: isSelected ? colors.spruceDark : 'text.secondary',
                          }}
                        >
                          {assessment.questionCount} questions · ~5 min
                        </Typography>
                      </Box>
                      <Stamp
                        label={done ? 'Lodged' : isSelected ? 'Open' : 'To do'}
                        color={done ? 'success.main' : isSelected ? colors.spruce : undefined}
                        solid={isSelected}
                      />
                    </Box>
                  )
                })}
              </Box>
            )}
            <Box sx={{ px: 2.25, py: 1.5, bgcolor: colors.surfaceSubtle }}>
              <Typography sx={{ fontSize: 11.5, lineHeight: 1.6, color: 'text.secondary' }}>
                A sheet closes after submission. Each one can be answered once.
              </Typography>
            </Box>
          </Panel>

          <Panel>
            {!selected ? (
              receiptTitle ? (
                <Box sx={{ p: { xs: 3, md: 4.5 } }}>
                  <Stack direction="row" spacing={1.75} sx={{ alignItems: 'center' }}>
                    <Box
                      sx={{
                        width: 46,
                        height: 46,
                        display: 'grid',
                        placeItems: 'center',
                        borderRadius: '50%',
                        bgcolor: colors.successSoft,
                        color: 'success.main',
                        flexShrink: 0,
                      }}
                    >
                      <CheckCircleIcon />
                    </Box>
                    <Box>
                      <MonoLabel color="success.main">Submission receipt</MonoLabel>
                      <Typography
                        sx={{
                          fontSize: { xs: 26, md: 30 },
                          fontWeight: 500,
                          lineHeight: 1.15,
                          letterSpacing: '-0.01em',
                        }}
                      >
                        Response lodged.
                      </Typography>
                    </Box>
                  </Stack>
                  <Typography
                    sx={{
                      mt: 2.5,
                      color: 'text.secondary',
                      fontSize: 14,
                      lineHeight: 1.75,
                      maxWidth: '54ch',
                    }}
                  >
                    Thank you. Your answers to <strong>{receiptTitle}</strong> were recorded
                    privately. Nobody sees your individual responses, and this sheet cannot be
                    submitted again.
                  </Typography>
                  <Box sx={{ mt: 3, pt: 2, borderTop: '1px solid', borderColor: 'divider' }}>
                    <MonoLabel sx={{ fontSize: 9.5 }}>
                      Receipt · private, no individual answers exposed
                    </MonoLabel>
                  </Box>
                  <Button
                    variant="outlined"
                    sx={{ mt: 3 }}
                    onClick={() => {
                      setReceiptTitle('')
                      const next = assessments.find((assessment) => !assessment.submittedByMe)
                      if (next) selectAssessment(next.id)
                    }}
                  >
                    Back to assignments
                  </Button>
                </Box>
              ) : (
                <EmptyState
                  code={isLoading ? 'Reading the board' : 'No sheet selected'}
                  title="Pick up an interview sheet."
                  traceSeed={4}
                >
                  Statements are rated 1 (strongly disagree) to 5 (strongly agree) based on your own
                  day-to-day experience. Choose an assignment on the left to begin — or finish it by
                  voice.
                </EmptyState>
              )
            ) : (
              <Box component="form" onSubmit={handleSubmit}>
                <Box
                  sx={{
                    p: { xs: 2.5, md: 3.5 },
                    bgcolor: colors.surfaceSubtle,
                    borderBottom: '1px solid',
                    borderColor: 'divider',
                  }}
                >
                  <Stack
                    direction="row"
                    sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 2 }}
                  >
                    <MonoLabel color="primary.main">
                      Interview sheet / {pad(selectedIndex + 1)}
                    </MonoLabel>
                    <MonoLabel sx={{ fontSize: 9.5 }}>Private · one submission</MonoLabel>
                  </Stack>
                  <Typography
                    sx={{
                      fontSize: { xs: 25, md: 30 },
                      fontWeight: 500,
                      lineHeight: 1.15,
                      letterSpacing: '-0.015em',
                      mt: 1.25,
                      maxWidth: '26ch',
                      color: colors.ink,
                    }}
                  >
                    {selected.title}
                  </Typography>
                  <Typography
                    sx={{
                      mt: 1,
                      fontSize: 13.5,
                      lineHeight: 1.7,
                      color: 'text.secondary',
                      maxWidth: '70ch',
                    }}
                  >
                    {selected.description}
                  </Typography>
                  <Stack
                    direction="row"
                    spacing={1}
                    sx={{ mt: 2, alignItems: 'center', flexWrap: 'wrap', gap: 1 }}
                  >
                    <Stamp label={totalQuestions + ' questions'} />
                    <Stamp label="About 5 min" />
                    <Button
                      type="button"
                      variant="outlined"
                      size="small"
                      startIcon={<MicIcon />}
                      onClick={openVoiceMode}
                    >
                      Answer by voice
                    </Button>
                  </Stack>

                  <Box sx={{ mt: 2.5 }}>
                    <Stack
                      direction="row"
                      sx={{ alignItems: 'baseline', justifyContent: 'space-between', mb: 0.75 }}
                    >
                      <MonoLabel sx={{ fontSize: 10 }}>
                        {answeredCount} of {totalQuestions} answered
                      </MonoLabel>
                      <MonoLabel sx={{ fontSize: 10 }}>{progressPercent}%</MonoLabel>
                    </Stack>
                    <LinearProgress variant="determinate" value={progressPercent} />
                    <Box
                      sx={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(' + Math.max(1, totalQuestions) + ', 1fr)',
                        gap: 0.5,
                        mt: 1,
                      }}
                    >
                      {selected.questions.map((question, index) => {
                        const answered = Boolean(answers[question.id])
                        const current = index === activeQuestionIndex
                        return (
                          <Box
                            key={question.id}
                            component="button"
                            type="button"
                            aria-label={'Go to question ' + (index + 1)}
                            aria-current={current ? 'true' : undefined}
                            onClick={() => setActiveQuestionIndex(index)}
                            sx={{
                              all: 'unset',
                              cursor: 'pointer',
                              height: 6,
                              borderRadius: '3px',
                              bgcolor: answered
                                ? colors.spruce
                                : current
                                  ? colors.spruceSoft
                                  : '#e7eaed',
                              transition: 'background-color 120ms ease',
                              '&:hover': { bgcolor: answered ? colors.spruceDark : '#c5cbd0' },
                              '&:focus-visible': {
                                outline: '2px solid',
                                outlineColor: colors.spruceBright,
                                outlineOffset: 2,
                              },
                            }}
                          />
                        )
                      })}
                    </Box>
                  </Box>
                </Box>

                <Box
                  sx={{
                    p: { xs: 2.5, md: 3.5 },
                    borderBottom: '1px solid',
                    borderColor: 'divider',
                  }}
                >
                  <MonoLabel>Context, not judgement</MonoLabel>
                  <Box
                    sx={{
                      mt: 1.5,
                      display: 'grid',
                      gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                      gap: 2,
                    }}
                  >
                    <TextField
                      label="Years of experience in this field"
                      type="number"
                      slotProps={{ htmlInput: { min: 0, max: 60 } }}
                      value={yearsExperience}
                      onChange={(event) => setYearsExperience(event.target.value)}
                      required
                    />
                    <FormControl fullWidth>
                      <InputLabel id="ai-experience-label">Experience with AI tools</InputLabel>
                      <Select
                        labelId="ai-experience-label"
                        label="Experience with AI tools"
                        value={aiToolExperience}
                        onChange={(event) =>
                          setAiToolExperience(event.target.value as AiToolExperience)
                        }
                      >
                        <MenuItem value="none">Never used them</MenuItem>
                        <MenuItem value="basic">Tried them a little</MenuItem>
                        <MenuItem value="regular">Use them regularly</MenuItem>
                        <MenuItem value="advanced">Use AI tools deeply / often</MenuItem>
                      </Select>
                    </FormControl>
                  </Box>
                </Box>

                {currentQuestion ? (
                  <Box sx={{ p: { xs: 2.5, md: 3.5 } }}>
                    <Stack
                      direction="row"
                      sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 2 }}
                    >
                      <MonoLabel color="primary.main">
                        Question {pad(activeQuestionIndex + 1)} / {pad(totalQuestions)}
                      </MonoLabel>
                      <Stamp label={currentQuestion.type === 'mcq' ? 'Choose one' : 'Scale 1–5'} />
                    </Stack>
                    <Typography
                      sx={{
                        fontSize: { xs: 20, md: 24 },
                        fontWeight: 500,
                        lineHeight: 1.3,
                        letterSpacing: '-0.01em',
                        mt: 1.25,
                        maxWidth: '38ch',
                        color: colors.ink,
                      }}
                    >
                      {currentQuestion.text}
                    </Typography>
                    <Box sx={{ mt: 2.5 }}>{renderOptions()}</Box>

                    <Box
                      sx={{
                        mt: 3,
                        pt: 2.5,
                        borderTop: '1px solid',
                        borderColor: 'divider',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 1.5,
                        flexWrap: 'wrap',
                      }}
                    >
                      <Button
                        type="button"
                        variant="outlined"
                        startIcon={<ArrowBackIcon />}
                        disabled={activeQuestionIndex === 0}
                        onClick={() => setActiveQuestionIndex((index) => Math.max(0, index - 1))}
                      >
                        Previous
                      </Button>
                      <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
                        {selected.questions.map((question, index) => {
                          const answered = Boolean(answers[question.id])
                          const current = index === activeQuestionIndex
                          return (
                            <Box
                              key={question.id}
                              component="button"
                              type="button"
                              aria-label={'Question ' + (index + 1)}
                              aria-current={current ? 'true' : undefined}
                              onClick={() => setActiveQuestionIndex(index)}
                              sx={{
                                all: 'unset',
                                cursor: 'pointer',
                                width: 28,
                                height: 28,
                                display: 'grid',
                                placeItems: 'center',
                                borderRadius: '4px',
                                fontFamily: fonts.mono,
                                fontSize: 11,
                                border: '1px solid',
                                borderColor: current
                                  ? colors.spruce
                                  : answered
                                    ? colors.spruce
                                    : colors.border,
                                bgcolor: current
                                  ? colors.spruce
                                  : answered
                                    ? colors.spruceSoft
                                    : '#ffffff',
                                color: current
                                  ? '#ffffff'
                                  : answered
                                    ? colors.spruceDark
                                    : colors.slate,
                                '&:hover': { borderColor: colors.spruce },
                                '&:focus-visible': {
                                  outline: '2px solid',
                                  outlineColor: colors.spruceBright,
                                  outlineOffset: 2,
                                },
                              }}
                            >
                              {pad(index + 1)}
                            </Box>
                          )
                        })}
                      </Stack>
                      {activeQuestionIndex < totalQuestions - 1 ? (
                        <Button
                          type="button"
                          variant="contained"
                          endIcon={<ArrowForwardIcon />}
                          onClick={() =>
                            setActiveQuestionIndex((index) =>
                              Math.min(totalQuestions - 1, index + 1),
                            )
                          }
                        >
                          Next
                        </Button>
                      ) : (
                        <MonoLabel sx={{ fontSize: 9.5 }}>End of sheet</MonoLabel>
                      )}
                    </Box>
                  </Box>
                ) : null}

                <Box
                  sx={{
                    px: { xs: 2.5, md: 3.5 },
                    py: 2.5,
                    borderTop: '1px solid',
                    borderColor: 'divider',
                    bgcolor: allAnswered ? colors.successSoft : colors.surfaceSubtle,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 2,
                    flexWrap: 'wrap',
                  }}
                >
                  <Box sx={{ maxWidth: '55ch' }}>
                    <MonoLabel color={allAnswered ? 'success.main' : undefined}>
                      {allAnswered ? 'Ready to lodge' : 'Submission'}
                    </MonoLabel>
                    <Typography
                      sx={{ mt: 0.35, fontSize: 12.5, lineHeight: 1.6, color: 'text.secondary' }}
                    >
                      {allAnswered
                        ? 'All questions answered. Your responses are final once submitted.'
                        : 'Every question must be answered. Use the squares to jump back.'}
                    </Typography>
                  </Box>
                  <Button
                    type="submit"
                    variant="contained"
                    startIcon={<SendIcon />}
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? 'Submitting…' : 'Submit private responses'}
                  </Button>
                </Box>
              </Box>
            )}
          </Panel>
        </Box>
      </Box>

      <PageFooter note="SME responses stay private. Views are compared as groups, never as a leaderboard." />

      <VoiceInterviewDialog
        open={isVoiceOpen}
        assessment={selected ?? null}
        yearsExperience={Number(yearsExperience) || 0}
        aiToolExperience={aiToolExperience}
        onClose={() => setIsVoiceOpen(false)}
        onAnswersUpdate={(draftAnswers) =>
          setAnswers((current) => {
            const next = { ...current }
            for (const [questionId, value] of Object.entries(draftAnswers)) {
              next[questionId] = String(value)
            }
            return next
          })
        }
        onSubmitted={() => {
          setIsVoiceOpen(false)
          setAnswers({})
          setReceiptTitle(selected?.title ?? 'Your questionnaire')
          void loadAssessments().then(() => setSelectedId(''))
        }}
      />
    </Box>
  )
}
