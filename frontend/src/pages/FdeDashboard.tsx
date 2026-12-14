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
        gap: 0.2,
        borderBottom: '2px solid',
        borderColor: active ? colors.spruce : 'transparent',
        bgcolor: active ? colors.spruceSoft : 'transparent',
        color: active ? colors.spruceDeep : 'text.primary',
        transition: 'background-color 120ms ease, border-color 120ms ease',
        '&:hover': { bgcolor: active ? colors.spruceSoft : colors.surfaceTint },
        '&:focus-visible': {
          outline: '2px solid',
          outlineColor: colors.spruceBright,
          outlineOffset: -2,
        },
      }}
    >
      <Typography sx={{ fontSize: 13, fontWeight: 600, lineHeight: 1.35 }}>{label}</Typography>
      <Typography
        sx={{
          fontSize: 10.5,
          lineHeight: 1.4,
          color: active ? colors.spruceDark : 'text.secondary',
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
            width: 20,
            height: 20,
            display: 'grid',
            placeItems: 'center',
            borderRadius: '4px',
            bgcolor: colors.spruceSoft,
            color: colors.spruceDark,
            fontFamily: fonts.mono,
            fontSize: 9,
            fontWeight: 500,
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
            width: 20,
            height: 20,
            display: 'grid',
            placeItems: 'center',
            borderRadius: '4px',
            border: '1px solid',
            borderColor: '#cbe5e9',
            color: colors.spruce,
            fontFamily: fonts.mono,
            fontSize: 9,
            fontWeight: 500,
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
            gridTemplateColumns: '16px 20px 1fr auto',
            gap: 1,
            alignItems: 'center',
            pl: 1 + depth * 1.5,
            pr: 1,
            py: 0.85,
            borderRadius: '4px',
            bgcolor: isSelected ? colors.spruceSoft : 'transparent',
            color: isSelected ? colors.spruceDeep : 'text.primary',
            boxShadow: isSelected ? 'inset 2px 0 0 ' + colors.spruce : 'none',
            transition: 'background-color 120ms ease',
            '&:hover': { bgcolor: isSelected ? colors.spruceSoft : colors.surfaceTint },
            '&:focus-visible': {
              outline: '2px solid',
              outlineColor: colors.spruceBright,
              outlineOffset: -2,
            },
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', color: 'text.secondary' }}>
            {node.children.length > 0 ? (
              expanded ? (
                <ExpandMoreIcon sx={{ fontSize: 16 }} />
              ) : (
                <ChevronRightIcon sx={{ fontSize: 16 }} />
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
                color: 'inherit',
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
                mt: 0.2,
                fontSize: 10.5,
                lineHeight: 1.4,
                color: isSelected ? colors.spruceDark : 'text.secondary',
              }}
            >
              {node.workItemType} · #{node.id} · {node.state}
            </Typography>
          </Box>
          {isStory && attachedStory?.id === node.id ? (
            <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: 'success.main' }} />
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
        sx={{ maxWidth: 1280, mx: 'auto', px: { xs: 2.5, md: 5 }, py: { xs: 4, md: 5 } }}
      >
        <Stack
          direction="row"
          sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 2 }}
        >
          <MonoLabel color="primary.main">FDE · Requirement gathering</MonoLabel>
          <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
            <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: colors.success }} />
            <MonoLabel sx={{ fontSize: 10 }}>Private channel on</MonoLabel>
          </Stack>
        </Stack>

        <Box
          sx={{
            mt: 2,
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', lg: '1.18fr 0.82fr' },
            gap: { xs: 3.5, lg: 4.5 },
            alignItems: 'stretch',
          }}
        >
          <Box>
            <Typography
              component="h1"
              sx={{
                fontSize: { xs: 34, sm: 40, md: 44 },
                fontWeight: 300,
                lineHeight: 1.1,
                letterSpacing: '-0.03em',
                maxWidth: '18ch',
                color: colors.ink,
              }}
            >
              Ask everyone.
              <br />
              <Box component="span" sx={{ color: 'primary.main' }}>
                Anchor no one.
              </Box>
            </Typography>
            <Typography
              sx={{
                mt: 2,
                maxWidth: '60ch',
                fontSize: { xs: 14.5, md: 15.5 },
                lineHeight: 1.75,
                color: 'text.secondary',
              }}
            >
              Run each expert’s interview privately — five minutes, one voice, no seniority in the
              room. Then read the signal: where your experts converge, where experience splits them,
              and what to ask next.
            </Typography>
            <Stack direction="row" spacing={1} sx={{ mt: 2, flexWrap: 'wrap', gap: 1 }}>
              <Stamp label="Private · one voice" />
              <Stamp label="Segmented by experience" />
              <Stamp label="Never scored by seniority" />
            </Stack>
          </Box>

          <Panel sx={{ p: { xs: 2.25, md: 2.5 } }}>
            <Stack
              direction="row"
              sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 2 }}
            >
              <Typography sx={{ fontSize: 14, fontWeight: 600, color: colors.ink }}>
                Workspace ledger
              </Typography>
              <MonoLabel sx={{ fontSize: 9.5 }}>Live summary</MonoLabel>
            </Stack>
            <Box
              sx={{
                mt: 2,
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: 1.25,
              }}
            >
              {stats.map((stat) => (
                <Box
                  key={stat.label}
                  sx={{
                    p: 1.5,
                    borderRadius: '6px',
                    bgcolor: colors.surfaceSubtle,
                    border: '1px solid',
                    borderColor: colors.borderSoft,
                  }}
                >
                  <Typography
                    sx={{
                      fontSize: 26,
                      fontWeight: 600,
                      lineHeight: 1,
                      color: colors.ink,
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {stat.value}
                  </Typography>
                  <MonoLabel sx={{ display: 'block', mt: 0.75, fontSize: 9.5 }}>
                    {stat.label}
                  </MonoLabel>
                  <Typography sx={{ mt: 0.15, fontSize: 11.5, color: 'text.secondary' }}>
                    {stat.note}
                  </Typography>
                </Box>
              ))}
            </Box>
          </Panel>
        </Box>

        {error ? (
          <Alert severity="error" sx={{ mt: 3 }}>
            {error}
          </Alert>
        ) : null}

        <Stack spacing={{ xs: 5, md: 7 }} sx={{ mt: { xs: 5, md: 6 } }}>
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
                mt: 2.5,
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', lg: '0.8fr 1.2fr' },
                gap: { xs: 3, lg: 3.5 },
                alignItems: 'start',
              }}
            >
              <Panel>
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
                  <Typography sx={{ fontSize: 14, fontWeight: 600 }}>All questionnaires</Typography>
                  <MonoLabel sx={{ fontSize: 9.5 }}>
                    {isLoading ? '…' : assessments.length + ' total'}
                  </MonoLabel>
                </Box>
                {isLoading ? (
                  <Box sx={{ px: 2.25, py: 4 }}>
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
                            px: 2.25,
                            py: 1.5,
                            borderBottom: '1px solid',
                            borderColor: 'divider',
                            bgcolor: selected ? colors.spruceSoft : 'transparent',
                            boxShadow: selected ? 'inset 3px 0 0 ' + colors.spruce : 'none',
                            transition: 'background-color 120ms ease',
                            '&:hover': {
                              bgcolor: selected ? colors.spruceSoft : colors.surfaceTint,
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
                              fontSize: 10.5,
                              color: selected ? colors.spruceDark : 'text.secondary',
                            }}
                          >
                            {pad(index + 1)}
                          </Typography>
                          <Box sx={{ minWidth: 0 }}>
                            <Typography
                              sx={{
                                fontSize: 13.5,
                                fontWeight: selected ? 600 : 500,
                                lineHeight: 1.35,
                                color: selected ? colors.spruceDeep : colors.ink,
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {assessment.title}
                            </Typography>
                            <Typography
                              sx={{
                                mt: 0.4,
                                fontSize: 11.5,
                                color: selected ? colors.spruceDark : 'text.secondary',
                              }}
                            >
                              {assessment.questionCount} questions · {assessment.submissionCount}{' '}
                              responses
                            </Typography>
                          </Box>
                          <Stamp
                            label={assessment.status === 'published' ? 'Published' : 'Draft'}
                            color={
                              assessment.status === 'published' ? 'success.main' : 'text.secondary'
                            }
                            solid={selected && assessment.status === 'published'}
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
                        p: { xs: 2.25, md: 3 },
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
                            fontSize: { xs: 21, md: 24 },
                            fontWeight: 500,
                            lineHeight: 1.25,
                            letterSpacing: '-0.01em',
                            mt: 0.75,
                            maxWidth: '28ch',
                            color: colors.ink,
                          }}
                        >
                          {summary.assessment.title}
                        </Typography>
                        <Typography
                          sx={{
                            mt: 0.75,
                            fontSize: 12.5,
                            lineHeight: 1.7,
                            color: 'text.secondary',
                            maxWidth: '60ch',
                          }}
                        >
                          {summary.assessment.description}
                        </Typography>
                      </Box>
                      <Box sx={{ textAlign: 'right', minWidth: 72 }}>
                        <Typography
                          sx={{
                            fontSize: { xs: 32, md: 38 },
                            fontWeight: 600,
                            lineHeight: 1,
                            color: colors.ink,
                            fontVariantNumeric: 'tabular-nums',
                          }}
                        >
                          {summary.totalSubmissions}
                        </Typography>
                        <MonoLabel sx={{ display: 'block', mt: 0.5, fontSize: 9.5 }}>
                          Responses
                        </MonoLabel>
                        <Box sx={{ mt: 0.75 }}>
                          <Stamp
                            label={
                              summary.assessment.status === 'published' ? 'Published' : 'Draft'
                            }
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
                        px: { xs: 2.25, md: 3 },
                        py: 1.5,
                        bgcolor: colors.surfaceSubtle,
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
                          fontSize: 12,
                          lineHeight: 1.55,
                          color: 'text.secondary',
                        }}
                      >
                        Overall distribution stays visible. Segments compare groups; no combined
                        score is calculated.
                      </Typography>
                    </Box>

                    <Box sx={{ px: { xs: 2.25, md: 3 }, pb: { xs: 2.5, md: 3 } }}>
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
                              py: 2.75,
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
                                <MonoLabel sx={{ fontSize: 9.5 }}>
                                  Q{pad(questionIndex + 1)} ·{' '}
                                  {item.question.type === 'mcq'
                                    ? 'Multiple choice'
                                    : 'Statement 1–5'}
                                </MonoLabel>
                                <Typography
                                  sx={{
                                    mt: 0.5,
                                    fontSize: { xs: 14.5, md: 15 },
                                    fontWeight: 600,
                                    lineHeight: 1.5,
                                    maxWidth: '46ch',
                                    color: colors.ink,
                                  }}
                                >
                                  {item.question.text}
                                </Typography>
                                <Stack
                                  direction="row"
                                  spacing={2}
                                  sx={{ mt: 1, display: { xs: 'flex', sm: 'none' } }}
                                >
                                  <MonoLabel sx={{ fontSize: 9 }}>N {item.total}</MonoLabel>
                                  {item.average !== null ? (
                                    <MonoLabel sx={{ fontSize: 9 }}>Avg {item.average}</MonoLabel>
                                  ) : null}
                                  {item.agreePercent !== null ? (
                                    <MonoLabel sx={{ fontSize: 9 }}>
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
                                <Box sx={{ display: 'grid', gap: 0.75 }}>
                                  {item.distribution.map((entry) => (
                                    <Box
                                      key={entry.label}
                                      sx={{
                                        display: 'grid',
                                        gridTemplateColumns: {
                                          xs: '1fr auto',
                                          sm: '240px 1fr 32px',
                                        },
                                        gridTemplateRows: { xs: 'auto auto', sm: 'auto' },
                                        columnGap: 1.25,
                                        rowGap: 0.5,
                                        alignItems: 'center',
                                      }}
                                    >
                                      <Typography
                                        title={entry.label}
                                        sx={{
                                          gridColumn: { xs: '1', sm: '1' },
                                          gridRow: '1',
                                          fontFamily: fonts.mono,
                                          fontSize: 10.5,
                                          lineHeight: 1.45,
                                          color: 'text.secondary',
                                        }}
                                      >
                                        {entry.label}
                                      </Typography>
                                      <Box
                                        sx={{
                                          gridColumn: { xs: '1 / -1', sm: '2' },
                                          gridRow: { xs: '2', sm: '1' },
                                          height: 6,
                                          borderRadius: '3px',
                                          bgcolor: '#eef1f2',
                                          overflow: 'hidden',
                                        }}
                                      >
                                        <Box
                                          sx={{
                                            height: '100%',
                                            borderRadius: '3px',
                                            width: Math.round((entry.count / maxCount) * 100) + '%',
                                            minWidth: entry.count > 0 ? 3 : 0,
                                            bgcolor: 'primary.main',
                                          }}
                                        />
                                      </Box>
                                      <Typography
                                        sx={{
                                          gridColumn: { xs: '2', sm: '3' },
                                          gridRow: '1',
                                          textAlign: 'right',
                                          fontFamily: fonts.mono,
                                          fontSize: 11,
                                          color: colors.ink,
                                          fontVariantNumeric: 'tabular-nums',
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
                              <Box sx={{ mt: 2.5 }}>
                                <MonoLabel sx={{ fontSize: 9.5 }}>
                                  {segmentView === 'experience'
                                    ? 'By years of experience'
                                    : 'By AI familiarity'}
                                </MonoLabel>
                                <Box
                                  sx={{
                                    mt: 1.25,
                                    display: 'grid',
                                    gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                                    gap: 1.5,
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
                                          border: '1px solid',
                                          borderColor: 'divider',
                                          borderRadius: '6px',
                                          bgcolor: colors.surfaceSubtle,
                                          p: 1.5,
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
                                          <Typography
                                            sx={{
                                              fontSize: 10.5,
                                              color: 'text.secondary',
                                              textAlign: 'right',
                                            }}
                                          >
                                            {segment.total} resp · avg{' '}
                                            {segment.average !== null ? segment.average : '—'} ·{' '}
                                            {segment.agreePercent !== null
                                              ? segment.agreePercent + '%'
                                              : '—'}{' '}
                                            agree
                                          </Typography>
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
                                                  gridTemplateColumns: '1fr auto',
                                                  columnGap: 1,
                                                  rowGap: 0.35,
                                                  alignItems: 'center',
                                                }}
                                              >
                                                <Typography
                                                  title={entry.label}
                                                  sx={{
                                                    fontFamily: fonts.mono,
                                                    fontSize: 9.5,
                                                    lineHeight: 1.4,
                                                    color: 'text.secondary',
                                                  }}
                                                >
                                                  {entry.label}
                                                </Typography>
                                                <Typography
                                                  sx={{
                                                    textAlign: 'right',
                                                    fontFamily: fonts.mono,
                                                    fontSize: 9.5,
                                                    color: 'text.secondary',
                                                  }}
                                                >
                                                  {entry.count}
                                                </Typography>
                                                <Box
                                                  sx={{
                                                    gridColumn: '1 / -1',
                                                    height: 4,
                                                    borderRadius: '2px',
                                                    bgcolor: '#e7eaed',
                                                    overflow: 'hidden',
                                                  }}
                                                >
                                                  <Box
                                                    sx={{
                                                      height: '100%',
                                                      borderRadius: '2px',
                                                      width:
                                                        Math.round((entry.count / segMax) * 100) +
                                                        '%',
                                                      minWidth: entry.count > 0 ? 2 : 0,
                                                      bgcolor: 'primary.main',
                                                    }}
                                                  />
                                                </Box>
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
            <Panel ticks sx={{ mt: 2.5 }}>
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'stretch',
                  justifyContent: 'space-between',
                  borderBottom: '1px solid',
                  borderColor: 'divider',
                  flexWrap: 'wrap',
                }}
              >
                <Stack direction="row" sx={{ alignItems: 'stretch' }}>
                  <SourceTab
                    active={sourceTab === 'ado'}
                    label="Azure DevOps"
                    meta={'Boards · ' + (adoSource === 'demo' ? 'demo' : 'live')}
                    onClick={() => setSourceTab('ado')}
                  />
                  <SourceTab
                    active={sourceTab === 'teams'}
                    label="Microsoft Teams"
                    meta={'Meetings · ' + (teamsSource === 'demo' ? 'demo' : 'live')}
                    onClick={() => setSourceTab('teams')}
                  />
                </Stack>
                <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', px: 2, py: 1 }}>
                  <Box
                    sx={{
                      width: 6,
                      height: 6,
                      borderRadius: '50%',
                      bgcolor:
                        (sourceTab === 'ado' ? adoSource : teamsSource) === 'demo'
                          ? 'warning.main'
                          : 'success.main',
                    }}
                  />
                  <MonoLabel sx={{ fontSize: 9 }}>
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
                      gridTemplateColumns: { xs: '1fr', lg: '0.82fr 1.18fr' },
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
                        <Typography sx={{ fontSize: 13, fontWeight: 600 }}>
                          Work item hierarchy
                        </Typography>
                        <MonoLabel sx={{ fontSize: 9 }}>
                          {isLoadingAdo ? '…' : epics.length + ' epics'}
                        </MonoLabel>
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
                        <Box sx={{ display: 'grid', gap: 0.25 }}>
                          {epics.map((epic) => renderTreeNode(epic, 0))}
                        </Box>
                      )}
                      <Typography
                        sx={{
                          mt: 2,
                          pt: 1.5,
                          borderTop: '1px solid',
                          borderColor: 'divider',
                          fontSize: 11.5,
                          lineHeight: 1.65,
                          color: 'text.secondary',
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
                            <MonoLabel color="primary.main" sx={{ fontSize: 9.5 }}>
                              {[storyDesign.epicTitle, storyDesign.featureTitle]
                                .filter(Boolean)
                                .join(' → ') || 'Story packet'}
                            </MonoLabel>
                            <Typography
                              sx={{
                                fontSize: { xs: 19, md: 21 },
                                fontWeight: 500,
                                lineHeight: 1.3,
                                letterSpacing: '-0.01em',
                                mt: 0.5,
                                maxWidth: '30ch',
                                color: colors.ink,
                              }}
                            >
                              {storyDesign.title}
                            </Typography>
                            <Stack
                              direction="row"
                              spacing={1}
                              sx={{ mt: 1.25, flexWrap: 'wrap', gap: 1 }}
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
                              <MonoLabel sx={{ fontSize: 9.5 }}>Description</MonoLabel>
                              <Typography
                                sx={{
                                  mt: 0.5,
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
                              <MonoLabel sx={{ fontSize: 9.5 }}>Acceptance criteria</MonoLabel>
                              <Typography
                                sx={{
                                  mt: 0.5,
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
                            <MonoLabel sx={{ fontSize: 9.5 }}>
                              Discussion / {storyDesign.comments.length}
                            </MonoLabel>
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
                                    spacing={1.25}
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
                                        bgcolor: colors.spruceSoft,
                                        color: colors.spruceDeep,
                                        fontSize: 9,
                                        fontWeight: 600,
                                      }}
                                    >
                                      {getInitials(comment.author)}
                                    </Avatar>
                                    <Box sx={{ minWidth: 0 }}>
                                      <Typography sx={{ fontSize: 12, fontWeight: 600 }}>
                                        {comment.author}{' '}
                                        <Box
                                          component="span"
                                          sx={{ fontSize: 10.5, color: 'text.secondary' }}
                                        >
                                          {comment.createdAt}
                                        </Box>
                                      </Typography>
                                      <Typography
                                        sx={{
                                          mt: 0.3,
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
                            <MonoLabel sx={{ fontSize: 9.5 }}>
                              Attachments / {storyDesign.attachments.length}
                            </MonoLabel>
                            {storyDesign.attachments.length === 0 ? (
                              <Typography
                                sx={{ mt: 0.75, fontSize: 12.5, color: 'text.secondary' }}
                              >
                                No files attached to this story.
                              </Typography>
                            ) : (
                              <Stack spacing={1} sx={{ mt: 1 }}>
                                {storyDesign.attachments.map((attachment) => (
                                  <Box
                                    key={attachment.id}
                                    sx={{
                                      p: 1.5,
                                      border: '1px solid',
                                      borderColor: 'divider',
                                      borderRadius: '6px',
                                      bgcolor: colors.surfaceSubtle,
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
                                              fontSize: 10.5,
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
                                            sx={{ mt: 0.35, fontSize: 11, color: 'warning.main' }}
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
                                              bgcolor: '#ffffff',
                                              border: '1px solid',
                                              borderColor: 'divider',
                                              borderRadius: '4px',
                                              fontFamily: fonts.mono,
                                              fontSize: 10.5,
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
                              borderColor: 'divider',
                              display: 'flex',
                              alignItems: 'center',
                              gap: 2,
                              flexWrap: 'wrap',
                            }}
                          >
                            <Button
                              variant="contained"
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
                            <Typography sx={{ fontSize: 11.5, color: 'text.secondary' }}>
                              Draft opens in the desk below for review
                            </Typography>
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
                      gridTemplateColumns: { xs: '1fr', lg: '0.82fr 1.18fr' },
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
                        <Typography sx={{ fontSize: 13, fontWeight: 600 }}>
                          Recent scheduled meetings
                        </Typography>
                        <MonoLabel sx={{ fontSize: 9 }}>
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
                        <Stack spacing={0.5}>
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
                                  px: 1.25,
                                  py: 1.25,
                                  borderRadius: '6px',
                                  bgcolor: isSelected ? colors.spruceSoft : 'transparent',
                                  boxShadow: isSelected ? 'inset 2px 0 0 ' + colors.spruce : 'none',
                                  transition: 'background-color 120ms ease',
                                  '&:hover': {
                                    bgcolor: isSelected ? colors.spruceSoft : colors.surfaceTint,
                                  },
                                  '&:focus-visible': {
                                    outline: '2px solid',
                                    outlineColor: colors.spruceBright,
                                    outlineOffset: -2,
                                  },
                                }}
                              >
                                <Box
                                  sx={{
                                    textAlign: 'center',
                                    borderRight: '1px solid',
                                    borderColor: isSelected ? '#cbe5e9' : 'divider',
                                    pr: 1.25,
                                  }}
                                >
                                  <Typography
                                    sx={{
                                      fontSize: 19,
                                      fontWeight: 600,
                                      lineHeight: 1,
                                      color: isSelected ? colors.spruceDeep : colors.ink,
                                      fontVariantNumeric: 'tabular-nums',
                                    }}
                                  >
                                    {parts.day}
                                  </Typography>
                                  <Typography
                                    sx={{
                                      fontSize: 9.5,
                                      fontWeight: 600,
                                      letterSpacing: '0.04em',
                                      mt: 0.3,
                                      color: isSelected ? colors.spruceDark : 'text.secondary',
                                    }}
                                  >
                                    {parts.month}
                                  </Typography>
                                </Box>
                                <Box sx={{ minWidth: 0 }}>
                                  <Typography
                                    sx={{
                                      fontSize: 12.5,
                                      fontWeight: 600,
                                      lineHeight: 1.35,
                                      color: isSelected ? colors.spruceDeep : colors.ink,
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
                                      mt: 0.3,
                                      fontSize: 10.5,
                                      color: isSelected ? colors.spruceDark : 'text.secondary',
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
                                    meeting.insightsStatus === 'available'
                                      ? 'success.main'
                                      : meeting.insightsStatus === 'pending'
                                        ? 'warning.main'
                                        : undefined
                                  }
                                />
                              </Box>
                            )
                          })}
                        </Stack>
                      )}
                      <Typography
                        sx={{
                          mt: 2,
                          pt: 1.5,
                          borderTop: '1px solid',
                          borderColor: 'divider',
                          fontSize: 11.5,
                          lineHeight: 1.65,
                          color: 'text.secondary',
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
                          <MonoLabel color="primary.main">Meeting selected</MonoLabel>
                          <Typography
                            sx={{
                              fontSize: 20,
                              fontWeight: 500,
                              lineHeight: 1.3,
                              maxWidth: '30ch',
                              color: colors.ink,
                            }}
                          >
                            {selectedMeeting.subject}
                          </Typography>
                          <Typography sx={{ fontSize: 12.5, color: 'text.secondary' }}>
                            {meetingDateParts(selectedMeeting.startDateTime).time}
                            {selectedMeeting.organizerDisplayName
                              ? ' · ' + selectedMeeting.organizerDisplayName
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
                        <Stack spacing={2} sx={{ py: 2, alignItems: 'flex-start' }}>
                          <MonoLabel color="warning.main">Summary pending</MonoLabel>
                          <Typography
                            sx={{
                              fontSize: { xs: 22, md: 26 },
                              fontWeight: 500,
                              lineHeight: 1.25,
                              maxWidth: '22ch',
                              color: colors.ink,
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
                                <MonoLabel color="primary.main">Facilitator summary</MonoLabel>
                                <Typography
                                  sx={{
                                    fontSize: { xs: 19, md: 21 },
                                    fontWeight: 500,
                                    lineHeight: 1.3,
                                    letterSpacing: '-0.01em',
                                    mt: 0.5,
                                    maxWidth: '30ch',
                                    color: colors.ink,
                                  }}
                                >
                                  {meetingInsights.meeting.subject}
                                </Typography>
                              </Box>
                              <Box
                                sx={{
                                  border: '1px solid',
                                  borderColor: 'divider',
                                  borderRadius: '6px',
                                  bgcolor: colors.surfaceSubtle,
                                  px: 1.5,
                                  py: 1,
                                  textAlign: 'center',
                                  flexShrink: 0,
                                }}
                              >
                                <Typography
                                  sx={{
                                    fontSize: 22,
                                    fontWeight: 600,
                                    lineHeight: 1,
                                    fontVariantNumeric: 'tabular-nums',
                                  }}
                                >
                                  {meetingInsights.notes.length}
                                </Typography>
                                <MonoLabel sx={{ fontSize: 8.5 }}>Notes</MonoLabel>
                              </Box>
                            </Stack>
                            <Stack
                              direction="row"
                              spacing={1}
                              sx={{ mt: 1.25, flexWrap: 'wrap', gap: 1 }}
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
                                  gridTemplateColumns: { xs: '26px 1fr', sm: '34px 1fr' },
                                  gap: { xs: 1.5, sm: 2 },
                                  py: 2,
                                  borderTop: '1px solid',
                                  borderColor: 'divider',
                                }}
                              >
                                <Box
                                  aria-hidden
                                  sx={{
                                    width: 24,
                                    height: 24,
                                    display: 'grid',
                                    placeItems: 'center',
                                    borderRadius: '4px',
                                    bgcolor: colors.spruceSoft,
                                    color: colors.spruceDark,
                                    fontFamily: fonts.mono,
                                    fontSize: 10,
                                  }}
                                >
                                  {pad(noteIndex + 1)}
                                </Box>
                                <Box>
                                  <Typography
                                    sx={{ fontSize: 13.5, fontWeight: 600, lineHeight: 1.45 }}
                                  >
                                    {note.title}
                                  </Typography>
                                  <Typography
                                    sx={{
                                      mt: 0.4,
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
                                        mt: 1,
                                        pl: 1.5,
                                        borderLeft: '2px solid',
                                        borderColor: colors.borderSoft,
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
                                              fontSize: 10.5,
                                              fontWeight: 600,
                                              color: 'text.secondary',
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
                              <MonoLabel sx={{ fontSize: 9.5 }}>
                                Action items / {meetingInsights.actionItems.length}
                              </MonoLabel>
                              <Box
                                sx={{
                                  mt: 1,
                                  border: '1px solid',
                                  borderColor: 'divider',
                                  borderRadius: '6px',
                                  overflow: 'hidden',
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
                                      sx={{ fontSize: 15, color: 'primary.main', mt: 0.15 }}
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
                              borderColor: 'divider',
                            }}
                          >
                            <Button
                              variant="contained"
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
            <Panel ticks sx={{ mt: 2.5 }}>
              <Box
                sx={{
                  p: { xs: 2.25, md: 3 },
                  background:
                    'linear-gradient(120deg, rgba(255,107,87,0.07) 0%, rgba(142,207,217,0.16) 100%)',
                  borderBottom: '1px solid',
                  borderColor: 'divider',
                }}
              >
                <Stack
                  direction="row"
                  sx={{ justifyContent: 'space-between', alignItems: 'flex-start', gap: 2 }}
                >
                  <Box>
                    <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
                      <AutoAwesomeIcon sx={{ fontSize: 15, color: 'secondary.main' }} />
                      <MonoLabel color="secondary.main" sx={{ fontSize: 9.5 }}>
                        AI prompt
                      </MonoLabel>
                    </Stack>
                    <Typography
                      sx={{
                        fontSize: { xs: 19, md: 21 },
                        fontWeight: 500,
                        lineHeight: 1.3,
                        mt: 0.5,
                        color: colors.ink,
                      }}
                    >
                      Draft from a process brief.
                    </Typography>
                  </Box>
                  <Typography
                    sx={{
                      display: { xs: 'none', sm: 'block' },
                      fontSize: 11,
                      lineHeight: 1.5,
                      color: 'text.secondary',
                      maxWidth: 180,
                      textAlign: 'right',
                    }}
                  >
                    OpenRouter · called server-side
                  </Typography>
                </Stack>
                <Box
                  sx={{
                    mt: 2,
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', md: '0.7fr 1.3fr auto' },
                    gap: 1.5,
                    alignItems: 'stretch',
                  }}
                >
                  <TextField
                    label="Process title"
                    value={processTitle}
                    onChange={(event) => setProcessTitle(event.target.value)}
                    placeholder="e.g. Laptop onboarding for new joiners"
                  />
                  <TextField
                    label="What happens, where it hurts"
                    value={processContext}
                    onChange={(event) => setProcessContext(event.target.value)}
                    placeholder="Who does the work, the steps, systems used, exceptions…"
                    multiline
                    minRows={1}
                    maxRows={3}
                  />
                  <Button
                    variant="contained"
                    startIcon={
                      isGeneratingAi ? (
                        <CircularProgress size={16} color="inherit" />
                      ) : (
                        <AutoAwesomeIcon />
                      )
                    }
                    onClick={() => void handleGenerateAiDraft()}
                    disabled={isGeneratingAi}
                    sx={{ minHeight: 48, whiteSpace: 'nowrap' }}
                  >
                    {isGeneratingAi ? 'Drafting…' : 'Generate draft'}
                  </Button>
                </Box>
                <Typography
                  sx={{
                    mt: 1.25,
                    fontSize: 11.5,
                    lineHeight: 1.6,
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

              <Box component="form" onSubmit={handleCreate} sx={{ p: { xs: 2.25, md: 3 } }}>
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
                    mt: 3,
                    mb: 0.5,
                    pt: 2,
                    borderTop: '1px solid',
                    borderColor: 'divider',
                    display: 'flex',
                    alignItems: 'baseline',
                    justifyContent: 'space-between',
                    gap: 2,
                  }}
                >
                  <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                    <Typography sx={{ fontSize: 14, fontWeight: 600 }}>Questions</Typography>
                    <Stamp label={String(questions.length)} />
                  </Stack>
                  <Typography sx={{ fontSize: 11.5, color: 'text.secondary' }}>
                    Keep it to about five minutes
                  </Typography>
                </Box>

                {questions.map((question, index) => (
                  <Box
                    key={index}
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: { xs: '1fr', md: '32px 180px minmax(0,1fr) 34px' },
                      gap: { xs: 1.5, md: 2 },
                      py: 2.25,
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
                      <Box
                        aria-hidden
                        sx={{
                          width: 28,
                          height: 28,
                          display: 'grid',
                          placeItems: 'center',
                          borderRadius: '4px',
                          bgcolor: colors.surfaceSubtle,
                          border: '1px solid',
                          borderColor: colors.borderSoft,
                          fontFamily: fonts.mono,
                          fontSize: 10.5,
                          color: 'text.secondary',
                        }}
                      >
                        {pad(index + 1)}
                      </Box>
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
                        <MenuItem value="mcq">MCQ / choose one</MenuItem>
                        <MenuItem value="statement">Statement / 1–5</MenuItem>
                      </Select>
                    </FormControl>
                    <Stack spacing={1.25}>
                      <TextField
                        label="Question text"
                        value={question.text}
                        onChange={(event) => updateQuestion(index, { text: event.target.value })}
                        placeholder="Ask about one thing at a time"
                        required
                      />
                      {question.type === 'mcq' ? (
                        <TextField
                          label="Options, comma-separated"
                          value={question.optionsText}
                          onChange={(event) =>
                            updateQuestion(index, { optionsText: event.target.value })
                          }
                          placeholder="Option A, Option B, Option C"
                          required
                        />
                      ) : (
                        <Typography sx={{ fontSize: 11.5, color: 'text.secondary' }}>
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
                    mt: 3,
                    pt: 2.5,
                    borderTop: '1px solid',
                    borderColor: 'divider',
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
                        <Stamp label="No source attached" />
                      ) : null}
                    </Stack>
                    <Typography
                      sx={{ mt: 0.75, fontSize: 11.5, lineHeight: 1.6, color: 'text.secondary' }}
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
                  px: { xs: 2.25, md: 3 },
                  py: 1.5,
                  borderTop: '1px solid',
                  borderColor: 'divider',
                  bgcolor: colors.surfaceSubtle,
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
                      width: 6,
                      height: 6,
                      borderRadius: '50%',
                      bgcolor: aiError ? 'error.main' : aiReply ? 'success.main' : 'text.disabled',
                      flexShrink: 0,
                    }}
                  />
                  <MonoLabel sx={{ fontSize: 9 }}>AI link · server-side</MonoLabel>
                  {aiReply ? (
                    <Typography
                      noWrap
                      sx={{
                        fontFamily: fonts.mono,
                        fontSize: 10.5,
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
                        fontSize: 10.5,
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
