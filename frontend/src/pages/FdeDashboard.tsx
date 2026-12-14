import AddIcon from '@mui/icons-material/Add'
import AssignmentIcon from '@mui/icons-material/Assignment'
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome'
import ChecklistIcon from '@mui/icons-material/Checklist'
import DeleteIcon from '@mui/icons-material/Delete'
import InsightsIcon from '@mui/icons-material/Insights'
import PeopleAltIcon from '@mui/icons-material/PeopleAlt'
import PublishIcon from '@mui/icons-material/Publish'
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Container,
  Divider,
  FormControl,
  IconButton,
  InputLabel,
  List,
  ListItemButton,
  ListItemText,
  MenuItem,
  Paper,
  Select,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material'
import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { AppHeader } from '../components/AppHeader'
import {
  createAssessment,
  fetchAssessments,
  fetchSummary,
  generateQuestionnaireDraft,
  pingAi,
} from '../lib/api'
import type { Assessment, AssessmentStatus, AssessmentSummary, QuestionDraft } from '../types'

const emptyQuestion: QuestionDraft = { type: 'statement', text: '', optionsText: '' }

type SegmentView = 'overall' | 'experience' | 'ai'

export function FdeDashboard() {
  const [assessments, setAssessments] = useState<Assessment[]>([])
  const [summary, setSummary] = useState<AssessmentSummary | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [status, setStatus] = useState<AssessmentStatus>('published')
  const [questions, setQuestions] = useState<QuestionDraft[]>([{ ...emptyQuestion }])
  const [aiReply, setAiReply] = useState('')
  const [aiError, setAiError] = useState('')
  const [isPingingAi, setIsPingingAi] = useState(false)
  const [processTitle, setProcessTitle] = useState('')
  const [processContext, setProcessContext] = useState('')
  const [isGeneratingAi, setIsGeneratingAi] = useState(false)
  const [generateError, setGenerateError] = useState('')
  const [generateSuccess, setGenerateSuccess] = useState('')
  const [segmentView, setSegmentView] = useState<SegmentView>('overall')

  const loadAssessments = useCallback(async () => {
    setIsLoading(true)
    setError('')
    try {
      setAssessments(await fetchAssessments())
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load assessments')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadAssessments()
  }, [loadAssessments])

  async function openSummary(id: string) {
    setError('')
    try {
      setSummary(await fetchSummary(id))
    } catch (summaryError) {
      setError(summaryError instanceof Error ? summaryError.message : 'Could not load summary')
    }
  }

  function updateQuestion(index: number, patch: Partial<QuestionDraft>) {
    setQuestions((current) =>
      current.map((question, questionIndex) =>
        questionIndex === index ? { ...question, ...patch } : question,
      ),
    )
  }

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    try {
      const created = await createAssessment({
        title: title.trim(),
        description: description.trim(),
        status,
        questions: questions.map((question) => ({
          type: question.type,
          text: question.text.trim(),
          ...(question.type === 'mcq'
            ? {
                options: question.optionsText
                  .split(',')
                  .map((option) => option.trim())
                  .filter(Boolean),
              }
            : {}),
        })),
      })
      setAssessments((current) => [created, ...current])
      setTitle('')
      setDescription('')
      setQuestions([{ ...emptyQuestion }])
      await openSummary(created.id)
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : 'Could not create assessment')
    }
  }

  async function handleAiPing() {
    setAiError('')
    setAiReply('')
    setIsPingingAi(true)
    try {
      const result = await pingAi()
      setAiReply(
        'AI layer replied "' + result.reply + '" via ' + result.model + ' (server-side, FDE only).',
      )
    } catch (pingError) {
      setAiError(pingError instanceof Error ? pingError.message : 'AI ping failed')
    } finally {
      setIsPingingAi(false)
    }
  }

  // The AI returns a draft only — it lands in the create form for the FDE to
  // review and edit. Nothing is created or published without that explicit step.
  async function handleGenerateAiDraft() {
    setGenerateError('')
    setGenerateSuccess('')
    if (processTitle.trim().length < 3 || processContext.trim().length < 20) {
      setGenerateError(
        'Add a process title and at least a short paragraph of context (20+ characters) first.',
      )
      return
    }
    setIsGeneratingAi(true)
    try {
      const result = await generateQuestionnaireDraft(processTitle.trim(), processContext.trim())
      setTitle(result.draft.title)
      setDescription(result.draft.description)
      setQuestions(
        result.draft.questions.map((question) => ({
          type: question.type,
          text: question.text,
          optionsText: question.options.join(', '),
        })),
      )
      setGenerateSuccess(
        'AI draft loaded into the form below (' +
          result.model +
          '). Review and edit every question before creating.',
      )
    } catch (generateFailure) {
      setGenerateError(
        generateFailure instanceof Error ? generateFailure.message : 'AI generation failed',
      )
    } finally {
      setIsGeneratingAi(false)
    }
  }

  const totalSubmissions = assessments.reduce(
    (sum, assessment) => sum + assessment.submissionCount,
    0,
  )
  const publishedCount = assessments.filter(
    (assessment) => assessment.status === 'published',
  ).length

  const stats = [
    {
      label: 'Questionnaires',
      value: assessments.length,
      icon: <AssignmentIcon />,
      tint: '#e3ede8',
      color: 'primary.main',
    },
    {
      label: 'Published',
      value: publishedCount,
      icon: <PublishIcon />,
      tint: '#e3ede8',
      color: 'primary.main',
    },
    {
      label: 'SME responses',
      value: totalSubmissions,
      icon: <PeopleAltIcon />,
      tint: '#f7e8da',
      color: 'secondary.main',
    },
    {
      label: 'In selected',
      value: summary ? summary.totalSubmissions : '—',
      icon: <InsightsIcon />,
      tint: '#f7e8da',
      color: 'secondary.main',
    },
  ]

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
              FDE · Requirement gathering
            </Typography>
            <Typography
              variant="h1"
              sx={{ fontSize: { xs: 34, md: 44 }, fontWeight: 540, lineHeight: 1.1, mt: 0.5 }}
            >
              Questionnaires
            </Typography>
            <Typography color="text.secondary" sx={{ mt: 1.5, maxWidth: 640, lineHeight: 1.65 }}>
              Collect each SME&rsquo;s view privately first — then compare agreement and
              disagreement by experience, instead of letting one senior voice anchor the call.
            </Typography>
          </Box>

          {error ? <Alert severity="error">{error}</Alert> : null}

          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' },
              gap: 2,
            }}
          >
            {stats.map((stat) => (
              <Paper
                key={stat.label}
                variant="outlined"
                sx={{ p: 2.5, bgcolor: 'background.paper' }}
              >
                <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
                  <Stack
                    sx={{
                      alignItems: 'center',
                      justifyContent: 'center',
                      width: 42,
                      height: 42,
                      borderRadius: 2,
                      bgcolor: stat.tint,
                      color: stat.color,
                    }}
                  >
                    {stat.icon}
                  </Stack>
                  <Box>
                    <Typography variant="h4" sx={{ fontWeight: 560, lineHeight: 1.05 }}>
                      {stat.value}
                    </Typography>
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{ fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase' }}
                    >
                      {stat.label}
                    </Typography>
                  </Box>
                </Stack>
              </Paper>
            ))}
          </Box>

          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', lg: '0.92fr 1.08fr' },
              gap: 3,
              alignItems: 'start',
            }}
          >
            <Paper variant="outlined" sx={{ p: 3, bgcolor: 'background.paper' }}>
              <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
                <Typography variant="h6">All questionnaires</Typography>
                <Chip size="small" label={assessments.length + ' total'} variant="outlined" />
              </Stack>

              {isLoading ? (
                <Typography color="text.secondary" sx={{ mt: 2 }}>
                  Loading…
                </Typography>
              ) : assessments.length === 0 ? (
                <Typography color="text.secondary" sx={{ mt: 2 }}>
                  No questionnaires yet. Create the first one below.
                </Typography>
              ) : (
                <List disablePadding sx={{ mt: 1.5 }}>
                  {assessments.map((assessment) => {
                    const selected = summary?.assessment.id === assessment.id
                    return (
                      <ListItemButton
                        key={assessment.id}
                        selected={selected}
                        onClick={() => void openSummary(assessment.id)}
                        sx={{
                          borderLeft: '4px solid',
                          borderColor: selected ? 'secondary.main' : 'transparent',
                          borderRadius: 1,
                          mb: 0.5,
                          '&.Mui-selected': { bgcolor: '#f7e8da' },
                        }}
                      >
                        <ListItemText
                          primary={assessment.title}
                          slotProps={{ primary: { sx: { fontWeight: 620 } } }}
                          secondary={
                            assessment.description +
                            ' · ' +
                            assessment.questionCount +
                            ' questions · ' +
                            assessment.submissionCount +
                            ' responses'
                          }
                        />
                        <Chip
                          size="small"
                          label={assessment.status}
                          color={assessment.status === 'published' ? 'success' : 'default'}
                          variant={assessment.status === 'published' ? 'filled' : 'outlined'}
                          sx={{ ml: 1.5, flexShrink: 0 }}
                        />
                      </ListItemButton>
                    )
                  })}
                </List>
              )}

              <Divider sx={{ my: 3 }} />
              <Stack spacing={1.5}>
                <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                  AI layer check
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Calls the backend&rsquo;s OpenRouter model server-side. Your key never reaches the
                  browser.
                </Typography>
                <Box>
                  <Button
                    variant="outlined"
                    startIcon={<AutoAwesomeIcon />}
                    onClick={() => void handleAiPing()}
                    disabled={isPingingAi}
                  >
                    {isPingingAi ? 'Asking AI…' : 'Ping AI model'}
                  </Button>
                </Box>
                {aiReply ? <Alert severity="success">{aiReply}</Alert> : null}
                {aiError ? <Alert severity="error">{aiError}</Alert> : null}
              </Stack>
            </Paper>

            <Paper variant="outlined" sx={{ p: 3, bgcolor: 'background.paper' }}>
              <Typography variant="h6">Response summary</Typography>
              {!summary ? (
                <Stack spacing={1.5} sx={{ mt: 3, py: 2, alignItems: 'flex-start' }}>
                  <InsightsIcon sx={{ fontSize: 40, color: 'divider' }} />
                  <Typography color="text.secondary">
                    Select a questionnaire on the left to see how SME answers distribute —
                    agreement, averages, and where views split.
                  </Typography>
                </Stack>
              ) : (
                <Box sx={{ mt: 2 }}>
                  <Stack
                    direction="row"
                    spacing={1.5}
                    sx={{ alignItems: 'center', flexWrap: 'wrap' }}
                  >
                    <Typography
                      variant="h6"
                      sx={{ fontFamily: '"Fraunces", Georgia, serif', fontWeight: 560 }}
                    >
                      {summary.assessment.title}
                    </Typography>
                    <Chip
                      size="small"
                      color="secondary"
                      label={summary.totalSubmissions + ' responses'}
                    />
                  </Stack>

                  <Stack spacing={1} sx={{ mt: 2 }}>
                    <ToggleButtonGroup
                      size="small"
                      exclusive
                      value={segmentView}
                      onChange={(_event, nextView: SegmentView | null) => {
                        if (nextView) setSegmentView(nextView)
                      }}
                      aria-label="Segmented view"
                    >
                      <ToggleButton value="overall">Overall</ToggleButton>
                      <ToggleButton value="experience">By experience</ToggleButton>
                      <ToggleButton value="ai">By AI familiarity</ToggleButton>
                    </ToggleButtonGroup>
                    <Typography variant="caption" color="text.secondary">
                      Overall bars stay on top; segmented bars below compare groups. No combined
                      score is shown.
                    </Typography>
                  </Stack>

                  {summary.questions.map((item, questionIndex) => {
                    const maxCount = Math.max(1, ...item.distribution.map((entry) => entry.count))
                    return (
                      <Box
                        key={item.question.id}
                        sx={{ pt: 2.5, mt: 2.5, borderTop: '1px solid', borderColor: 'divider' }}
                      >
                        <Typography sx={{ fontWeight: 620, lineHeight: 1.45 }}>
                          {questionIndex + 1}. {item.question.text}
                        </Typography>
                        <Typography
                          variant="body2"
                          color="text.secondary"
                          sx={{ mt: 0.5, mb: 1.5 }}
                        >
                          {item.question.type === 'mcq'
                            ? 'Multiple choice'
                            : 'Statement · 1 strongly disagree → 5 strongly agree'}
                          {item.average !== null ? ' · average ' + item.average : ''}
                          {item.agreePercent !== null
                            ? ' · ' + item.agreePercent + '% agree (4–5)'
                            : ''}
                        </Typography>
                        {item.total === 0 ? (
                          <Typography variant="body2" color="text.secondary">
                            No responses yet.
                          </Typography>
                        ) : (
                          <Stack spacing={1}>
                            {item.distribution.map((entry) => (
                              <Stack
                                key={entry.label}
                                direction="row"
                                spacing={1.5}
                                sx={{ alignItems: 'center' }}
                              >
                                <Typography
                                  variant="body2"
                                  color="text.secondary"
                                  noWrap
                                  title={entry.label}
                                  sx={{ width: { xs: 110, md: 170 }, flexShrink: 0 }}
                                >
                                  {entry.label}
                                </Typography>
                                <Box
                                  sx={{
                                    flexGrow: 1,
                                    height: 8,
                                    borderRadius: 99,
                                    bgcolor: '#ece5d3',
                                    overflow: 'hidden',
                                  }}
                                >
                                  <Box
                                    sx={{
                                      height: '100%',
                                      width: Math.round((entry.count / maxCount) * 100) + '%',
                                      minWidth: 3,
                                      borderRadius: 99,
                                      bgcolor:
                                        item.question.type === 'mcq'
                                          ? 'primary.main'
                                          : 'secondary.main',
                                    }}
                                  />
                                </Box>
                                <Typography
                                  variant="body2"
                                  sx={{ width: 26, textAlign: 'right', fontWeight: 650 }}
                                >
                                  {entry.count}
                                </Typography>
                              </Stack>
                            ))}
                          </Stack>
                        )}
                        {segmentView !== 'overall' ? (
                          <Stack spacing={2.5} sx={{ mt: 3 }}>
                            <Typography
                              variant="overline"
                              color="text.secondary"
                              sx={{ fontWeight: 700, letterSpacing: '0.1em' }}
                            >
                              {segmentView === 'experience'
                                ? 'Segmented by years of experience'
                                : 'Segmented by AI-tool experience'}
                            </Typography>
                            {(segmentView === 'experience'
                              ? item.segments.byExperience
                              : item.segments.byAiExperience
                            ).map((segment) => {
                              const segMax = Math.max(
                                1,
                                ...segment.distribution.map((entry) => entry.count),
                              )
                              return (
                                <Box key={segment.label}>
                                  <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                                    {segment.label}
                                    <Typography
                                      component="span"
                                      variant="caption"
                                      color="text.secondary"
                                    >
                                      {' · ' + segment.total + ' responses'}
                                      {segment.average !== null ? ' · avg ' + segment.average : ''}
                                      {segment.agreePercent !== null
                                        ? ' · ' + segment.agreePercent + '% agree'
                                        : ''}
                                    </Typography>
                                  </Typography>
                                  {segment.total === 0 ? (
                                    <Typography
                                      variant="body2"
                                      color="text.secondary"
                                      sx={{ mt: 0.5 }}
                                    >
                                      No responses in this group yet.
                                    </Typography>
                                  ) : (
                                    <Stack spacing={0.75} sx={{ mt: 1 }}>
                                      {segment.distribution.map((entry) => (
                                        <Stack
                                          key={entry.label}
                                          direction="row"
                                          spacing={1.5}
                                          sx={{ alignItems: 'center' }}
                                        >
                                          <Typography
                                            variant="body2"
                                            color="text.secondary"
                                            noWrap
                                            title={entry.label}
                                            sx={{ width: { xs: 110, md: 170 }, flexShrink: 0 }}
                                          >
                                            {entry.label}
                                          </Typography>
                                          <Box
                                            sx={{
                                              flexGrow: 1,
                                              height: 6,
                                              borderRadius: 99,
                                              bgcolor: '#ece5d3',
                                              overflow: 'hidden',
                                            }}
                                          >
                                            <Box
                                              sx={{
                                                height: '100%',
                                                width:
                                                  Math.round((entry.count / segMax) * 100) + '%',
                                                minWidth: 3,
                                                borderRadius: 99,
                                                bgcolor:
                                                  item.question.type === 'mcq'
                                                    ? 'primary.main'
                                                    : 'secondary.main',
                                              }}
                                            />
                                          </Box>
                                          <Typography
                                            variant="body2"
                                            sx={{ width: 26, textAlign: 'right', fontWeight: 650 }}
                                          >
                                            {entry.count}
                                          </Typography>
                                        </Stack>
                                      ))}
                                    </Stack>
                                  )}
                                </Box>
                              )
                            })}
                          </Stack>
                        ) : null}
                      </Box>
                    )
                  })}
                </Box>
              )}
            </Paper>
          </Box>

          <Paper variant="outlined" sx={{ p: { xs: 3, md: 4 }, bgcolor: 'background.paper' }}>
            <Stack spacing={0.75}>
              <Typography variant="h6">Create a questionnaire</Typography>
              <Typography color="text.secondary" sx={{ maxWidth: 680, lineHeight: 1.65 }}>
                Keep it to about five minutes: a few MCQs about the real process, plus statements
                SMEs rate 1–5. Publish when ready, or save as a draft.
              </Typography>
            </Stack>

            <Paper
              variant="outlined"
              sx={{ p: 2.5, mt: 3, bgcolor: '#fdf6ec', borderColor: '#ecd9bd' }}
            >
              <Stack spacing={2}>
                <Box>
                  <Typography
                    variant="overline"
                    color="secondary.main"
                    sx={{ fontWeight: 700, letterSpacing: '0.12em' }}
                  >
                    AI generation
                  </Typography>
                  <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                    Generate a draft questionnaire
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.6 }}>
                    Describe the process and the AI drafts 6 questions (3 MCQ + 3 statements) into
                    the form below. Review and edit everything before creating — nothing is
                    published automatically.
                  </Typography>
                </Box>
                <TextField
                  label="Process title"
                  value={processTitle}
                  onChange={(event) => setProcessTitle(event.target.value)}
                  placeholder="e.g. Laptop onboarding for new joiners"
                />
                <TextField
                  label="Process context"
                  value={processContext}
                  onChange={(event) => setProcessContext(event.target.value)}
                  placeholder="Who does the work, the steps, systems used, where it hurts, exceptions…"
                  multiline
                  minRows={3}
                />
                {generateError ? <Alert severity="error">{generateError}</Alert> : null}
                {generateSuccess ? <Alert severity="success">{generateSuccess}</Alert> : null}
                <Box>
                  <Button
                    variant="contained"
                    color="secondary"
                    startIcon={
                      isGeneratingAi ? (
                        <CircularProgress size={18} color="inherit" />
                      ) : (
                        <AutoAwesomeIcon />
                      )
                    }
                    onClick={() => void handleGenerateAiDraft()}
                    disabled={isGeneratingAi}
                  >
                    {isGeneratingAi ? 'Generating…' : 'Generate draft with AI'}
                  </Button>
                </Box>
              </Stack>
            </Paper>

            <Box component="form" onSubmit={handleCreate} sx={{ display: 'grid', gap: 2.5, mt: 3 }}>
              <TextField
                label="Title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="e.g. Field-service visit process discovery"
                required
              />
              <TextField
                label="Description shown to SMEs"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                multiline
                minRows={3}
                required
              />
              <FormControl fullWidth>
                <InputLabel id="assessment-status-label">Status</InputLabel>
                <Select
                  labelId="assessment-status-label"
                  label="Status"
                  value={status}
                  onChange={(event) => setStatus(event.target.value as AssessmentStatus)}
                >
                  <MenuItem value="published">Published — SMEs can answer now</MenuItem>
                  <MenuItem value="draft">Draft — only you can see it</MenuItem>
                </Select>
              </FormControl>

              {questions.map((question, index) => (
                <Paper key={index} variant="outlined" sx={{ p: 2.5, bgcolor: '#fbf8f1' }}>
                  <Stack spacing={2}>
                    <Stack
                      direction="row"
                      sx={{ alignItems: 'center', justifyContent: 'space-between' }}
                    >
                      <Typography
                        variant="overline"
                        color="text.secondary"
                        sx={{ fontWeight: 700, letterSpacing: '0.1em' }}
                      >
                        Question {index + 1}
                      </Typography>
                      {questions.length > 1 ? (
                        <IconButton
                          size="small"
                          aria-label="Remove question"
                          onClick={() =>
                            setQuestions((current) => current.filter((_, i) => i !== index))
                          }
                        >
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      ) : null}
                    </Stack>
                    <FormControl fullWidth>
                      <InputLabel id={'question-type-label-' + index}>Type</InputLabel>
                      <Select
                        labelId={'question-type-label-' + index}
                        label="Type"
                        value={question.type}
                        onChange={(event) =>
                          updateQuestion(index, {
                            type: event.target.value as QuestionDraft['type'],
                          })
                        }
                      >
                        <MenuItem value="mcq">MCQ — choose one</MenuItem>
                        <MenuItem value="statement">Statement — rate 1 to 5</MenuItem>
                      </Select>
                    </FormControl>
                    <TextField
                      label="Question text"
                      value={question.text}
                      onChange={(event) => updateQuestion(index, { text: event.target.value })}
                      placeholder="Ask about one thing at a time"
                      required
                    />
                    {question.type === 'mcq' ? (
                      <TextField
                        label="Options (comma-separated)"
                        value={question.optionsText}
                        onChange={(event) =>
                          updateQuestion(index, { optionsText: event.target.value })
                        }
                        placeholder="Option A, Option B, Option C"
                        required
                      />
                    ) : null}
                  </Stack>
                </Paper>
              ))}

              <Stack direction="row" spacing={1.5} sx={{ flexWrap: 'wrap' }}>
                <Button
                  variant="outlined"
                  startIcon={<AddIcon />}
                  onClick={() => setQuestions((current) => [...current, { ...emptyQuestion }])}
                >
                  Add question
                </Button>
                <Button type="submit" variant="contained" startIcon={<ChecklistIcon />}>
                  Create questionnaire
                </Button>
              </Stack>
            </Box>
          </Paper>
        </Stack>
      </Container>
    </Box>
  )
}
