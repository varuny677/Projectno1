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
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { AppHeader } from '../components/AppHeader'
import { EmptyState, MonoLabel, PageFooter, Stamp } from '../components/ui'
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
      borderColor: checked ? 'text.primary' : 'divider',
      bgcolor: checked ? 'text.primary' : 'background.paper',
      color: checked ? 'background.paper' : 'text.primary',
      transition: 'border-color 120ms ease, background-color 120ms ease',
      '&:hover': { borderColor: 'text.primary' },
      '&:focus-visible': {
        outline: '2px solid',
        outlineColor: 'primary.main',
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
                  py: 1.25,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1.5,
                  textAlign: 'left',
                  width: '100%',
                }}
              >
                <Box
                  sx={{
                    width: 28,
                    height: 28,
                    flexShrink: 0,
                    display: 'grid',
                    placeItems: 'center',
                    border: '1px solid',
                    borderColor: checked ? colors.paper : colors.rule,
                    fontFamily: fonts.mono,
                    fontSize: 10.5,
                  }}
                >
                  {String.fromCharCode(65 + optionIndex)}
                </Box>
                <Typography sx={{ fontSize: 14, fontWeight: 500, flexGrow: 1, lineHeight: 1.4 }}>
                  {option}
                </Typography>
                <Box
                  aria-hidden
                  sx={{
                    width: 12,
                    height: 12,
                    flexShrink: 0,
                    border: '1px solid',
                    borderColor: checked ? colors.paper : colors.ink,
                    bgcolor: checked ? colors.paper : 'transparent',
                  }}
                />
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
            gap: { xs: 0.5, sm: 1 },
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
                  px: { xs: 0.25, sm: 0.5 },
                  py: { xs: 1.25, sm: 1.5 },
                  width: '100%',
                  textAlign: 'center',
                }}
              >
                <Typography
                  component="span"
                  sx={{
                    display: 'block',
                    fontFamily: fonts.serif,
                    fontSize: { xs: 26, sm: 32 },
                    lineHeight: 1,
                    color: checked ? colors.paper : colors.ink,
                  }}
                >
                  {index + 1}
                </Typography>
                <Typography
                  component="span"
                  sx={{
                    display: 'block',
                    mt: 0.75,
                    fontFamily: fonts.mono,
                    fontSize: { xs: 7, sm: 8 },
                    lineHeight: 1.25,
                    letterSpacing: '0.03em',
                    textTransform: 'uppercase',
                    color: checked ? 'rgba(251,247,237,0.66)' : 'text.secondary',
                  }}
                >
                  {shortLabel}
                </Typography>
              </Box>
            )
          })}
        </Box>
        <Stack direction="row" sx={{ justifyContent: 'space-between', mt: 1, gap: 1 }}>
          <MonoLabel sx={{ fontSize: 8 }}>Strongly disagree</MonoLabel>
          <MonoLabel sx={{ fontSize: 8, textAlign: 'right' }}>Strongly agree</MonoLabel>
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
          <MonoLabel color="secondary.main">SME / Response portal</MonoLabel>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <Box sx={{ width: 6, height: 6, bgcolor: colors.green }} />
            <MonoLabel sx={{ fontSize: 9 }}>Private channel / on</MonoLabel>
          </Stack>
        </Stack>

        <Box
          sx={{
            mt: 2.5,
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', lg: '1.22fr 0.78fr' },
            gap: { xs: 4, lg: 6 },
            alignItems: 'end',
          }}
        >
          <Box>
            <Typography
              variant="h1"
              sx={{ fontSize: { xs: 48, sm: 64, md: 78 }, lineHeight: 0.92, maxWidth: '13ch' }}
            >
              Your experience,
              <br />
              <Box component="span" sx={{ fontStyle: 'italic', color: 'primary.main' }}>
                on the record.
              </Box>
            </Typography>
            <Typography
              sx={{
                mt: 3,
                maxWidth: '58ch',
                fontSize: { xs: 15, md: 16.5 },
                lineHeight: 1.75,
                color: 'text.secondary',
              }}
            >
              Answer privately, from your own real cases. Nobody sees your individual responses —
              the differences between experts are exactly what the FDE needs to learn from.
            </Typography>
            <Stack
              direction="row"
              spacing={{ xs: 2, md: 3 }}
              sx={{ mt: 2.5, flexWrap: 'wrap', gap: 1 }}
            >
              <MonoLabel sx={{ fontSize: 8.5 }}>· Private / one voice</MonoLabel>
              <MonoLabel sx={{ fontSize: 8.5 }}>· No group answer</MonoLabel>
              <MonoLabel sx={{ fontSize: 8.5 }}>· About five minutes</MonoLabel>
            </Stack>
          </Box>

          {user ? (
            <Box
              sx={{
                border: '1px solid',
                borderColor: 'text.primary',
                bgcolor: colors.paperDeep,
                p: 2.5,
              }}
            >
              <Stack
                direction="row"
                sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 2 }}
              >
                <MonoLabel>Respondent / verified</MonoLabel>
                <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
                  <Box sx={{ width: 5, height: 5, bgcolor: colors.green }} />
                  <MonoLabel sx={{ fontSize: 8.5 }}>Active</MonoLabel>
                </Stack>
              </Stack>
              <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', mt: 2 }}>
                <Avatar
                  sx={{
                    width: 46,
                    height: 46,
                    bgcolor: colors.vermilion,
                    color: colors.paper,
                    fontSize: 13,
                  }}
                >
                  {getInitials(user.name)}
                </Avatar>
                <Box sx={{ minWidth: 0 }}>
                  <Typography sx={{ fontWeight: 700, lineHeight: 1.25 }}>{user.name}</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {user.title}
                  </Typography>
                  <MonoLabel sx={{ fontSize: 8, mt: 0.5 }}>
                    {user.yearsExperience !== null ? user.yearsExperience + ' yrs' : 'Years unset'}
                    {user.aiToolExperience ? ' · AI / ' + user.aiToolExperience : ''}
                  </MonoLabel>
                </Box>
              </Stack>
              <Box sx={{ mt: 2, pt: 1.5, borderTop: '1px dashed', borderColor: 'divider' }}>
                <MonoLabel>Context, not judgement</MonoLabel>
                <Typography
                  sx={{ mt: 0.5, fontSize: 11.5, lineHeight: 1.65, color: 'text.secondary' }}
                >
                  Years in the field and AI familiarity only group your answers. They never rank
                  your expertise.
                </Typography>
              </Box>
            </Box>
          ) : null}
        </Box>

        {error ? (
          <Alert severity="error" sx={{ mt: 4 }}>
            {error}
          </Alert>
        ) : null}

        <Box
          sx={{
            mt: { xs: 4, md: 6 },
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', lg: '0.78fr 1.22fr' },
            gap: { xs: 3, lg: 4 },
            alignItems: 'start',
          }}
        >
          <Box
            sx={{
              border: '1px solid',
              borderColor: 'divider',
              bgcolor: 'background.paper',
              position: { lg: 'sticky' },
              top: { lg: 88 },
            }}
          >
            <Box
              sx={{
                px: 2,
                py: 1.75,
                borderBottom: '1px solid',
                borderColor: 'divider',
                bgcolor: colors.paperDeep,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 2,
              }}
            >
              <MonoLabel>Assignments / {assessments.length}</MonoLabel>
              <MonoLabel>{openCount} open</MonoLabel>
            </Box>

            {isLoading ? (
              <Box sx={{ px: 2, py: 4 }}>
                <MonoLabel>Reading the board…</MonoLabel>
              </Box>
            ) : assessments.length === 0 ? (
              <Box sx={{ p: 2.5 }}>
                <Typography sx={{ fontFamily: fonts.serif, fontSize: 26, lineHeight: 1.05 }}>
                  The desk is clear.
                </Typography>
                <Typography
                  sx={{ mt: 1, fontSize: 13.5, lineHeight: 1.7, color: 'text.secondary' }}
                >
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
                        px: 2,
                        py: 1.9,
                        borderBottom: '1px solid',
                        borderColor: 'divider',
                        bgcolor: isSelected ? 'text.primary' : 'transparent',
                        color: isSelected ? 'background.paper' : 'text.primary',
                        opacity: done ? 0.5 : 1,
                        transition: 'background-color 120ms ease',
                        '&:hover': {
                          bgcolor: done
                            ? 'transparent'
                            : isSelected
                              ? 'text.primary'
                              : colors.paperDeep,
                        },
                        '&:focus-visible': {
                          outline: '2px solid',
                          outlineColor: 'primary.main',
                          outlineOffset: -2,
                        },
                      }}
                    >
                      <Typography
                        sx={{
                          fontFamily: fonts.mono,
                          fontSize: 10,
                          letterSpacing: '0.05em',
                          color: isSelected ? 'rgba(251,247,237,0.55)' : 'text.secondary',
                        }}
                      >
                        {pad(index + 1)}
                      </Typography>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography
                          sx={{
                            fontSize: 14.5,
                            fontWeight: 600,
                            lineHeight: 1.35,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {assessment.title}
                        </Typography>
                        <Typography
                          sx={{
                            mt: 0.6,
                            fontFamily: fonts.mono,
                            fontSize: 8.5,
                            letterSpacing: '0.05em',
                            textTransform: 'uppercase',
                            color: isSelected ? 'rgba(251,247,237,0.5)' : 'text.secondary',
                          }}
                        >
                          {assessment.questionCount} questions · ~5 min
                        </Typography>
                      </Box>
                      <Stamp
                        label={done ? 'Lodged' : isSelected ? 'Open' : 'To do'}
                        color={done ? 'success.main' : isSelected ? colors.paper : colors.cobalt}
                      />
                    </Box>
                  )
                })}
              </Box>
            )}
            <Box sx={{ px: 2, py: 1.5, bgcolor: colors.paperDeep }}>
              <MonoLabel sx={{ fontSize: 8, lineHeight: 1.6 }}>
                A sheet closes after submission · You can answer each one once
              </MonoLabel>
            </Box>
          </Box>

          <Box
            sx={{ border: '1px solid', borderColor: 'text.primary', bgcolor: 'background.paper' }}
          >
            {!selected ? (
              receiptTitle ? (
                <Box sx={{ p: { xs: 3, md: 5 } }}>
                  <MonoLabel color="success.main">Submission receipt</MonoLabel>
                  <Stack direction="row" spacing={2} sx={{ alignItems: 'center', mt: 2 }}>
                    <Box
                      sx={{
                        width: 48,
                        height: 48,
                        display: 'grid',
                        placeItems: 'center',
                        border: '1px solid',
                        borderColor: 'success.main',
                        color: 'success.main',
                        flexShrink: 0,
                      }}
                    >
                      <CheckCircleIcon />
                    </Box>
                    <Typography
                      sx={{ fontFamily: fonts.serif, fontSize: { xs: 34, md: 42 }, lineHeight: 1 }}
                    >
                      Response lodged.
                    </Typography>
                  </Stack>
                  <Typography
                    sx={{ mt: 2.5, color: 'text.secondary', lineHeight: 1.75, maxWidth: '54ch' }}
                  >
                    Thank you. Your answers to <strong>{receiptTitle}</strong> were recorded
                    privately. Nobody sees your individual responses, and this sheet cannot be
                    submitted again.
                  </Typography>
                  <Box sx={{ mt: 3, pt: 2, borderTop: '1px dashed', borderColor: 'divider' }}>
                    <MonoLabel sx={{ fontSize: 8.5 }}>
                      Receipt / private · no individual answers exposed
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
                  code={isLoading ? 'READING THE BOARD' : 'NO SHEET SELECTED'}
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
                    bgcolor: colors.paperDeep,
                    borderBottom: '1px solid',
                    borderColor: 'divider',
                  }}
                >
                  <Stack
                    direction="row"
                    sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 2 }}
                  >
                    <MonoLabel color="secondary.main">
                      Interview sheet / {pad(selectedIndex + 1)}
                    </MonoLabel>
                    <MonoLabel sx={{ fontSize: 9 }}>Private · one submission</MonoLabel>
                  </Stack>
                  <Typography
                    sx={{
                      fontFamily: fonts.serif,
                      fontSize: { xs: 30, md: 38 },
                      lineHeight: 1.02,
                      mt: 1.5,
                      maxWidth: '24ch',
                    }}
                  >
                    {selected.title}
                  </Typography>
                  <Typography
                    sx={{
                      mt: 1.25,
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
                    spacing={1.25}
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
                      <MonoLabel>
                        {answeredCount} of {totalQuestions} answered
                      </MonoLabel>
                      <MonoLabel>
                        {Math.round((answeredCount / Math.max(1, totalQuestions)) * 100)}%
                      </MonoLabel>
                    </Stack>
                    <Box
                      sx={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(' + Math.max(1, totalQuestions) + ', 1fr)',
                        gap: 0.5,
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
                            onClick={() => setActiveQuestionIndex(index)}
                            sx={{
                              all: 'unset',
                              cursor: 'pointer',
                              height: 9,
                              bgcolor: answered
                                ? 'primary.main'
                                : current
                                  ? 'secondary.main'
                                  : 'transparent',
                              border: '1px solid',
                              borderColor: answered
                                ? 'primary.main'
                                : current
                                  ? 'secondary.main'
                                  : 'divider',
                              transition: 'background-color 120ms ease, border-color 120ms ease',
                              '&:hover': { borderColor: 'text.primary' },
                              '&:focus-visible': {
                                outline: '2px solid',
                                outlineColor: 'primary.main',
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
                  <MonoLabel>Context / not judgement</MonoLabel>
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
                      size="small"
                      slotProps={{ htmlInput: { min: 0, max: 60 } }}
                      value={yearsExperience}
                      onChange={(event) => setYearsExperience(event.target.value)}
                      required
                    />
                    <FormControl fullWidth size="small">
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
                      <MonoLabel color="secondary.main">
                        Question {pad(activeQuestionIndex + 1)} / {pad(totalQuestions)}
                      </MonoLabel>
                      <MonoLabel>
                        {currentQuestion.type === 'mcq' ? 'Choose one' : 'Scale 1—5'}
                      </MonoLabel>
                    </Stack>
                    <Typography
                      sx={{
                        fontFamily: fonts.serif,
                        fontSize: { xs: 28, md: 38 },
                        lineHeight: 1.1,
                        mt: 1.5,
                        maxWidth: '25ch',
                      }}
                    >
                      {currentQuestion.text}
                    </Typography>
                    <Box sx={{ mt: 3 }}>{renderOptions()}</Box>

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
                      <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
                        {selected.questions.map((question, index) => {
                          const answered = Boolean(answers[question.id])
                          const current = index === activeQuestionIndex
                          return (
                            <Box
                              key={question.id}
                              component="button"
                              type="button"
                              aria-label={'Question ' + (index + 1)}
                              onClick={() => setActiveQuestionIndex(index)}
                              sx={{
                                all: 'unset',
                                cursor: 'pointer',
                                width: 28,
                                height: 28,
                                display: 'grid',
                                placeItems: 'center',
                                fontFamily: fonts.mono,
                                fontSize: 10,
                                border: '1px solid',
                                borderColor: current
                                  ? 'text.primary'
                                  : answered
                                    ? 'primary.main'
                                    : 'divider',
                                bgcolor: current
                                  ? 'text.primary'
                                  : answered
                                    ? 'primary.main'
                                    : 'transparent',
                                color: current || answered ? 'background.paper' : 'text.secondary',
                                '&:hover': { borderColor: 'text.primary' },
                                '&:focus-visible': {
                                  outline: '2px solid',
                                  outlineColor: 'primary.main',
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
                        <MonoLabel sx={{ fontSize: 8.5 }}>End of sheet</MonoLabel>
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
                    bgcolor: allAnswered ? colors.greenSoft : colors.paperDeep,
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
                    sx={
                      allAnswered
                        ? {
                            bgcolor: 'success.main',
                            '&:hover': { bgcolor: colors.green },
                          }
                        : undefined
                    }
                  >
                    {isSubmitting ? 'Submitting…' : 'Submit private responses'}
                  </Button>
                </Box>
              </Box>
            )}
          </Box>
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
