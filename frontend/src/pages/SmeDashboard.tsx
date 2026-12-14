import CheckCircleIcon from '@mui/icons-material/CheckCircle'
import HowToVoteIcon from '@mui/icons-material/HowToVote'
import ScheduleIcon from '@mui/icons-material/Schedule'
import SendIcon from '@mui/icons-material/Send'
import MicIcon from '@mui/icons-material/Mic'
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  Container,
  FormControl,
  FormControlLabel,
  InputLabel,
  LinearProgress,
  List,
  ListItemButton,
  ListItemText,
  MenuItem,
  Paper,
  Radio,
  RadioGroup,
  Select,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { AppHeader } from '../components/AppHeader'
import { VoiceInterviewDialog } from '../components/VoiceInterviewDialog'
import { useAuth } from '../context/AuthContext'
import { fetchAssessments, submitAssessment } from '../lib/api'
import type { AiToolExperience, Assessment } from '../types'

const likertLabels = ['Strongly disagree', 'Disagree', 'Neutral', 'Agree', 'Strongly agree']

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
}

export function SmeDashboard() {
  const { user } = useAuth()
  const [assessments, setAssessments] = useState<Assessment[]>([])
  const [selectedId, setSelectedId] = useState('')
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
  const [successMessage, setSuccessMessage] = useState('')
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

  const selected = assessments.find((assessment) => assessment.id === selectedId)
  const answeredCount = selected
    ? selected.questions.filter((question) => answers[question.id]).length
    : 0
  const progressPercent =
    selected && selected.questions.length > 0
      ? (answeredCount / selected.questions.length) * 100
      : 0

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selected) return
    setError('')
    setSuccessMessage('')
    const missing = selected.questions.find((question) => !answers[question.id])
    if (missing) {
      setError('Please answer every question: ' + missing.text)
      return
    }
    const numericYears = Number(yearsExperience)
    if (!Number.isInteger(numericYears) || numericYears < 0 || numericYears > 60) {
      setError(
        'Please enter your years of experience (0–60). It only sets how your responses are weighted.',
      )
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
      setSuccessMessage(
        'Thank you — your private responses were recorded. You cannot submit this questionnaire again.',
      )
      setAnswers({})
      await loadAssessments()
      setSelectedId('')
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Could not submit your answers')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Box>
      <AppHeader />
      <Container maxWidth="lg" sx={{ py: { xs: 4, md: 6 } }}>
        <Stack spacing={4}>
          <Box>
            <Typography
              variant="overline"
              color="secondary.main"
              sx={{ fontWeight: 700, letterSpacing: '0.14em' }}
            >
              SME · Response portal
            </Typography>
            <Typography
              variant="h1"
              sx={{ fontSize: { xs: 34, md: 44 }, fontWeight: 540, lineHeight: 1.1, mt: 0.5 }}
            >
              Your questionnaires
            </Typography>
            <Typography color="text.secondary" sx={{ mt: 1.5, maxWidth: 680, lineHeight: 1.65 }}>
              Answer privately, from your own real cases. There is no group answer to match and
              nobody sees your individual responses — differences between experts are exactly what
              the FDE needs to learn from.
            </Typography>
          </Box>

          {error ? <Alert severity="error">{error}</Alert> : null}
          {successMessage ? <Alert severity="success">{successMessage}</Alert> : null}

          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', lg: '0.92fr 1.08fr' },
              gap: 3,
              alignItems: 'start',
            }}
          >
            <Paper variant="outlined" sx={{ p: 3, bgcolor: 'background.paper' }}>
              <Typography variant="h6">Available to you</Typography>

              {user ? (
                <Stack
                  direction="row"
                  spacing={1.75}
                  sx={{ mt: 2.5, p: 2, borderRadius: 2, bgcolor: '#f7e8da', alignItems: 'center' }}
                >
                  <Avatar sx={{ bgcolor: 'secondary.main', fontWeight: 700 }}>
                    {getInitials(user.name)}
                  </Avatar>
                  <Box>
                    <Typography sx={{ fontWeight: 700, lineHeight: 1.3 }}>{user.name}</Typography>
                    <Typography variant="body2" color="text.secondary">
                      {user.title}
                      {user.yearsExperience !== null
                        ? ' · ' + user.yearsExperience + ' years of experience'
                        : ''}
                      {user.aiToolExperience ? ' · AI tools: ' + user.aiToolExperience : ''}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      You confirm these once per questionnaire — they only set weighting.
                    </Typography>
                  </Box>
                </Stack>
              ) : null}

              {isLoading ? (
                <Typography color="text.secondary" sx={{ mt: 2 }}>
                  Loading…
                </Typography>
              ) : assessments.length === 0 ? (
                <Typography color="text.secondary" sx={{ mt: 2 }}>
                  No published questionnaires yet. Check back soon.
                </Typography>
              ) : (
                <List disablePadding sx={{ mt: 1.5 }}>
                  {assessments.map((assessment) => {
                    const isSelected = selectedId === assessment.id
                    return (
                      <ListItemButton
                        key={assessment.id}
                        selected={isSelected}
                        disabled={assessment.submittedByMe}
                        onClick={() => {
                          setSelectedId(assessment.id)
                          setError('')
                          setSuccessMessage('')
                        }}
                        sx={{
                          borderLeft: '4px solid',
                          borderColor: isSelected ? 'secondary.main' : 'transparent',
                          borderRadius: 1,
                          mb: 0.5,
                          '&.Mui-selected': { bgcolor: '#f7e8da' },
                        }}
                      >
                        <ListItemText
                          primary={assessment.title}
                          slotProps={{ primary: { sx: { fontWeight: 620 } } }}
                          secondary={assessment.description}
                        />
                        {assessment.submittedByMe ? (
                          <Chip
                            size="small"
                            color="success"
                            icon={<CheckCircleIcon />}
                            label="Submitted"
                            sx={{ ml: 1.5, flexShrink: 0 }}
                          />
                        ) : (
                          <Stack
                            spacing={0.5}
                            sx={{ ml: 1.5, flexShrink: 0, alignItems: 'flex-end' }}
                          >
                            <ScheduleIcon fontSize="small" color="secondary" />
                            <Typography variant="caption" color="text.secondary" noWrap>
                              ~5 min · {assessment.questionCount} questions
                            </Typography>
                          </Stack>
                        )}
                      </ListItemButton>
                    )
                  })}
                </List>
              )}
            </Paper>

            <Paper variant="outlined" sx={{ p: { xs: 3, md: 4 }, bgcolor: 'background.paper' }}>
              {!selected ? (
                <Stack spacing={1.5} sx={{ py: 2, alignItems: 'flex-start' }}>
                  <HowToVoteIcon sx={{ fontSize: 44, color: 'divider' }} />
                  <Typography variant="h6">Nothing selected</Typography>
                  <Typography color="text.secondary" sx={{ lineHeight: 1.65 }}>
                    Pick an unanswered questionnaire on the left. Statements are rated 1 (strongly
                    disagree) to 5 (strongly agree) based on your own day-to-day experience.
                  </Typography>
                </Stack>
              ) : (
                <Box component="form" onSubmit={handleSubmit} sx={{ display: 'grid', gap: 3 }}>
                  <Stack
                    direction="row"
                    spacing={2}
                    sx={{
                      alignItems: 'flex-start',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                    }}
                  >
                    <Box sx={{ flexGrow: 1, minWidth: 260 }}>
                      <Typography variant="h5" sx={{ fontWeight: 560, lineHeight: 1.2 }}>
                        {selected.title}
                      </Typography>
                      <Typography color="text.secondary" sx={{ mt: 1, lineHeight: 1.65 }}>
                        {selected.description}
                      </Typography>
                    </Box>
                    <Button
                      variant="outlined"
                      color="secondary"
                      startIcon={<MicIcon />}
                      onClick={() => {
                        const numericYears = Number(yearsExperience)
                        if (
                          !Number.isInteger(numericYears) ||
                          numericYears < 0 ||
                          numericYears > 60
                        ) {
                          setError(
                            'Confirm your years of experience above first — voice mode uses it for weighting, just like the typed form.',
                          )
                          return
                        }
                        setError('')
                        setIsVoiceOpen(true)
                      }}
                    >
                      Voice mode
                    </Button>
                  </Stack>

                  <Stack spacing={1}>
                    <Stack
                      direction="row"
                      sx={{ justifyContent: 'space-between', alignItems: 'baseline' }}
                    >
                      <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 600 }}>
                        {answeredCount} of {selected.questions.length} answered
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        About five minutes, honestly
                      </Typography>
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
                  </Stack>

                  <Box
                    sx={{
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
                      <InputLabel id="ai-experience-label">
                        Your experience with AI tools
                      </InputLabel>
                      <Select
                        labelId="ai-experience-label"
                        label="Your experience with AI tools"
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

                  {selected.questions.map((question, index) => (
                    <Paper key={question.id} variant="outlined" sx={{ p: 2.5, bgcolor: '#fbf8f1' }}>
                      <FormControl component="fieldset" fullWidth>
                        <Typography
                          component="legend"
                          sx={{ fontWeight: 620, lineHeight: 1.45, mb: 1.5 }}
                        >
                          {index + 1}. {question.text}
                        </Typography>
                        <RadioGroup
                          value={answers[question.id] ?? ''}
                          onChange={(event) =>
                            setAnswers((current) => ({
                              ...current,
                              [question.id]: event.target.value,
                            }))
                          }
                        >
                          {question.type === 'mcq'
                            ? question.options.map((option) => (
                                <FormControlLabel
                                  key={option}
                                  value={option}
                                  control={<Radio />}
                                  label={option}
                                  sx={{
                                    border: '1px solid',
                                    borderColor: 'divider',
                                    borderRadius: 2,
                                    px: 1.5,
                                    py: 0.75,
                                    mb: 1,
                                    ml: 0,
                                    mr: 0,
                                    bgcolor:
                                      answers[question.id] === option
                                        ? '#f7e8da'
                                        : 'background.paper',
                                  }}
                                />
                              ))
                            : likertLabels.map((label, labelIndex) => {
                                const value = String(labelIndex + 1)
                                return (
                                  <FormControlLabel
                                    key={value}
                                    value={value}
                                    control={<Radio />}
                                    label={labelIndex + 1 + ' · ' + label}
                                    sx={{
                                      border: '1px solid',
                                      borderColor: 'divider',
                                      borderRadius: 2,
                                      px: 1.5,
                                      py: 0.75,
                                      mb: 1,
                                      ml: 0,
                                      mr: 0,
                                      bgcolor:
                                        answers[question.id] === value
                                          ? '#f7e8da'
                                          : 'background.paper',
                                    }}
                                  />
                                )
                              })}
                        </RadioGroup>
                      </FormControl>
                    </Paper>
                  ))}

                  <Button
                    type="submit"
                    variant="contained"
                    size="large"
                    startIcon={<SendIcon />}
                    disabled={isSubmitting}
                    sx={{ py: 1.4 }}
                  >
                    {isSubmitting ? 'Submitting…' : 'Submit my private responses'}
                  </Button>
                </Box>
              )}
            </Paper>
          </Box>
        </Stack>
      </Container>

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
          setSuccessMessage('Thank you — your voice interview responses were recorded privately.')
          void loadAssessments().then(() => setSelectedId(''))
        }}
      />
    </Box>
  )
}
