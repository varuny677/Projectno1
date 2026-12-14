import AddIcon from '@mui/icons-material/Add'
import AssignmentIcon from '@mui/icons-material/Assignment'
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome'
import ChecklistIcon from '@mui/icons-material/Checklist'
import DeleteIcon from '@mui/icons-material/Delete'
import InsightsIcon from '@mui/icons-material/Insights'
import PeopleAltIcon from '@mui/icons-material/PeopleAlt'
import PublishIcon from '@mui/icons-material/Publish'
import GroupsIcon from '@mui/icons-material/Groups'
import OpenInNewIcon from '@mui/icons-material/OpenInNew'
import RefreshIcon from '@mui/icons-material/Refresh'
import AccountTreeIcon from '@mui/icons-material/AccountTree'
import ArticleIcon from '@mui/icons-material/Article'
import CategoryIcon from '@mui/icons-material/Category'
import CheckCircleIcon from '@mui/icons-material/CheckCircle'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import DescriptionIcon from '@mui/icons-material/Description'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf'
import SlideshowIcon from '@mui/icons-material/Slideshow'
import TableChartIcon from '@mui/icons-material/TableChart'
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  CircularProgress,
  Collapse,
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
  fetchAdoHierarchy,
  fetchMeetingInsights,
  fetchStoryDesign,
  fetchTeamsMeetings,
  fetchSummary,
  generateQuestionnaireDraft,
  generateQuestionnaireFromMeeting,
  generateQuestionnaireFromStory,
  pingAi,
} from '../lib/api'
import type {
  AdoTreeNode,
  Assessment,
  AssessmentStatus,
  AssessmentSummary,
  QuestionDraft,
  MeetingInsights,
  StoryDesign,
  TeamsMeeting,
} from '../types'

const emptyQuestion: QuestionDraft = { type: 'statement', text: '', optionsText: '' }

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
}

// Icon per attachment type so the design packet reads at a glance.
function fileIcon(fileName: string) {
  const lower = fileName.toLowerCase()
  if (lower.endsWith('.pdf')) return <PictureAsPdfIcon color="error" />
  if (lower.endsWith('.xlsx') || lower.endsWith('.xlsm') || lower.endsWith('.csv'))
    return <TableChartIcon color="success" />
  if (lower.endsWith('.pptx') || lower.endsWith('.ppt')) return <SlideshowIcon color="warning" />
  if (lower.endsWith('.md') || lower.endsWith('.txt')) return <ArticleIcon color="secondary" />
  return <DescriptionIcon color="action" />
}

type SegmentView = 'overall' | 'experience' | 'ai'

function formatMeetingDateTime(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}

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
  const [teamsSource, setTeamsSource] = useState<'demo' | 'graph'>('demo')
  const [meetings, setMeetings] = useState<TeamsMeeting[]>([])
  const [selectedMeetingId, setSelectedMeetingId] = useState('')
  const [meetingInsights, setMeetingInsights] = useState<MeetingInsights | null>(null)
  const [isLoadingMeetings, setIsLoadingMeetings] = useState(true)
  const [isLoadingInsights, setIsLoadingInsights] = useState(false)
  const [teamsError, setTeamsError] = useState('')
  const [teamsSuccess, setTeamsSuccess] = useState('')
  const [isGeneratingFromMeeting, setIsGeneratingFromMeeting] = useState(false)
  const [attachedMeeting, setAttachedMeeting] = useState<{
    id: string
    title: string
    source: 'demo' | 'graph'
  } | null>(null)
  const [adoSource, setAdoSource] = useState<'demo' | 'ado'>('demo')
  const [epics, setEpics] = useState<AdoTreeNode[]>([])
  const [expandedIds, setExpandedIds] = useState<string[]>([])
  const [selectedStoryId, setSelectedStoryId] = useState('')
  const [storyDesign, setStoryDesign] = useState<StoryDesign | null>(null)
  const [isLoadingAdo, setIsLoadingAdo] = useState(true)
  const [isLoadingDesign, setIsLoadingDesign] = useState(false)
  const [adoError, setAdoError] = useState('')
  const [adoSuccess, setAdoSuccess] = useState('')
  const [isGeneratingFromStory, setIsGeneratingFromStory] = useState(false)
  const [attachedStory, setAttachedStory] = useState<{
    id: string
    title: string
    source: 'demo' | 'ado'
  } | null>(null)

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

  const loadAdoHierarchy = useCallback(async () => {
    setIsLoadingAdo(true)
    setAdoError('')
    try {
      const hierarchy = await fetchAdoHierarchy()
      setAdoSource(hierarchy.source)
      setEpics(hierarchy.epics)
      setExpandedIds(hierarchy.epics.map((epic) => epic.id))
    } catch (hierarchyError) {
      setAdoError(
        hierarchyError instanceof Error ? hierarchyError.message : 'Could not load ADO hierarchy',
      )
    } finally {
      setIsLoadingAdo(false)
    }
  }, [])

  useEffect(() => {
    void loadAdoHierarchy()
  }, [loadAdoHierarchy])

  const loadTeamsMeetings = useCallback(async () => {
    setIsLoadingMeetings(true)
    setTeamsError('')
    try {
      const result = await fetchTeamsMeetings()
      setTeamsSource(result.source)
      setMeetings(result.meetings)
    } catch (meetingsError) {
      setTeamsError(
        meetingsError instanceof Error ? meetingsError.message : 'Could not load Teams meetings',
      )
    } finally {
      setIsLoadingMeetings(false)
    }
  }, [])

  useEffect(() => {
    void loadTeamsMeetings()
  }, [loadTeamsMeetings])

  async function selectMeeting(id: string) {
    setSelectedMeetingId(id)
    setMeetingInsights(null)
    setTeamsError('')
    setTeamsSuccess('')
    setIsLoadingInsights(true)
    try {
      setMeetingInsights(await fetchMeetingInsights(id))
    } catch (insightsError) {
      setTeamsError(
        insightsError instanceof Error
          ? insightsError.message
          : 'Could not fetch the facilitator summary',
      )
    } finally {
      setIsLoadingInsights(false)
    }
  }

  async function selectStory(id: string) {
    setSelectedStoryId(id)
    setAdoError('')
    setAdoSuccess('')
    setIsLoadingDesign(true)
    try {
      setStoryDesign(await fetchStoryDesign(id))
    } catch (designError) {
      setStoryDesign(null)
      setAdoError(
        designError instanceof Error ? designError.message : 'Could not fetch story design',
      )
    } finally {
      setIsLoadingDesign(false)
    }
  }

  // Generation uses the fetched story packet (fields + comments + extracted
  // attachment text) as context. The draft still lands in the create form
  // for review, and the story stays attached to the created questionnaire.
  async function handleGenerateFromStory() {
    if (!selectedStoryId) return
    setAdoError('')
    setAdoSuccess('')
    setGenerateError('')
    setGenerateSuccess('')
    setIsGeneratingFromStory(true)
    try {
      const result = await generateQuestionnaireFromStory(selectedStoryId)
      setTitle(result.draft.title)
      setDescription(result.draft.description)
      setQuestions(
        result.draft.questions.map((question) => ({
          type: question.type,
          text: question.text,
          optionsText: question.options.join(', '),
        })),
      )
      setAttachedStory(result.story)
      setGenerateSuccess(
        'AI draft from story #' +
          result.story.id +
          ' loaded below (' +
          result.model +
          '). Review before creating.',
      )
      setAdoSuccess(
        'Questionnaire draft generated from story "' +
          result.story.title +
          '" using ' +
          result.attachmentsUsed.length +
          ' attachment(s). Scroll to the create form, review, and publish.',
      )
    } catch (storyGenerateError) {
      setAdoError(
        storyGenerateError instanceof Error
          ? storyGenerateError.message
          : 'Could not generate from story',
      )
    } finally {
      setIsGeneratingFromStory(false)
    }
  }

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
        ...(attachedStory
          ? {
              adoStoryId: attachedStory.id,
              adoStoryTitle: attachedStory.title,
              adoSource: attachedStory.source,
            }
          : {}),
        ...(attachedMeeting
          ? {
              teamsMeetingId: attachedMeeting.id,
              teamsMeetingTitle: attachedMeeting.title,
              teamsSource: attachedMeeting.source,
            }
          : {}),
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

  function toggleExpanded(id: string) {
    setExpandedIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    )
  }

  function workItemIcon(type: AdoTreeNode['workItemType']) {
    if (type === 'Epic') return <AccountTreeIcon fontSize="small" color="primary" />
    if (type === 'Feature') return <CategoryIcon fontSize="small" color="secondary" />
    return <DescriptionIcon fontSize="small" color="action" />
  }

  function renderTreeNode(node: AdoTreeNode, depth: number) {
    const expanded = expandedIds.includes(node.id)
    const isStory = node.workItemType === 'User Story'
    const isSelected = isStory && selectedStoryId === node.id
    return (
      <Box key={node.id}>
        <ListItemButton
          selected={isSelected}
          onClick={() => (isStory ? void selectStory(node.id) : toggleExpanded(node.id))}
          sx={{
            pl: 1 + depth * 2.5,
            borderLeft: '4px solid',
            borderColor: isSelected ? 'secondary.main' : 'transparent',
            borderRadius: 1,
            '&.Mui-selected': { bgcolor: '#f7e8da' },
          }}
        >
          {node.children.length > 0 ? (
            <IconButton
              size="small"
              edge="start"
              aria-label={expanded ? 'Collapse' : 'Expand'}
              onClick={(event) => {
                event.stopPropagation()
                toggleExpanded(node.id)
              }}
            >
              {expanded ? (
                <ExpandMoreIcon fontSize="small" />
              ) : (
                <ChevronRightIcon fontSize="small" />
              )}
            </IconButton>
          ) : (
            <Box sx={{ width: 28, flexShrink: 0 }} />
          )}
          {workItemIcon(node.workItemType)}
          <ListItemText
            primary={node.title}
            slotProps={{ primary: { sx: { fontWeight: depth === 0 ? 700 : 600, fontSize: 14 } } }}
            secondary={node.workItemType + ' · #' + node.id + ' · ' + node.state}
            sx={{ ml: 1.25 }}
          />
          {isStory && attachedStory?.id === node.id ? (
            <Chip
              size="small"
              color="success"
              icon={<CheckCircleIcon />}
              label="Attached"
              sx={{ ml: 1 }}
            />
          ) : null}
        </ListItemButton>
        <Collapse in={expanded} timeout="auto" unmountOnExit>
          <Box>{node.children.map((child) => renderTreeNode(child, depth + 1))}</Box>
        </Collapse>
      </Box>
    )
  }

  const selectedMeeting = meetings.find((meeting) => meeting.id === selectedMeetingId) ?? null

  // The facilitator summary becomes questionnaire context exactly like an
  // ADO story packet; the draft still lands in the create form for review.
  async function handleGenerateFromMeeting() {
    if (!selectedMeeting) return
    setTeamsError('')
    setTeamsSuccess('')
    setGenerateError('')
    setGenerateSuccess('')
    setIsGeneratingFromMeeting(true)
    try {
      const result = await generateQuestionnaireFromMeeting(selectedMeeting.id)
      setTitle(result.draft.title)
      setDescription(result.draft.description)
      setQuestions(
        result.draft.questions.map((question) => ({
          type: question.type,
          text: question.text,
          optionsText: question.options.join(', '),
        })),
      )
      setAttachedMeeting(result.meeting)
      setGenerateSuccess(
        'AI draft from Teams meeting "' +
          result.meeting.title +
          '" loaded below (' +
          result.model +
          '). Review before creating.',
      )
      setTeamsSuccess(
        'Questionnaire draft generated from the facilitator summary of "' +
          result.meeting.title +
          '" (' +
          result.notesUsed +
          ' notes). Scroll to the create form, review, and publish.',
      )
    } catch (meetingGenerateError) {
      setTeamsError(
        meetingGenerateError instanceof Error
          ? meetingGenerateError.message
          : 'Could not generate from meeting summary',
      )
    } finally {
      setIsGeneratingFromMeeting(false)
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
            <Stack
              direction="row"
              spacing={2}
              sx={{ alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap' }}
            >
              <Box>
                <Typography
                  variant="overline"
                  color="secondary.main"
                  sx={{ fontWeight: 700, letterSpacing: '0.14em' }}
                >
                  Azure DevOps · Boards
                </Typography>
                <Typography variant="h6">Epic → Feature → User story</Typography>
                <Typography
                  color="text.secondary"
                  sx={{ mt: 0.75, maxWidth: 680, lineHeight: 1.65 }}
                >
                  Attach a user story and its design is fetched for you — description, acceptance
                  criteria, discussion comments, and the text extracted from its attachments.
                  Generate the questionnaire from that packet, then review it in the form below.
                </Typography>
              </Box>
              <Chip
                label={adoSource === 'demo' ? 'Demo data' : 'Connected to ADO'}
                color={adoSource === 'demo' ? 'warning' : 'success'}
                variant="outlined"
                sx={{ mt: 0.5 }}
              />
            </Stack>

            {adoError ? (
              <Alert severity="error" sx={{ mt: 2 }}>
                {adoError}
              </Alert>
            ) : null}
            {adoSuccess ? (
              <Alert severity="success" sx={{ mt: 2 }}>
                {adoSuccess}
              </Alert>
            ) : null}

            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', lg: '0.92fr 1.08fr' },
                gap: 3,
                alignItems: 'start',
                mt: 3,
              }}
            >
              <Paper variant="outlined" sx={{ p: 2, bgcolor: '#fbf8f1' }}>
                <Typography
                  variant="subtitle2"
                  color="text.secondary"
                  sx={{ fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase' }}
                >
                  Work item hierarchy
                </Typography>
                {isLoadingAdo ? (
                  <Typography color="text.secondary" sx={{ mt: 2 }}>
                    Loading hierarchy…
                  </Typography>
                ) : epics.length === 0 ? (
                  <Typography color="text.secondary" sx={{ mt: 2 }}>
                    No Epics found yet.
                  </Typography>
                ) : (
                  <Box sx={{ mt: 1 }}>{epics.map((epic) => renderTreeNode(epic, 0))}</Box>
                )}
              </Paper>

              <Box>
                {isLoadingDesign ? (
                  <Typography color="text.secondary">Fetching story design…</Typography>
                ) : !storyDesign ? (
                  <Stack spacing={1.5} sx={{ py: 3, alignItems: 'flex-start' }}>
                    <AccountTreeIcon sx={{ fontSize: 42, color: 'divider' }} />
                    <Typography variant="h6">No story attached yet</Typography>
                    <Typography color="text.secondary" sx={{ lineHeight: 1.65, maxWidth: 520 }}>
                      Expand an Epic and a Feature on the left, then select a user story. Its
                      design, comments and attachment text will appear here.
                    </Typography>
                  </Stack>
                ) : (
                  <Stack spacing={2.5}>
                    <Box>
                      <Typography
                        variant="overline"
                        color="secondary.main"
                        sx={{ fontWeight: 700, letterSpacing: '0.1em' }}
                      >
                        {[storyDesign.epicTitle, storyDesign.featureTitle]
                          .filter(Boolean)
                          .join(' → ')}
                      </Typography>
                      <Typography
                        variant="h5"
                        sx={{
                          fontFamily: '"Fraunces", Georgia, serif',
                          fontWeight: 560,
                          lineHeight: 1.2,
                          mt: 0.5,
                        }}
                      >
                        {storyDesign.title}
                      </Typography>
                      <Stack direction="row" spacing={1} sx={{ mt: 1.25, flexWrap: 'wrap' }}>
                        <Chip size="small" label={'Story #' + storyDesign.id} variant="outlined" />
                        <Chip size="small" label={storyDesign.state} variant="outlined" />
                        <Chip
                          size="small"
                          label={storyDesign.source === 'demo' ? 'Demo data' : 'Live from ADO'}
                          color={storyDesign.source === 'demo' ? 'warning' : 'success'}
                          variant="outlined"
                        />
                        {attachedStory?.id === storyDesign.id ? (
                          <Chip
                            size="small"
                            color="success"
                            icon={<CheckCircleIcon />}
                            label="Attached to draft below"
                          />
                        ) : null}
                      </Stack>
                    </Box>

                    {storyDesign.descriptionText ? (
                      <Box>
                        <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.5 }}>
                          Description
                        </Typography>
                        <Typography
                          variant="body2"
                          color="text.secondary"
                          sx={{ lineHeight: 1.7, whiteSpace: 'pre-wrap' }}
                        >
                          {storyDesign.descriptionText}
                        </Typography>
                      </Box>
                    ) : null}

                    {storyDesign.acceptanceCriteriaText ? (
                      <Box>
                        <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.5 }}>
                          Acceptance criteria
                        </Typography>
                        <Typography
                          variant="body2"
                          color="text.secondary"
                          sx={{ lineHeight: 1.7, whiteSpace: 'pre-wrap' }}
                        >
                          {storyDesign.acceptanceCriteriaText}
                        </Typography>
                      </Box>
                    ) : null}

                    <Box>
                      <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
                        Discussion ({storyDesign.comments.length})
                      </Typography>
                      {storyDesign.comments.length === 0 ? (
                        <Typography variant="body2" color="text.secondary">
                          No comments on this story.
                        </Typography>
                      ) : (
                        <Stack spacing={1.25}>
                          {storyDesign.comments.map((comment, commentIndex) => (
                            <Paper
                              key={commentIndex}
                              variant="outlined"
                              sx={{ p: 2, bgcolor: '#fbf8f1' }}
                            >
                              <Stack
                                direction="row"
                                spacing={1.5}
                                sx={{ alignItems: 'flex-start' }}
                              >
                                <Avatar
                                  sx={{
                                    width: 32,
                                    height: 32,
                                    fontSize: 12,
                                    fontWeight: 700,
                                    bgcolor: 'primary.main',
                                  }}
                                >
                                  {getInitials(comment.author)}
                                </Avatar>
                                <Box>
                                  <Typography variant="body2" sx={{ fontWeight: 700 }}>
                                    {comment.author}{' '}
                                    <Typography
                                      component="span"
                                      variant="caption"
                                      color="text.secondary"
                                    >
                                      {comment.createdAt}
                                    </Typography>
                                  </Typography>
                                  <Typography
                                    variant="body2"
                                    color="text.secondary"
                                    sx={{ lineHeight: 1.65, whiteSpace: 'pre-wrap', mt: 0.4 }}
                                  >
                                    {comment.text}
                                  </Typography>
                                </Box>
                              </Stack>
                            </Paper>
                          ))}
                        </Stack>
                      )}
                    </Box>

                    <Box>
                      <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
                        Attachments ({storyDesign.attachments.length})
                      </Typography>
                      {storyDesign.attachments.length === 0 ? (
                        <Typography variant="body2" color="text.secondary">
                          No files attached to this story.
                        </Typography>
                      ) : (
                        <Stack spacing={1.5}>
                          {storyDesign.attachments.map((attachment) => (
                            <Paper
                              key={attachment.id}
                              variant="outlined"
                              sx={{ p: 2, bgcolor: 'background.paper' }}
                            >
                              <Stack
                                direction="row"
                                spacing={1.5}
                                sx={{ alignItems: 'flex-start' }}
                              >
                                {fileIcon(attachment.fileName)}
                                <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                                  <Typography variant="body2" sx={{ fontWeight: 700 }}>
                                    {attachment.fileName}{' '}
                                    <Typography
                                      component="span"
                                      variant="caption"
                                      color="text.secondary"
                                    >
                                      {Math.max(1, Math.round(attachment.sizeBytes / 1024))} KB
                                      {attachment.truncated ? ' · text truncated' : ''}
                                    </Typography>
                                  </Typography>
                                  {attachment.note ? (
                                    <Typography variant="caption" color="warning.main">
                                      {attachment.note}
                                    </Typography>
                                  ) : null}
                                  {attachment.extractedText ? (
                                    <Typography
                                      component="pre"
                                      variant="body2"
                                      sx={{
                                        whiteSpace: 'pre-wrap',
                                        fontFamily: 'inherit',
                                        fontSize: 12.5,
                                        lineHeight: 1.6,
                                        maxHeight: 170,
                                        overflow: 'auto',
                                        bgcolor: '#f7f3ea',
                                        borderRadius: 1.5,
                                        p: 1.5,
                                        mt: 1,
                                      }}
                                    >
                                      {attachment.extractedText}
                                    </Typography>
                                  ) : null}
                                </Box>
                              </Stack>
                            </Paper>
                          ))}
                        </Stack>
                      )}
                    </Box>

                    <Box>
                      <Button
                        variant="contained"
                        color="secondary"
                        size="large"
                        startIcon={
                          isGeneratingFromStory ? (
                            <CircularProgress size={18} color="inherit" />
                          ) : (
                            <AutoAwesomeIcon />
                          )
                        }
                        onClick={() => void handleGenerateFromStory()}
                        disabled={isGeneratingFromStory}
                      >
                        {isGeneratingFromStory
                          ? 'Generating from story…'
                          : 'Generate questionnaire from this story'}
                      </Button>
                    </Box>
                  </Stack>
                )}
              </Box>
            </Box>
          </Paper>

          <Paper variant="outlined" sx={{ p: { xs: 3, md: 4 }, bgcolor: 'background.paper' }}>
            <Stack
              direction="row"
              spacing={2}
              sx={{ alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap' }}
            >
              <Box>
                <Typography
                  variant="overline"
                  color="secondary.main"
                  sx={{ fontWeight: 700, letterSpacing: '0.14em' }}
                >
                  Microsoft Teams · Facilitator
                </Typography>
                <Typography variant="h6">Meeting summaries</Typography>
                <Typography
                  color="text.secondary"
                  sx={{ mt: 0.75, maxWidth: 680, lineHeight: 1.65 }}
                >
                  Pull only the facilitator AI summary (notes and action items) from a scheduled
                  meeting — not chat or documents — and use it as context to generate the
                  questionnaire.
                </Typography>
              </Box>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <Chip
                  label={teamsSource === 'demo' ? 'Demo data' : 'Connected to Microsoft Graph'}
                  color={teamsSource === 'demo' ? 'warning' : 'success'}
                  variant="outlined"
                />
                <IconButton aria-label="Refresh meetings" onClick={() => void loadTeamsMeetings()}>
                  <RefreshIcon />
                </IconButton>
              </Stack>
            </Stack>

            {teamsError ? (
              <Alert severity="error" sx={{ mt: 2 }}>
                {teamsError}
              </Alert>
            ) : null}
            {teamsSuccess ? (
              <Alert severity="success" sx={{ mt: 2 }}>
                {teamsSuccess}
              </Alert>
            ) : null}

            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', lg: '0.92fr 1.08fr' },
                gap: 3,
                alignItems: 'start',
                mt: 3,
              }}
            >
              <Paper variant="outlined" sx={{ p: 2, bgcolor: '#fbf8f1' }}>
                <Typography
                  variant="subtitle2"
                  color="text.secondary"
                  sx={{ fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase' }}
                >
                  Recent scheduled meetings
                </Typography>
                {isLoadingMeetings ? (
                  <Typography color="text.secondary" sx={{ mt: 2 }}>
                    Loading meetings…
                  </Typography>
                ) : meetings.length === 0 ? (
                  <Typography color="text.secondary" sx={{ mt: 2 }}>
                    No recent Teams meetings found.
                  </Typography>
                ) : (
                  <List disablePadding sx={{ mt: 1 }}>
                    {meetings.map((meeting) => {
                      const isSelected = selectedMeetingId === meeting.id
                      return (
                        <ListItemButton
                          key={meeting.id}
                          selected={isSelected}
                          onClick={() => void selectMeeting(meeting.id)}
                          sx={{
                            borderLeft: '4px solid',
                            borderColor: isSelected ? 'primary.main' : 'transparent',
                            borderRadius: 1,
                            mb: 0.5,
                            '&.Mui-selected': { bgcolor: '#e3ede8' },
                          }}
                        >
                          <ListItemText
                            primary={meeting.subject}
                            slotProps={{ primary: { sx: { fontWeight: 620, fontSize: 14 } } }}
                            secondary={
                              formatMeetingDateTime(meeting.startDateTime) +
                              (meeting.organizerDisplayName
                                ? ' · ' + meeting.organizerDisplayName
                                : '')
                            }
                          />
                          <Chip
                            size="small"
                            label={
                              meeting.insightsStatus === 'available'
                                ? 'Summary ready'
                                : meeting.insightsStatus === 'pending'
                                  ? 'Summary pending'
                                  : 'Not fetched'
                            }
                            color={
                              meeting.insightsStatus === 'available'
                                ? 'success'
                                : meeting.insightsStatus === 'pending'
                                  ? 'warning'
                                  : 'default'
                            }
                            variant="outlined"
                            sx={{ ml: 1, flexShrink: 0 }}
                          />
                        </ListItemButton>
                      )
                    })}
                  </List>
                )}
              </Paper>

              <Box>
                {isLoadingInsights ? (
                  <Typography color="text.secondary">Fetching facilitator summary…</Typography>
                ) : !selectedMeeting ? (
                  <Stack spacing={1.5} sx={{ py: 3, alignItems: 'flex-start' }}>
                    <GroupsIcon sx={{ fontSize: 42, color: 'divider' }} />
                    <Typography variant="h6">No meeting selected</Typography>
                    <Typography color="text.secondary" sx={{ lineHeight: 1.65, maxWidth: 520 }}>
                      Choose a recent scheduled meeting on the left. Its facilitator summary — notes
                      and action items only — will be fetched and shown here.
                    </Typography>
                  </Stack>
                ) : !meetingInsights ? (
                  <Stack spacing={2} sx={{ py: 2, alignItems: 'flex-start' }}>
                    <Typography variant="h6">{selectedMeeting.subject}</Typography>
                    <Typography variant="body2" color="text.secondary">
                      {formatMeetingDateTime(selectedMeeting.startDateTime)}
                      {selectedMeeting.organizerDisplayName
                        ? ' · organised by ' + selectedMeeting.organizerDisplayName
                        : ''}
                    </Typography>
                    <Button
                      variant="outlined"
                      startIcon={<RefreshIcon />}
                      onClick={() => void selectMeeting(selectedMeeting.id)}
                    >
                      Fetch facilitator summary
                    </Button>
                  </Stack>
                ) : !meetingInsights.insightsAvailable ? (
                  <Alert severity="warning">
                    No facilitator summary is available for this meeting yet. AI insights appear
                    after the meeting ends (can take up to about 4 hours) and require transcription
                    to have been turned on.
                  </Alert>
                ) : (
                  <Stack spacing={2.5}>
                    <Box>
                      <Typography
                        variant="overline"
                        color="secondary.main"
                        sx={{ fontWeight: 700, letterSpacing: '0.1em' }}
                      >
                        Facilitator summary
                      </Typography>
                      <Typography
                        variant="h5"
                        sx={{
                          fontFamily: '"Fraunces", Georgia, serif',
                          fontWeight: 560,
                          lineHeight: 1.2,
                          mt: 0.5,
                        }}
                      >
                        {meetingInsights.meeting.subject}
                      </Typography>
                      <Stack direction="row" spacing={1} sx={{ mt: 1.25, flexWrap: 'wrap' }}>
                        <Chip
                          size="small"
                          label={meetingInsights.notes.length + ' notes'}
                          variant="outlined"
                        />
                        <Chip
                          size="small"
                          label={meetingInsights.actionItems.length + ' action items'}
                          variant="outlined"
                        />
                        <Chip
                          size="small"
                          label={
                            meetingInsights.source === 'demo'
                              ? 'Demo data'
                              : 'Live from Microsoft Graph'
                          }
                          color={meetingInsights.source === 'demo' ? 'warning' : 'success'}
                          variant="outlined"
                        />
                        {attachedMeeting?.id === meetingInsights.meeting.id ? (
                          <Chip
                            size="small"
                            color="success"
                            icon={<CheckCircleIcon />}
                            label="Attached to draft below"
                          />
                        ) : null}
                      </Stack>
                    </Box>

                    <Stack spacing={1.5}>
                      {meetingInsights.notes.map((note, noteIndex) => (
                        <Paper
                          key={noteIndex}
                          variant="outlined"
                          sx={{ p: 2.5, bgcolor: '#fbf8f1' }}
                        >
                          <Typography variant="subtitle1" sx={{ fontWeight: 700, lineHeight: 1.4 }}>
                            {noteIndex + 1}. {note.title}
                          </Typography>
                          <Typography
                            variant="body2"
                            color="text.secondary"
                            sx={{ lineHeight: 1.7, mt: 0.75, whiteSpace: 'pre-wrap' }}
                          >
                            {note.text}
                          </Typography>
                          {note.subpoints.length > 0 ? (
                            <Stack spacing={0.75} sx={{ mt: 1.5 }}>
                              {note.subpoints.map((subpoint, subIndex) => (
                                <Typography
                                  key={subIndex}
                                  variant="body2"
                                  color="text.secondary"
                                  sx={{ lineHeight: 1.65 }}
                                >
                                  <strong>{subpoint.title}:</strong> {subpoint.text}
                                </Typography>
                              ))}
                            </Stack>
                          ) : null}
                        </Paper>
                      ))}
                    </Stack>

                    {meetingInsights.actionItems.length > 0 ? (
                      <Box>
                        <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
                          Action items ({meetingInsights.actionItems.length})
                        </Typography>
                        <Stack spacing={1.25}>
                          {meetingInsights.actionItems.map((item, itemIndex) => (
                            <Paper
                              key={itemIndex}
                              variant="outlined"
                              sx={{ p: 2, bgcolor: 'background.paper' }}
                            >
                              <Stack
                                direction="row"
                                spacing={1.5}
                                sx={{ alignItems: 'flex-start' }}
                              >
                                <AssignmentIcon
                                  color="secondary"
                                  fontSize="small"
                                  sx={{ mt: 0.4 }}
                                />
                                <Box sx={{ flexGrow: 1 }}>
                                  <Typography variant="body2" sx={{ fontWeight: 700 }}>
                                    {item.title}
                                  </Typography>
                                  <Typography
                                    variant="body2"
                                    color="text.secondary"
                                    sx={{ lineHeight: 1.65, mt: 0.4 }}
                                  >
                                    {item.text}
                                  </Typography>
                                </Box>
                                {item.ownerDisplayName ? (
                                  <Chip
                                    size="small"
                                    label={item.ownerDisplayName}
                                    variant="outlined"
                                    sx={{ flexShrink: 0 }}
                                  />
                                ) : null}
                              </Stack>
                            </Paper>
                          ))}
                        </Stack>
                      </Box>
                    ) : null}

                    <Stack
                      direction="row"
                      spacing={1.5}
                      sx={{ flexWrap: 'wrap', alignItems: 'center' }}
                    >
                      <Button
                        variant="contained"
                        color="secondary"
                        size="large"
                        startIcon={
                          isGeneratingFromMeeting ? (
                            <CircularProgress size={18} color="inherit" />
                          ) : (
                            <AutoAwesomeIcon />
                          )
                        }
                        onClick={() => void handleGenerateFromMeeting()}
                        disabled={isGeneratingFromMeeting}
                      >
                        {isGeneratingFromMeeting
                          ? 'Generating from meeting…'
                          : 'Generate questionnaire from this summary'}
                      </Button>
                      {meetingInsights.recapUrl ? (
                        <Button
                          component="a"
                          href={meetingInsights.recapUrl}
                          target="_blank"
                          rel="noreferrer"
                          variant="outlined"
                          startIcon={<OpenInNewIcon />}
                        >
                          Open recap in Teams
                        </Button>
                      ) : null}
                    </Stack>
                  </Stack>
                )}
              </Box>
            </Box>
          </Paper>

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
