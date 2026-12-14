import AddIcon from '@mui/icons-material/Add'
import ArticleIcon from '@mui/icons-material/Article'
import AssignmentIcon from '@mui/icons-material/Assignment'
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome'
import ChecklistIcon from '@mui/icons-material/Checklist'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import DeleteIcon from '@mui/icons-material/Delete'
import DescriptionIcon from '@mui/icons-material/Description'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import OpenInNewIcon from '@mui/icons-material/OpenInNew'
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf'
import RefreshIcon from '@mui/icons-material/Refresh'
import SlideshowIcon from '@mui/icons-material/Slideshow'
import TableChartIcon from '@mui/icons-material/TableChart'
import {
  Alert,
  Avatar,
  Box,
  Button,
  CircularProgress,
  Collapse,
  FormControl,
  IconButton,
  InputLabel,
  MenuItem,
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
  EmptyState,
  Metric,
  MonoLabel,
  PageFooter,
  Panel,
  SectionHeading,
  SignalTrace,
  Stamp,
} from '../components/ui'
import {
  createAssessment,
  fetchAdoHierarchy,
  fetchAssessments,
  fetchMeetingInsights,
  fetchStoryDesign,
  fetchSummary,
  fetchTeamsMeetings,
  generateQuestionnaireDraft,
  generateQuestionnaireFromMeeting,
  generateQuestionnaireFromStory,
  pingAi,
} from '../lib/api'
import { colors, fonts } from '../theme'
import type {
  AdoTreeNode,
  Assessment,
  AssessmentStatus,
  AssessmentSummary,
  MeetingInsights,
  QuestionDraft,
  StoryDesign,
  TeamsMeeting,
} from '../types'

const emptyQuestion: QuestionDraft = { type: 'statement', text: '', optionsText: '' }

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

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
  if (lower.endsWith('.pdf')) return <PictureAsPdfIcon sx={{ fontSize: 20, color: 'error.main' }} />
  if (lower.endsWith('.xlsx') || lower.endsWith('.xlsm') || lower.endsWith('.csv'))
    return <TableChartIcon sx={{ fontSize: 20, color: 'success.main' }} />
  if (lower.endsWith('.pptx') || lower.endsWith('.ppt'))
    return <SlideshowIcon sx={{ fontSize: 20, color: 'warning.main' }} />
  if (lower.endsWith('.md') || lower.endsWith('.txt'))
    return <ArticleIcon sx={{ fontSize: 20, color: 'secondary.main' }} />
  return <DescriptionIcon sx={{ fontSize: 20, color: 'text.secondary' }} />
}

function meetingDateParts(value: string): { day: string; month: string; time: string } {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return { day: '—', month: '', time: value }
  return {
    day: String(date.getDate()).padStart(2, '0'),
    month: date.toLocaleString(undefined, { month: 'short' }).toUpperCase(),
    time: date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }),
  }
}

type SegmentView = 'overall' | 'experience' | 'ai'

function SourceTab({
  active,
  label,
  meta,
  onClick,
}: {
  active: boolean
  label: string
  meta: string
  onClick: () => void
}) {
  return (
    <Box
      component="button"
      type="button"
      aria-pressed={active}
      onClick={onClick}
      sx={{
        all: 'unset',
        cursor: 'pointer',
        px: { xs: 1.75, md: 2.5 },
        py: 1.5,
        display: 'flex',
        flexDirection: 'column',
        gap: 0.35,
        borderRight: '1px solid',
        borderColor: 'text.primary',
        bgcolor: active ? 'text.primary' : 'transparent',
        color: active ? 'background.paper' : 'text.primary',
        transition: 'background-color 120ms ease',
        '&:hover': { bgcolor: active ? 'text.primary' : colors.paperDeep },
        '&:focus-visible': {
          outline: '2px solid',
          outlineColor: 'primary.main',
          outlineOffset: -3,
        },
      }}
    >
      <Typography
        sx={{
          fontFamily: fonts.mono,
          fontSize: 10,
          fontWeight: 600,
          letterSpacing: '0.1em',
          textTransform: 'uppercase',
        }}
      >
        {label}
      </Typography>
      <Typography
        sx={{
          fontFamily: fonts.mono,
          fontSize: 7.5,
          letterSpacing: '0.08em',
          textTransform: 'uppercase',
          opacity: 0.55,
        }}
      >
        {meta}
      </Typography>
    </Box>
  )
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
  const [sourceTab, setSourceTab] = useState<'ado' | 'teams'>('ado')
  const [teamsSource, setTeamsSource] = useState<'demo' | 'graph'>('demo')
  const [meetings, setMeetings] = useState<TeamsMeeting[]>([])
  const [selectedMeetingId, setSelectedMeetingId] = useState('')
  const [meetingInsights, setMeetingInsights] = useState<MeetingInsights | null>(null)
  const [isLoadingMeetings, setIsLoadingMeetings] = useState(true)
  const [isLoadingInsights, setIsLoadingInsights] = useState(false)
  const [teamsError, setTeamsError] = useState('')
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
          ', ' +
          result.attachmentsUsed.length +
          ' attachment' +
          (result.attachmentsUsed.length === 1 ? '' : 's') +
          '). Review before creating.',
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
      setAiReply('"' + result.reply + '" via ' + result.model)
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
    if (type === 'Epic') {
      return (
        <Box
          component="span"
          sx={{
            width: 18,
            height: 18,
            display: 'grid',
            placeItems: 'center',
            bgcolor: 'primary.main',
            color: 'background.paper',
            fontFamily: fonts.mono,
            fontSize: 8,
          }}
        >
          E
        </Box>
      )
    }
    if (type === 'Feature') {
      return (
        <Box
          component="span"
          sx={{
            width: 18,
            height: 18,
            display: 'grid',
            placeItems: 'center',
            border: '1px solid',
            borderColor: 'primary.main',
            color: 'primary.main',
            fontFamily: fonts.mono,
            fontSize: 8,
          }}
        >
          F
        </Box>
      )
    }
    return <DescriptionIcon sx={{ fontSize: 16, color: 'text.secondary' }} />
  }

  function renderTreeNode(node: AdoTreeNode, depth: number) {
    const expanded = expandedIds.includes(node.id)
    const isStory = node.workItemType === 'User Story'
    const isSelected = isStory && selectedStoryId === node.id
    return (
      <Box key={node.id}>
        <Box
          component="button"
          type="button"
          aria-expanded={node.children.length > 0 ? expanded : undefined}
          onClick={() => (isStory ? void selectStory(node.id) : toggleExpanded(node.id))}
          sx={{
            all: 'unset',
            boxSizing: 'border-box',
            cursor: 'pointer',
            width: '100%',
            display: 'grid',
            gridTemplateColumns: '16px 18px 1fr auto',
            gap: 1,
            alignItems: 'center',
            pl: 1 + depth * 1.6,
            pr: 1,
            py: 1,
            borderBottom: '1px solid',
            borderColor: 'divider',
            borderLeft: '3px solid',
            borderLeftColor: isSelected ? 'secondary.main' : 'transparent',
            bgcolor: isSelected ? 'text.primary' : 'transparent',
            color: isSelected ? 'background.paper' : 'text.primary',
            transition: 'background-color 120ms ease',
            '&:hover': { bgcolor: isSelected ? 'text.primary' : colors.paperDeep },
            '&:focus-visible': {
              outline: '2px solid',
              outlineColor: 'primary.main',
              outlineOffset: -2,
            },
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center' }}>
            {node.children.length > 0 ? (
              expanded ? (
                <ExpandMoreIcon sx={{ fontSize: 15 }} />
              ) : (
                <ChevronRightIcon sx={{ fontSize: 15 }} />
              )
            ) : null}
          </Box>
          {workItemIcon(node.workItemType)}
          <Box sx={{ minWidth: 0 }}>
            <Typography
              sx={{
                fontSize: 12.5,
                fontWeight: isStory ? 500 : 600,
                lineHeight: 1.35,
                display: '-webkit-box',
                WebkitLineClamp: 2,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
              }}
            >
              {node.title}
            </Typography>
            <Typography
              sx={{
                mt: 0.3,
                fontFamily: fonts.mono,
                fontSize: 7.5,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                opacity: 0.55,
              }}
            >
              {node.workItemType} · #{node.id} · {node.state}
            </Typography>
          </Box>
          {isStory && attachedStory?.id === node.id ? (
            <Box
              sx={{
                width: 6,
                height: 6,
                bgcolor: isSelected ? 'background.paper' : 'success.main',
              }}
            />
          ) : null}
        </Box>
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
          ', ' +
          result.notesUsed +
          ' note' +
          (result.notesUsed === 1 ? '' : 's') +
          '). Review before creating.',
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
    { label: 'Questionnaires', value: assessments.length, note: 'All sheets' },
    { label: 'Published', value: publishedCount, note: 'Live to SMEs' },
    { label: 'SME responses', value: totalSubmissions, note: 'Total lodged' },
    {
      label: 'In selected',
      value: summary ? summary.totalSubmissions : '—',
      note: 'Current report',
    },
  ]

  const attachedContext = (
    <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', gap: 1 }}>
      {attachedStory ? (
        <Stamp label={'Story #' + attachedStory.id + ' attached'} color="success.main" />
      ) : null}
      {attachedMeeting ? <Stamp label="Meeting attached" color="success.main" /> : null}
    </Stack>
  )

  function refreshActiveSource() {
    if (sourceTab === 'ado') void loadAdoHierarchy()
    else void loadTeamsMeetings()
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
          <MonoLabel color="secondary.main">FDE / Requirement gathering</MonoLabel>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <Box sx={{ width: 6, height: 6, bgcolor: colors.green }} />
            <MonoLabel sx={{ fontSize: 9 }}>Private channel / on</MonoLabel>
          </Stack>
        </Stack>

        <Box
          sx={{
            mt: 2.5,
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', lg: '1.2fr 0.8fr' },
            gap: { xs: 4, lg: 6 },
            alignItems: 'end',
          }}
        >
          <Box>
            <Typography
              variant="h1"
              sx={{
                fontSize: { xs: 50, sm: 68, md: 84 },
                lineHeight: 0.9,
                maxWidth: '12ch',
              }}
            >
              Ask everyone.
              <br />
              <Box component="span" sx={{ fontStyle: 'italic', color: 'primary.main' }}>
                Anchor no one.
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
              Run each expert’s interview privately — five minutes, one voice, no seniority in the
              room. Then read the signal: where your experts converge, where experience splits them,
              and what to ask next.
            </Typography>
            <Stack
              direction="row"
              spacing={{ xs: 2, md: 3 }}
              sx={{ mt: 2.5, flexWrap: 'wrap', gap: 1 }}
            >
              <MonoLabel sx={{ fontSize: 8.5 }}>· Private / one voice</MonoLabel>
              <MonoLabel sx={{ fontSize: 8.5 }}>· Segmented by experience</MonoLabel>
              <MonoLabel sx={{ fontSize: 8.5 }}>· Never scored by seniority</MonoLabel>
            </Stack>
          </Box>

          <Box>
            <Stack
              direction="row"
              sx={{
                alignItems: 'baseline',
                justifyContent: 'space-between',
                gap: 2,
                pb: 1,
                borderBottom: '1px solid',
                borderColor: 'text.primary',
                mb: 1.5,
              }}
            >
              <MonoLabel>The ledger</MonoLabel>
              <MonoLabel sx={{ fontSize: 8.5 }}>Live / 04 fields</MonoLabel>
            </Stack>
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                borderLeft: '1px solid',
                borderTop: '1px solid',
                borderColor: 'divider',
              }}
            >
              {stats.map((stat) => (
                <Box
                  key={stat.label}
                  sx={{
                    p: { xs: 2, md: 2.25 },
                    borderRight: '1px solid',
                    borderBottom: '1px solid',
                    borderColor: 'divider',
                    bgcolor: 'rgba(251,247,237,0.55)',
                  }}
                >
                  <Typography
                    sx={{
                      fontFamily: fonts.serif,
                      fontSize: { xs: 42, md: 54 },
                      lineHeight: 0.85,
                    }}
                  >
                    {stat.value}
                  </Typography>
                  <MonoLabel sx={{ display: 'block', mt: 1.25 }}>{stat.label}</MonoLabel>
                  <Typography
                    sx={{
                      mt: 0.25,
                      fontFamily: fonts.mono,
                      fontSize: 7.5,
                      letterSpacing: '0.08em',
                      textTransform: 'uppercase',
                      color: 'text.disabled',
                    }}
                  >
                    {stat.note}
                  </Typography>
                </Box>
              ))}
            </Box>
            <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', mt: 1.5 }}>
              <Box sx={{ flexGrow: 1 }}>
                <SignalTrace seed={3} height={26} color={colors.cobalt} />
              </Box>
              <MonoLabel sx={{ fontSize: 8, flexShrink: 0 }}>Response signal</MonoLabel>
            </Stack>
          </Box>
        </Box>

        {error ? (
          <Alert severity="error" sx={{ mt: 4 }}>
            {error}
          </Alert>
        ) : null}

        <Stack spacing={{ xs: 6, md: 8 }} sx={{ mt: { xs: 5, md: 7 } }}>
          <Box>
            <SectionHeading
              index="01"
              eyebrow="Response signal"
              title="The index"
              note="Select a questionnaire to read its signal"
              aside={<Stamp label={assessments.length + ' sheets'} />}
            />
            <Box
              sx={{
                mt: 3,
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', lg: '0.84fr 1.16fr' },
                gap: { xs: 3, lg: 3.5 },
                alignItems: 'start',
              }}
            >
              <Panel>
                <Box
                  sx={{
                    px: 2,
                    py: 1.6,
                    borderBottom: '1px solid',
                    borderColor: 'divider',
                    bgcolor: colors.paperDeep,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 2,
                  }}
                >
                  <MonoLabel>All questionnaires</MonoLabel>
                  <MonoLabel>{isLoading ? '…' : assessments.length + ' total'}</MonoLabel>
                </Box>
                {isLoading ? (
                  <Box sx={{ px: 2, py: 4 }}>
                    <MonoLabel>Loading the index…</MonoLabel>
                  </Box>
                ) : assessments.length === 0 ? (
                  <EmptyState code="Empty index" title="No questionnaires yet." traceSeed={2}>
                    Create the first sheet at the drafting desk below, or attach context from a
                    story or meeting and draft from there.
                  </EmptyState>
                ) : (
                  <Box>
                    {assessments.map((assessment, index) => {
                      const selected = summary?.assessment.id === assessment.id
                      return (
                        <Box
                          key={assessment.id}
                          component="button"
                          type="button"
                          aria-current={selected ? 'true' : undefined}
                          onClick={() => void openSummary(assessment.id)}
                          sx={{
                            all: 'unset',
                            boxSizing: 'border-box',
                            width: '100%',
                            cursor: 'pointer',
                            display: 'grid',
                            gridTemplateColumns: '28px 1fr auto',
                            gap: 1.25,
                            alignItems: 'center',
                            px: 2,
                            py: 1.65,
                            borderBottom: '1px solid',
                            borderColor: 'divider',
                            bgcolor: selected ? 'text.primary' : 'transparent',
                            color: selected ? 'background.paper' : 'text.primary',
                            transition: 'background-color 120ms ease',
                            '&:hover': { bgcolor: selected ? 'text.primary' : colors.paperDeep },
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
                              fontSize: 9.5,
                              letterSpacing: '0.05em',
                              color: selected ? 'rgba(251,247,237,0.5)' : 'text.secondary',
                            }}
                          >
                            {pad(index + 1)}
                          </Typography>
                          <Box sx={{ minWidth: 0 }}>
                            <Typography
                              sx={{
                                fontSize: 14,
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
                                mt: 0.55,
                                fontFamily: fonts.mono,
                                fontSize: 8,
                                letterSpacing: '0.04em',
                                textTransform: 'uppercase',
                                color: selected ? 'rgba(251,247,237,0.48)' : 'text.secondary',
                              }}
                            >
                              {assessment.questionCount} questions · {assessment.submissionCount}{' '}
                              responses
                            </Typography>
                          </Box>
                          <Stamp
                            label={assessment.status}
                            color={
                              selected
                                ? colors.bone
                                : assessment.status === 'published'
                                  ? colors.green
                                  : colors.muted
                            }
                          />
                        </Box>
                      )
                    })}
                  </Box>
                )}
              </Panel>

              <Panel ticks>
                {!summary ? (
                  <EmptyState
                    code="No report open"
                    title="A questionnaire, read closely."
                    traceSeed={7}
                  >
                    Select a sheet on the left. You will see its overall distribution and the same
                    answers segmented by years of experience and AI familiarity — never a single
                    weighted score.
                  </EmptyState>
                ) : (
                  <Box>
                    <Box
                      sx={{
                        p: { xs: 2.5, md: 3.5 },
                        borderBottom: '1px solid',
                        borderColor: 'divider',
                        display: 'grid',
                        gridTemplateColumns: '1fr auto',
                        gap: 2.5,
                      }}
                    >
                      <Box>
                        <MonoLabel color="primary.main">Signal report</MonoLabel>
                        <Typography
                          sx={{
                            fontFamily: fonts.serif,
                            fontSize: { xs: 28, md: 36 },
                            lineHeight: 1.02,
                            mt: 1.25,
                            maxWidth: '26ch',
                          }}
                        >
                          {summary.assessment.title}
                        </Typography>
                        <Typography
                          sx={{
                            mt: 1,
                            fontSize: 12.5,
                            lineHeight: 1.7,
                            color: 'text.secondary',
                            maxWidth: '60ch',
                          }}
                        >
                          {summary.assessment.description}
                        </Typography>
                      </Box>
                      <Box sx={{ textAlign: 'right', minWidth: 76 }}>
                        <Typography
                          sx={{
                            fontFamily: fonts.serif,
                            fontSize: { xs: 46, md: 58 },
                            lineHeight: 0.8,
                          }}
                        >
                          {summary.totalSubmissions}
                        </Typography>
                        <MonoLabel sx={{ display: 'block', mt: 0.75 }}>Responses</MonoLabel>
                        <Box sx={{ mt: 1.25 }}>
                          <Stamp
                            label={summary.assessment.status}
                            color={
                              summary.assessment.status === 'published'
                                ? 'success.main'
                                : 'text.secondary'
                            }
                          />
                        </Box>
                      </Box>
                    </Box>

                    <Box
                      sx={{
                        px: { xs: 2.5, md: 3.5 },
                        py: 1.75,
                        bgcolor: colors.paperDeep,
                        borderBottom: '1px solid',
                        borderColor: 'divider',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 2,
                        flexWrap: 'wrap',
                      }}
                    >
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
                        <ToggleButton value="experience">Experience</ToggleButton>
                        <ToggleButton value="ai">AI familiarity</ToggleButton>
                      </ToggleButtonGroup>
                      <Typography
                        sx={{
                          flexGrow: 1,
                          minWidth: 200,
                          fontSize: 11,
                          lineHeight: 1.55,
                          color: 'text.secondary',
                        }}
                      >
                        Overall distribution stays visible. Segments compare groups; no combined
                        score is calculated.
                      </Typography>
                    </Box>

                    <Box sx={{ px: { xs: 2.5, md: 3.5 }, pb: { xs: 2.5, md: 3.5 } }}>
                      {summary.questions.map((item, questionIndex) => {
                        const maxCount = Math.max(
                          1,
                          ...item.distribution.map((entry) => entry.count),
                        )
                        const segments =
                          segmentView === 'experience'
                            ? item.segments.byExperience
                            : segmentView === 'ai'
                              ? item.segments.byAiExperience
                              : []
                        return (
                          <Box
                            key={item.question.id}
                            sx={{
                              py: 3,
                              borderTop: questionIndex === 0 ? 'none' : '1px solid',
                              borderColor: 'divider',
                            }}
                          >
                            <Stack
                              direction="row"
                              sx={{
                                justifyContent: 'space-between',
                                alignItems: 'flex-start',
                                gap: 2,
                              }}
                            >
                              <Box sx={{ minWidth: 0 }}>
                                <MonoLabel>
                                  Q{pad(questionIndex + 1)} /{' '}
                                  {item.question.type === 'mcq'
                                    ? 'Multiple choice'
                                    : 'Statement 1—5'}
                                </MonoLabel>
                                <Typography
                                  sx={{
                                    mt: 0.75,
                                    fontSize: { xs: 15.5, md: 16.5 },
                                    fontWeight: 600,
                                    lineHeight: 1.5,
                                    maxWidth: '46ch',
                                  }}
                                >
                                  {item.question.text}
                                </Typography>
                                <Stack
                                  direction="row"
                                  spacing={2}
                                  sx={{ mt: 1, display: { xs: 'flex', sm: 'none' } }}
                                >
                                  <MonoLabel sx={{ fontSize: 8 }}>N {item.total}</MonoLabel>
                                  {item.average !== null ? (
                                    <MonoLabel sx={{ fontSize: 8 }}>Avg {item.average}</MonoLabel>
                                  ) : null}
                                  {item.agreePercent !== null ? (
                                    <MonoLabel sx={{ fontSize: 8 }}>
                                      Agree {item.agreePercent}%
                                    </MonoLabel>
                                  ) : null}
                                </Stack>
                              </Box>
                              <Stack
                                direction="row"
                                spacing={{ xs: 1.5, sm: 3 }}
                                sx={{ display: { xs: 'none', sm: 'flex' }, flexShrink: 0 }}
                              >
                                {item.average !== null ? (
                                  <Metric label="Average" value={item.average.toFixed(1)} />
                                ) : null}
                                {item.agreePercent !== null ? (
                                  <Metric label="Agree 4–5" value={item.agreePercent + '%'} />
                                ) : null}
                                <Metric label="N" value={String(item.total)} />
                              </Stack>
                            </Stack>

                            <Box sx={{ mt: 2 }}>
                              {item.total === 0 ? (
                                <Typography sx={{ fontSize: 12.5, color: 'text.secondary' }}>
                                  No responses yet.
                                </Typography>
                              ) : (
                                <Box sx={{ display: 'grid', gap: 0.85 }}>
                                  {item.distribution.map((entry) => (
                                    <Box
                                      key={entry.label}
                                      sx={{
                                        display: 'grid',
                                        gridTemplateColumns: {
                                          xs: '110px 1fr 26px',
                                          sm: '216px 1fr 28px',
                                        },
                                        gap: 1.25,
                                        alignItems: 'center',
                                      }}
                                    >
                                      <Typography
                                        noWrap
                                        title={entry.label}
                                        sx={{
                                          fontFamily: fonts.mono,
                                          fontSize: 9,
                                          letterSpacing: '0.03em',
                                          textTransform: 'uppercase',
                                          color: 'text.secondary',
                                        }}
                                      >
                                        {entry.label}
                                      </Typography>
                                      <Box
                                        sx={{
                                          height: 7,
                                          bgcolor: colors.paperDeep,
                                          border: '1px solid',
                                          borderColor: 'rgba(23,26,30,0.08)',
                                        }}
                                      >
                                        <Box
                                          sx={{
                                            height: '100%',
                                            width: Math.round((entry.count / maxCount) * 100) + '%',
                                            minWidth: entry.count > 0 ? 3 : 0,
                                            bgcolor:
                                              item.question.type === 'mcq'
                                                ? 'primary.main'
                                                : 'secondary.main',
                                          }}
                                        />
                                      </Box>
                                      <Typography
                                        sx={{
                                          textAlign: 'right',
                                          fontFamily: fonts.mono,
                                          fontSize: 10,
                                          fontWeight: 500,
                                        }}
                                      >
                                        {entry.count}
                                      </Typography>
                                    </Box>
                                  ))}
                                </Box>
                              )}
                            </Box>

                            {segmentView !== 'overall' && segments.length > 0 ? (
                              <Box
                                sx={{
                                  mt: 2.5,
                                  pl: { xs: 0, sm: 2.5 },
                                  borderLeft: { sm: '2px solid' },
                                  borderColor: 'text.primary',
                                }}
                              >
                                <MonoLabel>
                                  {segmentView === 'experience'
                                    ? 'By years of experience'
                                    : 'By AI familiarity'}
                                </MonoLabel>
                                <Box
                                  sx={{
                                    mt: 1.5,
                                    display: 'grid',
                                    gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                                    gap: 2.25,
                                  }}
                                >
                                  {segments.map((segment) => {
                                    const segMax = Math.max(
                                      1,
                                      ...segment.distribution.map((entry) => entry.count),
                                    )
                                    return (
                                      <Box
                                        key={segment.label}
                                        sx={{
                                          borderTop: '1px solid',
                                          borderColor: 'text.primary',
                                          pt: 1.25,
                                        }}
                                      >
                                        <Stack
                                          direction="row"
                                          sx={{
                                            justifyContent: 'space-between',
                                            alignItems: 'baseline',
                                            gap: 1,
                                          }}
                                        >
                                          <Typography sx={{ fontWeight: 600, fontSize: 12.5 }}>
                                            {segment.label}
                                          </Typography>
                                          <MonoLabel sx={{ fontSize: 7.5, textAlign: 'right' }}>
                                            {segment.total} resp · avg{' '}
                                            {segment.average !== null ? segment.average : '—'} ·{' '}
                                            {segment.agreePercent !== null
                                              ? segment.agreePercent + '%'
                                              : '—'}{' '}
                                            agree
                                          </MonoLabel>
                                        </Stack>
                                        {segment.total === 0 ? (
                                          <Typography
                                            sx={{
                                              mt: 0.75,
                                              fontSize: 11.5,
                                              color: 'text.secondary',
                                            }}
                                          >
                                            No responses in this group.
                                          </Typography>
                                        ) : (
                                          <Stack spacing={0.5} sx={{ mt: 1 }}>
                                            {segment.distribution.map((entry) => (
                                              <Box
                                                key={entry.label}
                                                sx={{
                                                  display: 'grid',
                                                  gridTemplateColumns: '96px 1fr 20px',
                                                  gap: 1,
                                                  alignItems: 'center',
                                                }}
                                              >
                                                <Typography
                                                  noWrap
                                                  title={entry.label}
                                                  sx={{
                                                    fontFamily: fonts.mono,
                                                    fontSize: 8,
                                                    color: 'text.secondary',
                                                  }}
                                                >
                                                  {entry.label}
                                                </Typography>
                                                <Box sx={{ height: 4, bgcolor: colors.paperDeep }}>
                                                  <Box
                                                    sx={{
                                                      height: '100%',
                                                      width:
                                                        Math.round((entry.count / segMax) * 100) +
                                                        '%',
                                                      minWidth: entry.count > 0 ? 2 : 0,
                                                      bgcolor:
                                                        item.question.type === 'mcq'
                                                          ? 'primary.main'
                                                          : 'secondary.main',
                                                    }}
                                                  />
                                                </Box>
                                                <Typography
                                                  sx={{
                                                    textAlign: 'right',
                                                    fontFamily: fonts.mono,
                                                    fontSize: 8.5,
                                                  }}
                                                >
                                                  {entry.count}
                                                </Typography>
                                              </Box>
                                            ))}
                                          </Stack>
                                        )}
                                      </Box>
                                    )
                                  })}
                                </Box>
                              </Box>
                            ) : null}
                          </Box>
                        )
                      })}
                    </Box>
                  </Box>
                )}
              </Panel>
            </Box>
          </Box>

          <Box>
            <SectionHeading
              index="02"
              eyebrow="Context sources"
              title="The source desk"
              note="Attach a story or meeting summary before drafting"
              aside={attachedContext}
            />
            <Panel ticks sx={{ mt: 3 }}>
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'stretch',
                  justifyContent: 'space-between',
                  borderBottom: '1px solid',
                  borderColor: 'text.primary',
                  flexWrap: 'wrap',
                }}
              >
                <Stack direction="row" sx={{ alignItems: 'stretch' }}>
                  <SourceTab
                    active={sourceTab === 'ado'}
                    label="Azure DevOps"
                    meta={'Boards / ' + (adoSource === 'demo' ? 'demo' : 'live')}
                    onClick={() => setSourceTab('ado')}
                  />
                  <SourceTab
                    active={sourceTab === 'teams'}
                    label="Microsoft Teams"
                    meta={'Meetings / ' + (teamsSource === 'demo' ? 'demo' : 'live')}
                    onClick={() => setSourceTab('teams')}
                  />
                </Stack>
                <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', px: 2, py: 1 }}>
                  <Box
                    sx={{
                      width: 6,
                      height: 6,
                      bgcolor:
                        (sourceTab === 'ado' ? adoSource : teamsSource) === 'demo'
                          ? 'warning.main'
                          : 'success.main',
                    }}
                  />
                  <MonoLabel sx={{ fontSize: 8 }}>
                    {(sourceTab === 'ado' ? adoSource : teamsSource) === 'demo'
                      ? 'Synthetic demo'
                      : 'Connected'}
                  </MonoLabel>
                  <IconButton
                    aria-label="Refresh active source"
                    size="small"
                    onClick={refreshActiveSource}
                  >
                    <RefreshIcon sx={{ fontSize: 18 }} />
                  </IconButton>
                </Stack>
              </Box>

              {sourceTab === 'ado' ? (
                <Box>
                  {adoError ? (
                    <Alert severity="error" sx={{ m: 2 }}>
                      {adoError}
                    </Alert>
                  ) : null}
                  <Box
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: { xs: '1fr', lg: '0.86fr 1.14fr' },
                      alignItems: 'stretch',
                    }}
                  >
                    <Box
                      sx={{
                        borderRight: { lg: '1px solid' },
                        borderBottom: { xs: '1px solid', lg: 'none' },
                        borderColor: 'divider',
                        p: 2,
                      }}
                    >
                      <Stack
                        direction="row"
                        sx={{
                          alignItems: 'baseline',
                          justifyContent: 'space-between',
                          gap: 2,
                          mb: 1.25,
                        }}
                      >
                        <MonoLabel>Work item hierarchy</MonoLabel>
                        <MonoLabel>{isLoadingAdo ? '…' : epics.length + ' epics'}</MonoLabel>
                      </Stack>
                      {isLoadingAdo ? (
                        <Box sx={{ py: 2 }}>
                          <MonoLabel>Loading hierarchy…</MonoLabel>
                        </Box>
                      ) : epics.length === 0 ? (
                        <Typography sx={{ py: 2, fontSize: 12.5, color: 'text.secondary' }}>
                          No epics found yet.
                        </Typography>
                      ) : (
                        <Box sx={{ borderTop: '1px solid', borderColor: 'divider' }}>
                          {epics.map((epic) => renderTreeNode(epic, 0))}
                        </Box>
                      )}
                      <Typography
                        sx={{
                          mt: 2,
                          pt: 1.25,
                          borderTop: '1px dashed',
                          borderColor: 'divider',
                          fontFamily: fonts.mono,
                          fontSize: 7.5,
                          letterSpacing: '0.07em',
                          textTransform: 'uppercase',
                          lineHeight: 1.7,
                          color: 'text.disabled',
                        }}
                      >
                        Epic → Feature → User story. Selecting a story fetches its full packet.
                      </Typography>
                    </Box>

                    <Box sx={{ p: { xs: 2, md: 2.75 }, minWidth: 0 }}>
                      {isLoadingDesign ? (
                        <Box sx={{ py: 3 }}>
                          <MonoLabel>Fetching story design…</MonoLabel>
                        </Box>
                      ) : !storyDesign ? (
                        <EmptyState
                          code="No story attached"
                          title="Open a story from the tree."
                          traceSeed={2}
                        >
                          Its description, acceptance criteria, discussion and extracted attachment
                          text will be assembled here — ready to become questionnaire context.
                        </EmptyState>
                      ) : (
                        <Stack spacing={2.5}>
                          <Box>
                            <Typography
                              sx={{
                                fontFamily: fonts.mono,
                                fontSize: 8,
                                letterSpacing: '0.1em',
                                textTransform: 'uppercase',
                                color: 'secondary.main',
                              }}
                            >
                              {[storyDesign.epicTitle, storyDesign.featureTitle]
                                .filter(Boolean)
                                .join(' → ') || 'Story packet'}
                            </Typography>
                            <Typography
                              sx={{
                                fontFamily: fonts.serif,
                                fontSize: { xs: 28, md: 32 },
                                lineHeight: 1.05,
                                mt: 0.75,
                                maxWidth: '28ch',
                              }}
                            >
                              {storyDesign.title}
                            </Typography>
                            <Stack
                              direction="row"
                              spacing={1}
                              sx={{ mt: 1.5, flexWrap: 'wrap', gap: 1 }}
                            >
                              <Stamp label={'Story #' + storyDesign.id} />
                              <Stamp label={storyDesign.state} />
                              <Stamp
                                label={storyDesign.source === 'demo' ? 'Demo data' : 'Live ADO'}
                                color={
                                  storyDesign.source === 'demo' ? 'warning.main' : 'success.main'
                                }
                              />
                              {attachedStory?.id === storyDesign.id ? (
                                <Stamp label="Attached" color="success.main" solid />
                              ) : null}
                            </Stack>
                          </Box>

                          {storyDesign.descriptionText ? (
                            <Box>
                              <MonoLabel>Description</MonoLabel>
                              <Typography
                                sx={{
                                  mt: 0.75,
                                  fontSize: 13,
                                  lineHeight: 1.75,
                                  color: 'text.secondary',
                                  whiteSpace: 'pre-wrap',
                                }}
                              >
                                {storyDesign.descriptionText}
                              </Typography>
                            </Box>
                          ) : null}

                          {storyDesign.acceptanceCriteriaText ? (
                            <Box>
                              <MonoLabel>Acceptance criteria</MonoLabel>
                              <Typography
                                sx={{
                                  mt: 0.75,
                                  fontSize: 13,
                                  lineHeight: 1.75,
                                  color: 'text.secondary',
                                  whiteSpace: 'pre-wrap',
                                }}
                              >
                                {storyDesign.acceptanceCriteriaText}
                              </Typography>
                            </Box>
                          ) : null}

                          <Box>
                            <MonoLabel>Discussion / {storyDesign.comments.length}</MonoLabel>
                            {storyDesign.comments.length === 0 ? (
                              <Typography
                                sx={{ mt: 0.75, fontSize: 12.5, color: 'text.secondary' }}
                              >
                                No comments on this story.
                              </Typography>
                            ) : (
                              <Box sx={{ mt: 1, borderTop: '1px solid', borderColor: 'divider' }}>
                                {storyDesign.comments.map((comment, commentIndex) => (
                                  <Stack
                                    key={commentIndex}
                                    direction="row"
                                    spacing={1.5}
                                    sx={{
                                      alignItems: 'flex-start',
                                      py: 1.5,
                                      borderBottom: '1px solid',
                                      borderColor: 'divider',
                                    }}
                                  >
                                    <Avatar
                                      sx={{
                                        width: 26,
                                        height: 26,
                                        bgcolor: 'text.primary',
                                        color: 'background.paper',
                                        fontSize: 9,
                                      }}
                                    >
                                      {getInitials(comment.author)}
                                    </Avatar>
                                    <Box sx={{ minWidth: 0 }}>
                                      <Typography sx={{ fontSize: 12, fontWeight: 600 }}>
                                        {comment.author}{' '}
                                        <Box
                                          component="span"
                                          sx={{
                                            fontFamily: fonts.mono,
                                            fontSize: 8,
                                            color: 'text.secondary',
                                          }}
                                        >
                                          {comment.createdAt}
                                        </Box>
                                      </Typography>
                                      <Typography
                                        sx={{
                                          mt: 0.35,
                                          fontSize: 12.5,
                                          lineHeight: 1.7,
                                          color: 'text.secondary',
                                          whiteSpace: 'pre-wrap',
                                        }}
                                      >
                                        {comment.text}
                                      </Typography>
                                    </Box>
                                  </Stack>
                                ))}
                              </Box>
                            )}
                          </Box>

                          <Box>
                            <MonoLabel>Attachments / {storyDesign.attachments.length}</MonoLabel>
                            {storyDesign.attachments.length === 0 ? (
                              <Typography
                                sx={{ mt: 0.75, fontSize: 12.5, color: 'text.secondary' }}
                              >
                                No files attached to this story.
                              </Typography>
                            ) : (
                              <Stack spacing={1.25} sx={{ mt: 1 }}>
                                {storyDesign.attachments.map((attachment) => (
                                  <Box
                                    key={attachment.id}
                                    sx={{
                                      p: 1.5,
                                      border: '1px solid',
                                      borderColor: 'divider',
                                      bgcolor: colors.paperDeep,
                                    }}
                                  >
                                    <Stack
                                      direction="row"
                                      spacing={1.25}
                                      sx={{ alignItems: 'flex-start' }}
                                    >
                                      <Box sx={{ pt: 0.15, flexShrink: 0 }}>
                                        {fileIcon(attachment.fileName)}
                                      </Box>
                                      <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                                        <Typography
                                          sx={{
                                            fontSize: 12,
                                            fontWeight: 600,
                                            wordBreak: 'break-word',
                                          }}
                                        >
                                          {attachment.fileName}{' '}
                                          <Box
                                            component="span"
                                            sx={{
                                              fontFamily: fonts.mono,
                                              fontSize: 8,
                                              fontWeight: 400,
                                              color: 'text.secondary',
                                            }}
                                          >
                                            {Math.max(1, Math.round(attachment.sizeBytes / 1024))}{' '}
                                            KB
                                            {attachment.truncated ? ' · truncated' : ''}
                                          </Box>
                                        </Typography>
                                        {attachment.note ? (
                                          <Typography
                                            sx={{ mt: 0.35, fontSize: 10.5, color: 'warning.main' }}
                                          >
                                            {attachment.note}
                                          </Typography>
                                        ) : null}
                                        {attachment.extractedText ? (
                                          <Box
                                            component="pre"
                                            sx={{
                                              mt: 1,
                                              p: 1.25,
                                              maxHeight: 170,
                                              overflow: 'auto',
                                              bgcolor: 'background.paper',
                                              borderLeft: '2px solid',
                                              borderLeftColor: 'primary.main',
                                              fontFamily: fonts.mono,
                                              fontSize: 10,
                                              lineHeight: 1.7,
                                              whiteSpace: 'pre-wrap',
                                              color: 'text.secondary',
                                            }}
                                          >
                                            {attachment.extractedText}
                                          </Box>
                                        ) : null}
                                      </Box>
                                    </Stack>
                                  </Box>
                                ))}
                              </Stack>
                            )}
                          </Box>

                          <Box
                            sx={{
                              pt: 2,
                              borderTop: '1px solid',
                              borderColor: 'text.primary',
                              display: 'flex',
                              alignItems: 'center',
                              gap: 2,
                              flexWrap: 'wrap',
                            }}
                          >
                            <Button
                              variant="contained"
                              color="secondary"
                              size="large"
                              startIcon={
                                isGeneratingFromStory ? (
                                  <CircularProgress size={16} color="inherit" />
                                ) : (
                                  <AutoAwesomeIcon />
                                )
                              }
                              onClick={() => void handleGenerateFromStory()}
                              disabled={isGeneratingFromStory}
                            >
                              {isGeneratingFromStory
                                ? 'Generating from story…'
                                : 'Draft questionnaire from story'}
                            </Button>
                            <MonoLabel sx={{ fontSize: 8, flexGrow: 1 }}>
                              Draft opens in the desk below for review
                            </MonoLabel>
                          </Box>
                        </Stack>
                      )}
                    </Box>
                  </Box>
                </Box>
              ) : (
                <Box>
                  {teamsError ? (
                    <Alert severity="error" sx={{ m: 2 }}>
                      {teamsError}
                    </Alert>
                  ) : null}
                  <Box
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: { xs: '1fr', lg: '0.86fr 1.14fr' },
                      alignItems: 'stretch',
                    }}
                  >
                    <Box
                      sx={{
                        borderRight: { lg: '1px solid' },
                        borderBottom: { xs: '1px solid', lg: 'none' },
                        borderColor: 'divider',
                        p: 2,
                      }}
                    >
                      <Stack
                        direction="row"
                        sx={{
                          alignItems: 'baseline',
                          justifyContent: 'space-between',
                          gap: 2,
                          mb: 1.25,
                        }}
                      >
                        <MonoLabel>Recent scheduled meetings</MonoLabel>
                        <MonoLabel>
                          {isLoadingMeetings ? '…' : meetings.length + ' found'}
                        </MonoLabel>
                      </Stack>
                      {isLoadingMeetings ? (
                        <Box sx={{ py: 2 }}>
                          <MonoLabel>Loading meetings…</MonoLabel>
                        </Box>
                      ) : meetings.length === 0 ? (
                        <Typography sx={{ py: 2, fontSize: 12.5, color: 'text.secondary' }}>
                          No recent Teams meetings found.
                        </Typography>
                      ) : (
                        <Box sx={{ borderTop: '1px solid', borderColor: 'divider' }}>
                          {meetings.map((meeting) => {
                            const parts = meetingDateParts(meeting.startDateTime)
                            const isSelected = selectedMeetingId === meeting.id
                            return (
                              <Box
                                key={meeting.id}
                                component="button"
                                type="button"
                                onClick={() => void selectMeeting(meeting.id)}
                                aria-current={isSelected ? 'true' : undefined}
                                sx={{
                                  all: 'unset',
                                  boxSizing: 'border-box',
                                  width: '100%',
                                  cursor: 'pointer',
                                  display: 'grid',
                                  gridTemplateColumns: '46px 1fr auto',
                                  gap: 1.25,
                                  alignItems: 'center',
                                  px: 1.5,
                                  py: 1.4,
                                  borderBottom: '1px solid',
                                  borderColor: 'divider',
                                  bgcolor: isSelected ? 'text.primary' : 'transparent',
                                  color: isSelected ? 'background.paper' : 'text.primary',
                                  transition: 'background-color 120ms ease',
                                  '&:hover': {
                                    bgcolor: isSelected ? 'text.primary' : colors.paperDeep,
                                  },
                                  '&:focus-visible': {
                                    outline: '2px solid',
                                    outlineColor: 'primary.main',
                                    outlineOffset: -2,
                                  },
                                }}
                              >
                                <Box
                                  sx={{
                                    textAlign: 'center',
                                    borderRight: '1px solid',
                                    borderColor: isSelected ? 'rgba(251,247,237,0.24)' : 'divider',
                                    pr: 1.25,
                                  }}
                                >
                                  <Typography
                                    sx={{
                                      fontFamily: fonts.serif,
                                      fontSize: 24,
                                      lineHeight: 0.9,
                                    }}
                                  >
                                    {parts.day}
                                  </Typography>
                                  <MonoLabel
                                    sx={{
                                      fontSize: 7,
                                      display: 'block',
                                      mt: 0.3,
                                      color: isSelected
                                        ? 'rgba(251,247,237,0.5)'
                                        : 'text.secondary',
                                    }}
                                  >
                                    {parts.month}
                                  </MonoLabel>
                                </Box>
                                <Box sx={{ minWidth: 0 }}>
                                  <Typography
                                    sx={{
                                      fontSize: 12.5,
                                      fontWeight: 600,
                                      lineHeight: 1.35,
                                      display: '-webkit-box',
                                      WebkitLineClamp: 2,
                                      WebkitBoxOrient: 'vertical',
                                      overflow: 'hidden',
                                    }}
                                  >
                                    {meeting.subject}
                                  </Typography>
                                  <Typography
                                    sx={{
                                      mt: 0.45,
                                      fontFamily: fonts.mono,
                                      fontSize: 7.5,
                                      letterSpacing: '0.04em',
                                      color: isSelected
                                        ? 'rgba(251,247,237,0.5)'
                                        : 'text.secondary',
                                      overflow: 'hidden',
                                      textOverflow: 'ellipsis',
                                      whiteSpace: 'nowrap',
                                    }}
                                  >
                                    {parts.time}
                                    {meeting.organizerDisplayName
                                      ? ' · ' + meeting.organizerDisplayName
                                      : ''}
                                  </Typography>
                                </Box>
                                <Stamp
                                  label={
                                    meeting.insightsStatus === 'available'
                                      ? 'Ready'
                                      : meeting.insightsStatus === 'pending'
                                        ? 'Pending'
                                        : 'Fetch'
                                  }
                                  color={
                                    isSelected
                                      ? colors.bone
                                      : meeting.insightsStatus === 'available'
                                        ? colors.green
                                        : meeting.insightsStatus === 'pending'
                                          ? colors.ochre
                                          : colors.muted
                                  }
                                />
                              </Box>
                            )
                          })}
                        </Box>
                      )}
                      <Typography
                        sx={{
                          mt: 2,
                          pt: 1.25,
                          borderTop: '1px dashed',
                          borderColor: 'divider',
                          fontFamily: fonts.mono,
                          fontSize: 7.5,
                          letterSpacing: '0.07em',
                          textTransform: 'uppercase',
                          lineHeight: 1.7,
                          color: 'text.disabled',
                        }}
                      >
                        Scheduled meetings only. Channel meetings are unsupported by the insights
                        API.
                      </Typography>
                    </Box>

                    <Box sx={{ p: { xs: 2, md: 2.75 }, minWidth: 0 }}>
                      {isLoadingInsights ? (
                        <Box sx={{ py: 3 }}>
                          <MonoLabel>Fetching facilitator summary…</MonoLabel>
                        </Box>
                      ) : !selectedMeeting ? (
                        <EmptyState
                          code="No meeting selected"
                          title="A summary, not a transcript."
                          traceSeed={9}
                        >
                          Choose a recent scheduled meeting on the left. Only the facilitator notes
                          and action items are pulled — never chat, recordings or documents.
                        </EmptyState>
                      ) : !meetingInsights ? (
                        <Stack spacing={2} sx={{ py: 2, alignItems: 'flex-start' }}>
                          <MonoLabel color="secondary.main">Meeting selected</MonoLabel>
                          <Typography
                            sx={{ fontFamily: fonts.serif, fontSize: 30, lineHeight: 1.05 }}
                          >
                            {selectedMeeting.subject}
                          </Typography>
                          <MonoLabel>
                            {meetingDateParts(selectedMeeting.startDateTime).time}
                            {selectedMeeting.organizerDisplayName
                              ? ' · ' + selectedMeeting.organizerDisplayName
                              : ''}
                          </MonoLabel>
                          <Button
                            variant="outlined"
                            startIcon={<RefreshIcon />}
                            onClick={() => void selectMeeting(selectedMeeting.id)}
                          >
                            Fetch facilitator summary
                          </Button>
                        </Stack>
                      ) : !meetingInsights.insightsAvailable ? (
                        <Stack spacing={2} sx={{ py: 2 }}>
                          <MonoLabel color="warning.main">Summary pending</MonoLabel>
                          <Typography
                            sx={{
                              fontFamily: fonts.serif,
                              fontSize: { xs: 32, md: 38 },
                              lineHeight: 1.02,
                              maxWidth: '16ch',
                            }}
                          >
                            Not in the room yet.
                          </Typography>
                          <Typography
                            sx={{
                              fontSize: 13,
                              lineHeight: 1.75,
                              color: 'text.secondary',
                              maxWidth: '54ch',
                            }}
                          >
                            Microsoft publishes facilitator insights after the meeting ends — often
                            within minutes, sometimes up to about four hours — and only when
                            transcription or recording was on. Check again later.
                          </Typography>
                          <Button
                            variant="outlined"
                            startIcon={<RefreshIcon />}
                            onClick={() => void selectMeeting(selectedMeeting.id)}
                            sx={{ alignSelf: 'flex-start' }}
                          >
                            Check again
                          </Button>
                        </Stack>
                      ) : (
                        <Stack spacing={2.5}>
                          <Box>
                            <Stack
                              direction="row"
                              sx={{
                                justifyContent: 'space-between',
                                alignItems: 'flex-start',
                                gap: 2,
                              }}
                            >
                              <Box sx={{ minWidth: 0 }}>
                                <MonoLabel color="secondary.main">Facilitator summary</MonoLabel>
                                <Typography
                                  sx={{
                                    fontFamily: fonts.serif,
                                    fontSize: { xs: 28, md: 32 },
                                    lineHeight: 1.03,
                                    mt: 0.75,
                                    maxWidth: '26ch',
                                  }}
                                >
                                  {meetingInsights.meeting.subject}
                                </Typography>
                              </Box>
                              <Box
                                sx={{
                                  border: '1px solid',
                                  borderColor: 'divider',
                                  px: 1.5,
                                  py: 1,
                                  textAlign: 'center',
                                  flexShrink: 0,
                                }}
                              >
                                <Typography
                                  sx={{ fontFamily: fonts.serif, fontSize: 28, lineHeight: 0.9 }}
                                >
                                  {meetingInsights.notes.length}
                                </Typography>
                                <MonoLabel sx={{ fontSize: 7 }}>Notes</MonoLabel>
                              </Box>
                            </Stack>
                            <Stack
                              direction="row"
                              spacing={1}
                              sx={{ mt: 1.5, flexWrap: 'wrap', gap: 1 }}
                            >
                              <Stamp label={meetingInsights.actionItems.length + ' action items'} />
                              <Stamp
                                label={
                                  meetingInsights.source === 'demo'
                                    ? 'Demo data'
                                    : 'Live from Graph'
                                }
                                color={
                                  meetingInsights.source === 'demo'
                                    ? 'warning.main'
                                    : 'success.main'
                                }
                              />
                              {attachedMeeting?.id === meetingInsights.meeting.id ? (
                                <Stamp label="Attached" color="success.main" solid />
                              ) : null}
                            </Stack>
                          </Box>

                          <Box>
                            {meetingInsights.notes.map((note, noteIndex) => (
                              <Box
                                key={noteIndex}
                                sx={{
                                  display: 'grid',
                                  gridTemplateColumns: { xs: '26px 1fr', sm: '40px 1fr' },
                                  gap: { xs: 1.5, sm: 2 },
                                  py: 2,
                                  borderTop: '1px solid',
                                  borderColor: 'divider',
                                }}
                              >
                                <Typography
                                  sx={{
                                    fontFamily: fonts.serif,
                                    fontSize: 26,
                                    lineHeight: 1,
                                    color: 'secondary.main',
                                  }}
                                >
                                  {pad(noteIndex + 1)}
                                </Typography>
                                <Box>
                                  <Typography
                                    sx={{ fontSize: 13.5, fontWeight: 600, lineHeight: 1.45 }}
                                  >
                                    {note.title}
                                  </Typography>
                                  <Typography
                                    sx={{
                                      mt: 0.5,
                                      fontSize: 12.5,
                                      lineHeight: 1.7,
                                      color: 'text.secondary',
                                      whiteSpace: 'pre-wrap',
                                    }}
                                  >
                                    {note.text}
                                  </Typography>
                                  {note.subpoints.length > 0 ? (
                                    <Box
                                      sx={{
                                        mt: 1.25,
                                        pl: 1.5,
                                        borderLeft: '1px solid',
                                        borderColor: 'divider',
                                      }}
                                    >
                                      {note.subpoints.map((subpoint, subIndex) => (
                                        <Typography
                                          key={subIndex}
                                          sx={{
                                            fontSize: 11.5,
                                            lineHeight: 1.65,
                                            color: 'text.secondary',
                                            '& + &': { mt: 0.5 },
                                          }}
                                        >
                                          <Box
                                            component="span"
                                            sx={{
                                              fontFamily: fonts.mono,
                                              fontSize: 7.5,
                                              letterSpacing: '0.06em',
                                              textTransform: 'uppercase',
                                              color: 'text.disabled',
                                              mr: 0.75,
                                            }}
                                          >
                                            {subpoint.title}
                                          </Box>
                                          {subpoint.text}
                                        </Typography>
                                      ))}
                                    </Box>
                                  ) : null}
                                </Box>
                              </Box>
                            ))}
                          </Box>

                          {meetingInsights.actionItems.length > 0 ? (
                            <Box>
                              <MonoLabel>
                                Action items / {meetingInsights.actionItems.length}
                              </MonoLabel>
                              <Box
                                sx={{
                                  mt: 1,
                                  border: '1px solid',
                                  borderColor: 'divider',
                                }}
                              >
                                {meetingInsights.actionItems.map((item, itemIndex) => (
                                  <Box
                                    key={itemIndex}
                                    sx={{
                                      display: 'grid',
                                      gridTemplateColumns: '20px 1fr auto',
                                      gap: 1.25,
                                      alignItems: 'flex-start',
                                      px: 1.5,
                                      py: 1.25,
                                      borderTop: itemIndex === 0 ? 'none' : '1px solid',
                                      borderColor: 'divider',
                                    }}
                                  >
                                    <AssignmentIcon
                                      sx={{ fontSize: 15, color: 'secondary.main', mt: 0.15 }}
                                    />
                                    <Box sx={{ minWidth: 0 }}>
                                      <Typography
                                        sx={{ fontSize: 12.5, fontWeight: 600, lineHeight: 1.4 }}
                                      >
                                        {item.title}
                                      </Typography>
                                      <Typography
                                        sx={{
                                          mt: 0.25,
                                          fontSize: 11.5,
                                          lineHeight: 1.65,
                                          color: 'text.secondary',
                                        }}
                                      >
                                        {item.text}
                                      </Typography>
                                    </Box>
                                    {item.ownerDisplayName ? (
                                      <Stamp label={item.ownerDisplayName} />
                                    ) : null}
                                  </Box>
                                ))}
                              </Box>
                            </Box>
                          ) : null}

                          <Stack
                            direction="row"
                            spacing={1.5}
                            sx={{
                              alignItems: 'center',
                              flexWrap: 'wrap',
                              pt: 2,
                              borderTop: '1px solid',
                              borderColor: 'text.primary',
                            }}
                          >
                            <Button
                              variant="contained"
                              color="secondary"
                              size="large"
                              startIcon={
                                isGeneratingFromMeeting ? (
                                  <CircularProgress size={16} color="inherit" />
                                ) : (
                                  <AutoAwesomeIcon />
                                )
                              }
                              onClick={() => void handleGenerateFromMeeting()}
                              disabled={isGeneratingFromMeeting}
                            >
                              {isGeneratingFromMeeting
                                ? 'Generating from meeting…'
                                : 'Draft questionnaire from summary'}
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
                                Open recap
                              </Button>
                            ) : null}
                          </Stack>
                        </Stack>
                      )}
                    </Box>
                  </Box>
                </Box>
              )}
            </Panel>
          </Box>

          <Box>
            <SectionHeading
              index="03"
              eyebrow="Drafting desk"
              title="Build the sheet"
              note="AI drafts only; you review every line"
              aside={attachedContext}
            />
            <Panel ticks sx={{ mt: 3 }}>
              <Box
                sx={{
                  p: { xs: 2.5, md: 3.5 },
                  bgcolor: colors.ochreSoft,
                  borderBottom: '1px solid',
                  borderColor: 'divider',
                }}
              >
                <Stack
                  direction="row"
                  sx={{ justifyContent: 'space-between', alignItems: 'flex-start', gap: 2 }}
                >
                  <Box>
                    <MonoLabel color="secondary.main">AI prompt slip</MonoLabel>
                    <Typography
                      sx={{
                        fontFamily: fonts.serif,
                        fontSize: { xs: 26, md: 30 },
                        lineHeight: 1.03,
                        mt: 0.75,
                      }}
                    >
                      Draft from a process brief.
                    </Typography>
                  </Box>
                  <MonoLabel
                    sx={{
                      display: { xs: 'none', sm: 'inline-block' },
                      fontSize: 8,
                      maxWidth: 170,
                      textAlign: 'right',
                    }}
                  >
                    OpenRouter / called server-side
                  </MonoLabel>
                </Stack>
                <Box
                  sx={{
                    mt: 2.5,
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', md: '0.62fr 1.38fr auto' },
                    gap: 1.5,
                    alignItems: 'stretch',
                  }}
                >
                  <TextField
                    label="Process title"
                    size="small"
                    value={processTitle}
                    onChange={(event) => setProcessTitle(event.target.value)}
                    placeholder="e.g. Laptop onboarding for new joiners"
                  />
                  <TextField
                    label="What happens, where it hurts"
                    size="small"
                    value={processContext}
                    onChange={(event) => setProcessContext(event.target.value)}
                    placeholder="Who does the work, the steps, systems used, exceptions…"
                    multiline
                    minRows={1}
                    maxRows={3}
                  />
                  <Button
                    variant="contained"
                    color="secondary"
                    startIcon={
                      isGeneratingAi ? (
                        <CircularProgress size={16} color="inherit" />
                      ) : (
                        <AutoAwesomeIcon />
                      )
                    }
                    onClick={() => void handleGenerateAiDraft()}
                    disabled={isGeneratingAi}
                    sx={{ minHeight: 40, whiteSpace: 'nowrap' }}
                  >
                    {isGeneratingAi ? 'Drafting…' : 'Generate draft'}
                  </Button>
                </Box>
                <Typography
                  sx={{
                    mt: 1.25,
                    fontFamily: fonts.mono,
                    fontSize: 8,
                    letterSpacing: '0.04em',
                    lineHeight: 1.7,
                    textTransform: 'uppercase',
                    color: 'text.secondary',
                  }}
                >
                  AI drafts six questions into the desk below. Review and edit every line — nothing
                  publishes automatically.
                </Typography>
                {generateError ? (
                  <Alert severity="error" sx={{ mt: 1.5 }}>
                    {generateError}
                  </Alert>
                ) : null}
                {generateSuccess ? (
                  <Alert severity="success" sx={{ mt: 1.5 }}>
                    {generateSuccess}
                  </Alert>
                ) : null}
              </Box>

              <Box component="form" onSubmit={handleCreate} sx={{ p: { xs: 2.5, md: 3.5 } }}>
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', md: '1.35fr 0.65fr' },
                    gap: 2,
                  }}
                >
                  <TextField
                    label="Questionnaire title"
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    placeholder="e.g. Field-service visit process discovery"
                    required
                  />
                  <FormControl fullWidth>
                    <InputLabel id="assessment-status-label">Visibility</InputLabel>
                    <Select
                      labelId="assessment-status-label"
                      label="Visibility"
                      value={status}
                      onChange={(event) => setStatus(event.target.value as AssessmentStatus)}
                    >
                      <MenuItem value="published">Published — SMEs can answer</MenuItem>
                      <MenuItem value="draft">Draft — only you can see it</MenuItem>
                    </Select>
                  </FormControl>
                </Box>
                <TextField
                  label="Description shown to SMEs"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  multiline
                  minRows={3}
                  fullWidth
                  sx={{ mt: 2 }}
                  required
                />

                <Box
                  sx={{
                    mt: 3.5,
                    pt: 1.5,
                    borderTop: '1px solid',
                    borderColor: 'text.primary',
                    display: 'flex',
                    alignItems: 'baseline',
                    justifyContent: 'space-between',
                    gap: 2,
                  }}
                >
                  <MonoLabel>Questions / {questions.length}</MonoLabel>
                  <MonoLabel sx={{ fontSize: 8 }}>Keep it to about five minutes</MonoLabel>
                </Box>

                {questions.map((question, index) => (
                  <Box
                    key={index}
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: { xs: '1fr', md: '42px 190px minmax(0,1fr) 34px' },
                      gap: { xs: 1.5, md: 2 },
                      py: 2.5,
                      borderBottom: '1px solid',
                      borderColor: 'divider',
                      alignItems: 'start',
                    }}
                  >
                    <Box
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                      }}
                    >
                      <Typography
                        sx={{
                          fontFamily: fonts.serif,
                          fontSize: 26,
                          lineHeight: 1,
                          color: 'secondary.main',
                        }}
                      >
                        {pad(index + 1)}
                      </Typography>
                      <IconButton
                        aria-label="Remove question"
                        size="small"
                        sx={{ display: { xs: 'inline-flex', md: 'none' } }}
                        onClick={() => {
                          if (questions.length > 1) {
                            setQuestions((current) =>
                              current.filter((_, questionIndex) => questionIndex !== index),
                            )
                          }
                        }}
                      >
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </Box>
                    <FormControl fullWidth size="small">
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
                        <MenuItem value="mcq">MCQ / choose one</MenuItem>
                        <MenuItem value="statement">Statement / 1—5</MenuItem>
                      </Select>
                    </FormControl>
                    <Stack spacing={1.25}>
                      <TextField
                        label="Question text"
                        size="small"
                        value={question.text}
                        onChange={(event) => updateQuestion(index, { text: event.target.value })}
                        placeholder="Ask about one thing at a time"
                        required
                      />
                      {question.type === 'mcq' ? (
                        <TextField
                          label="Options, comma-separated"
                          size="small"
                          value={question.optionsText}
                          onChange={(event) =>
                            updateQuestion(index, { optionsText: event.target.value })
                          }
                          placeholder="Option A, Option B, Option C"
                          required
                        />
                      ) : (
                        <Typography
                          sx={{
                            fontFamily: fonts.mono,
                            fontSize: 8,
                            letterSpacing: '0.05em',
                            textTransform: 'uppercase',
                            color: 'text.disabled',
                          }}
                        >
                          Rated 1 strongly disagree → 5 strongly agree
                        </Typography>
                      )}
                    </Stack>
                    <Box
                      sx={{
                        display: { xs: 'none', md: 'flex' },
                        justifyContent: 'flex-end',
                      }}
                    >
                      {questions.length > 1 ? (
                        <IconButton
                          aria-label="Remove question"
                          size="small"
                          onClick={() =>
                            setQuestions((current) =>
                              current.filter((_, questionIndex) => questionIndex !== index),
                            )
                          }
                        >
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      ) : null}
                    </Box>
                  </Box>
                ))}

                <Button
                  variant="outlined"
                  startIcon={<AddIcon />}
                  onClick={() => setQuestions((current) => [...current, { ...emptyQuestion }])}
                  sx={{ mt: 2, borderStyle: 'dashed' }}
                >
                  Add question
                </Button>

                <Box
                  sx={{
                    mt: 3.5,
                    pt: 2.5,
                    borderTop: '1px solid',
                    borderColor: 'text.primary',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 2,
                    flexWrap: 'wrap',
                  }}
                >
                  <Box>
                    <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', gap: 1 }}>
                      {attachedStory ? (
                        <Stamp
                          label={'Story #' + attachedStory.id + ' attached'}
                          color="success.main"
                        />
                      ) : null}
                      {attachedMeeting ? (
                        <Stamp label="Meeting attached" color="success.main" />
                      ) : null}
                      {!attachedStory && !attachedMeeting ? (
                        <MonoLabel>No source attached</MonoLabel>
                      ) : null}
                    </Stack>
                    <Typography
                      sx={{ mt: 0.75, fontSize: 11, lineHeight: 1.6, color: 'text.secondary' }}
                    >
                      Source links travel with the questionnaire for traceability.
                    </Typography>
                  </Box>
                  <Button
                    type="submit"
                    variant="contained"
                    startIcon={<ChecklistIcon />}
                    size="large"
                  >
                    {status === 'published' ? 'Create & publish' : 'Save draft'}
                  </Button>
                </Box>
              </Box>

              <Box
                sx={{
                  px: { xs: 2.5, md: 3.5 },
                  py: 1.5,
                  borderTop: '1px solid',
                  borderColor: 'divider',
                  bgcolor: colors.paperDeep,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 2,
                  flexWrap: 'wrap',
                }}
              >
                <Stack
                  direction="row"
                  spacing={1.25}
                  sx={{ alignItems: 'center', minWidth: 0, flexWrap: 'wrap' }}
                >
                  <Box
                    sx={{
                      width: 5,
                      height: 5,
                      bgcolor: aiError ? 'error.main' : aiReply ? 'success.main' : 'text.disabled',
                      flexShrink: 0,
                    }}
                  />
                  <MonoLabel sx={{ fontSize: 8 }}>AI link / server-side</MonoLabel>
                  {aiReply ? (
                    <Typography
                      noWrap
                      sx={{
                        fontFamily: fonts.mono,
                        fontSize: 8.5,
                        color: 'text.secondary',
                        maxWidth: { xs: 220, md: 460 },
                      }}
                    >
                      {aiReply}
                    </Typography>
                  ) : null}
                  {aiError ? (
                    <Typography
                      noWrap
                      sx={{
                        fontFamily: fonts.mono,
                        fontSize: 8.5,
                        color: 'error.main',
                        maxWidth: { xs: 220, md: 460 },
                      }}
                    >
                      {aiError}
                    </Typography>
                  ) : null}
                </Stack>
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<AutoAwesomeIcon />}
                  onClick={() => void handleAiPing()}
                  disabled={isPingingAi}
                >
                  {isPingingAi ? 'Pinging…' : 'Ping AI'}
                </Button>
              </Box>
            </Panel>
          </Box>
        </Stack>
      </Box>

      <PageFooter note="FDE workspace. Private interviews become a segmented signal — never a seniority ranking." />
    </Box>
  )
}
