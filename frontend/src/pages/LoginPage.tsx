import ArrowForwardIcon from '@mui/icons-material/ArrowForward'
import EngineeringIcon from '@mui/icons-material/Engineering'
import LockIcon from '@mui/icons-material/Lock'
import MailIcon from '@mui/icons-material/Mail'
import PsychologyIcon from '@mui/icons-material/Psychology'
import { Alert, Box, Button, InputAdornment, Stack, TextField, Typography } from '@mui/material'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { MonoLabel, SignalMark, SignalTrace, Stamp } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { dashboardPathForRole } from '../lib/api'
import { colors, fonts } from '../theme'
import type { Role } from '../types'

const demoCredentials: Record<Role, { email: string; password: string }> = {
  fde: { email: 'fde@demo.local', password: 'Fde@123' },
  sme: { email: 'sme@demo.local', password: 'Sme@123' },
}

const methodSteps = [
  {
    title: 'Capture privately',
    description:
      'Five minutes, one expert at a time. No group call, and no senior voice anchoring the room.',
  },
  {
    title: 'Keep the context',
    description:
      'Years in the field and AI familiarity travel with every answer, so no view is just a vote.',
  },
  {
    title: 'Compare, don’t average',
    description:
      'Agreement becomes the process. Disagreement becomes the next question worth asking.',
  },
]

const portals: Record<Role, { name: string; note: string; icon: typeof EngineeringIcon }> = {
  fde: { name: 'FDE', note: 'Requirement lead', icon: EngineeringIcon },
  sme: { name: 'SME', note: 'Subject expert', icon: PsychologyIcon },
}

export function LoginPage() {
  const { user, isLoading, login, logout } = useAuth()
  const navigate = useNavigate()
  const [portal, setPortal] = useState<Role>('fde')
  const [email, setEmail] = useState(demoCredentials.fde.email)
  const [password, setPassword] = useState(demoCredentials.fde.password)
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  function selectPortal(nextPortal: Role) {
    setPortal(nextPortal)
    setEmail(demoCredentials[nextPortal].email)
    setPassword(demoCredentials[nextPortal].password)
    setError('')
  }

  if (!isLoading && user) {
    return <Navigate to={dashboardPathForRole(user.role)} replace />
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)
    try {
      const loggedInUser = await login(email.trim(), password)
      if (loggedInUser.role !== portal) {
        logout()
        setError(
          'This account is registered as ' +
            (loggedInUser.role === 'fde' ? 'an FDE' : 'an SME') +
            '. Use the ' +
            (loggedInUser.role === 'fde' ? 'FDE' : 'SME') +
            ' portal to continue.',
        )
        return
      }
      navigate(dashboardPathForRole(loggedInUser.role), { replace: true })
    } catch (loginError) {
      setError(loginError instanceof Error ? loginError.message : 'Login failed')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', lg: '1.12fr 0.88fr' },
        bgcolor: 'background.default',
      }}
    >
      <Box
        sx={{
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          px: { xs: 3, sm: 6, md: 8, xl: 10 },
          py: { xs: 4, md: 6 },
          minHeight: { xs: 'auto', lg: '100vh' },
          overflow: 'hidden',
        }}
      >
        <Stack
          direction="row"
          sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 2 }}
        >
          <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center' }}>
            <SignalMark size={36} />
            <Box>
              <Typography
                sx={{
                  fontFamily: fonts.serif,
                  fontSize: 26,
                  lineHeight: 0.9,
                  letterSpacing: '-0.02em',
                }}
              >
                Expert
                <Box component="span" sx={{ fontStyle: 'italic', color: 'primary.main' }}>
                  Signal
                </Box>
              </Typography>
              <MonoLabel sx={{ fontSize: 8, letterSpacing: '0.2em', mt: 0.25 }}>
                Field research instrument
              </MonoLabel>
            </Box>
          </Stack>
          <MonoLabel sx={{ display: { xs: 'none', sm: 'inline-block' }, fontSize: 9 }}>
            Field edition / vol. 01
          </MonoLabel>
        </Stack>

        <Box sx={{ mt: { xs: 7, md: 10 }, maxWidth: 760 }}>
          <MonoLabel color="secondary.main">Private expert interviews</MonoLabel>
          <Typography
            variant="h1"
            sx={{
              fontSize: { xs: 52, sm: 72, md: 88, xl: 96 },
              lineHeight: 0.9,
              mt: 2,
              maxWidth: '12ch',
            }}
          >
            Every expert
            <br />
            hears a{' '}
            <Box component="span" sx={{ fontStyle: 'italic', color: 'primary.main' }}>
              different
            </Box>
            <br />
            signal.
          </Typography>
          <Typography
            sx={{
              mt: 3.5,
              maxWidth: '56ch',
              fontSize: { xs: 15.5, md: 17 },
              lineHeight: 1.75,
              color: 'text.secondary',
            }}
          >
            SMEs answer privately and independently instead of being talked over on a group call.
            FDEs then read where experts genuinely agree — and where different experience leads to
            different realities.
          </Typography>

          <Box sx={{ mt: 5, maxWidth: 700 }}>
            <SignalTrace seed={11} height={52} color={colors.cobalt} />
            <Box
              sx={{
                mt: 0.75,
                pt: 1,
                borderTop: '1px solid rgba(23,26,30,0.22)',
                display: 'flex',
                justifyContent: 'space-between',
                gap: 2,
                flexWrap: 'wrap',
              }}
            >
              <MonoLabel sx={{ fontSize: 8.5 }}>01 / Capture privately</MonoLabel>
              <MonoLabel sx={{ fontSize: 8.5 }}>02 / Segment by experience</MonoLabel>
              <MonoLabel sx={{ fontSize: 8.5 }}>03 / Compare honestly</MonoLabel>
            </Box>
          </Box>

          <Box sx={{ mt: 6, borderTop: '1px solid', borderColor: 'text.primary', maxWidth: 700 }}>
            {methodSteps.map((step, index) => (
              <Box
                key={step.title}
                sx={{
                  display: 'grid',
                  gridTemplateColumns: '34px 1fr',
                  gap: { xs: 1.5, sm: 2.5 },
                  py: 2.35,
                  borderBottom: '1px solid',
                  borderColor: 'divider',
                }}
              >
                <Typography
                  sx={{
                    fontFamily: fonts.mono,
                    fontSize: 10,
                    letterSpacing: '0.06em',
                    color: 'text.secondary',
                    pt: 0.4,
                  }}
                >
                  0{index + 1}
                </Typography>
                <Box>
                  <Typography sx={{ fontWeight: 600, fontSize: 15.5, lineHeight: 1.35 }}>
                    {step.title}
                  </Typography>
                  <Typography
                    sx={{
                      mt: 0.5,
                      color: 'text.secondary',
                      fontSize: 13.5,
                      lineHeight: 1.7,
                      maxWidth: '54ch',
                    }}
                  >
                    {step.description}
                  </Typography>
                </Box>
              </Box>
            ))}
          </Box>
        </Box>

        <Box sx={{ flexGrow: 1 }} />
        <MonoLabel sx={{ mt: { xs: 6, md: 8 }, fontSize: 8.5, letterSpacing: '0.14em' }}>
          A field instrument for FDEs & SMEs · No group call required
        </MonoLabel>
      </Box>

      <Box
        component="aside"
        sx={{
          position: 'relative',
          bgcolor: 'text.primary',
          color: colors.bone,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          px: { xs: 2.5, sm: 5, md: 6 },
          py: { xs: 7, md: 8 },
          overflow: 'hidden',
        }}
      >
        <Typography
          aria-hidden
          sx={{
            position: 'absolute',
            right: { xs: -20, md: -10 },
            bottom: { xs: -70, md: -50 },
            fontFamily: fonts.serif,
            fontSize: { xs: 250, md: 340 },
            lineHeight: 0.7,
            color: 'transparent',
            WebkitTextStroke: '1px rgba(241,235,221,0.09)',
            pointerEvents: 'none',
            userSelect: 'none',
          }}
        >
          01
        </Typography>
        <MonoLabel
          sx={{
            position: 'absolute',
            top: 40,
            left: 22,
            writingMode: 'vertical-rl',
            transform: 'rotate(180deg)',
            color: 'rgba(241,235,221,0.28)',
            fontSize: 8.5,
            display: { xs: 'none', lg: 'block' },
          }}
        >
          Field station — private channel
        </MonoLabel>

        <Box sx={{ position: 'relative', width: 'min(430px, 100%)', zIndex: 1 }}>
          <Stack
            direction="row"
            sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 2 }}
          >
            <MonoLabel sx={{ color: 'rgba(241,235,221,0.5)' }}>Access / 02 portals</MonoLabel>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
              <Box sx={{ width: 6, height: 6, bgcolor: colors.vermilion }} />
              <MonoLabel sx={{ color: 'rgba(241,235,221,0.5)', fontSize: 8.5 }}>Open</MonoLabel>
            </Box>
          </Stack>
          <Typography
            sx={{
              fontFamily: fonts.serif,
              fontSize: { xs: 44, md: 52 },
              lineHeight: 0.95,
              mt: 1.5,
            }}
          >
            Sign in.
          </Typography>
          <Typography
            sx={{ color: 'rgba(241,235,221,0.58)', mt: 1.25, fontSize: 13.5, lineHeight: 1.7 }}
          >
            FDE and SME accounts are separate. Choose the portal you were issued.
          </Typography>

          <Box sx={{ position: 'relative', mt: 3.5 }}>
            <Box
              aria-hidden
              sx={{
                position: 'absolute',
                inset: 0,
                transform: 'translate(9px, 9px)',
                border: '1px solid rgba(241,235,221,0.42)',
              }}
            />
            <Box
              sx={{
                position: 'relative',
                bgcolor: colors.paper,
                color: 'text.primary',
                border: '1px solid',
                borderColor: 'text.primary',
                p: { xs: 2.25, sm: 3 },
              }}
            >
              <Stamp
                label="Demo access"
                color={colors.vermilion}
                rotate={-3}
                sx={{ position: 'absolute', top: -10, right: 14, bgcolor: colors.paper }}
              />

              <Box
                sx={{
                  mt: 0.75,
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  border: '1px solid',
                  borderColor: 'text.primary',
                }}
              >
                {(Object.keys(portals) as Role[]).map((key, index) => {
                  const item = portals[key]
                  const Icon = item.icon
                  const active = portal === key
                  return (
                    <Box
                      key={key}
                      component="button"
                      type="button"
                      aria-pressed={active}
                      onClick={() => selectPortal(key)}
                      sx={{
                        all: 'unset',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 1.1,
                        p: 1.5,
                        borderRight: index === 0 ? '1px solid' : 'none',
                        borderColor: 'text.primary',
                        bgcolor: active ? 'text.primary' : 'transparent',
                        color: active ? 'background.paper' : 'text.primary',
                        '&:hover': { bgcolor: active ? 'text.primary' : colors.paperDeep },
                        '&:focus-visible': {
                          outline: '2px solid',
                          outlineColor: 'primary.main',
                          outlineOffset: 2,
                        },
                      }}
                    >
                      <Icon sx={{ fontSize: 20 }} />
                      <Box sx={{ textAlign: 'left', minWidth: 0 }}>
                        <Typography sx={{ fontWeight: 700, fontSize: 14, lineHeight: 1.2 }}>
                          {item.name}
                        </Typography>
                        <Typography
                          sx={{
                            fontFamily: fonts.mono,
                            fontSize: 8,
                            letterSpacing: '0.08em',
                            textTransform: 'uppercase',
                            opacity: 0.58,
                            mt: 0.25,
                          }}
                        >
                          {item.note}
                        </Typography>
                      </Box>
                    </Box>
                  )
                })}
              </Box>

              <Box
                component="form"
                onSubmit={handleSubmit}
                sx={{ display: 'grid', gap: 2, mt: 2.5 }}
              >
                <TextField
                  label="Email"
                  type="email"
                  size="small"
                  autoComplete="username"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                  slotProps={{
                    input: {
                      startAdornment: (
                        <InputAdornment position="start">
                          <MailIcon sx={{ fontSize: 18, color: 'text.secondary' }} />
                        </InputAdornment>
                      ),
                    },
                  }}
                />
                <TextField
                  label="Password"
                  type="password"
                  size="small"
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  slotProps={{
                    input: {
                      startAdornment: (
                        <InputAdornment position="start">
                          <LockIcon sx={{ fontSize: 18, color: 'text.secondary' }} />
                        </InputAdornment>
                      ),
                    },
                  }}
                />
                {error ? <Alert severity="error">{error}</Alert> : null}
                <Button
                  type="submit"
                  variant="contained"
                  size="large"
                  endIcon={<ArrowForwardIcon />}
                  disabled={isSubmitting}
                  sx={{ mt: 0.5, justifyContent: 'space-between', px: 2.5 }}
                >
                  {isSubmitting
                    ? 'Signing in…'
                    : 'Enter ' + (portal === 'fde' ? 'FDE' : 'SME') + ' portal'}
                </Button>
              </Box>

              <Box
                sx={{
                  mt: 2.5,
                  pt: 1.75,
                  borderTop: '1px solid',
                  borderColor: 'divider',
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: 2,
                  flexWrap: 'wrap',
                }}
              >
                <MonoLabel sx={{ fontSize: 8.5 }}>Iteration 01 / demo credentials</MonoLabel>
                <MonoLabel sx={{ fontSize: 8.5, color: 'text.disabled' }}>
                  Scoped token session
                </MonoLabel>
              </Box>
            </Box>
          </Box>

          <Typography
            sx={{
              mt: 2.5,
              fontFamily: fonts.mono,
              fontSize: 9,
              lineHeight: 1.8,
              letterSpacing: '0.04em',
              color: 'rgba(241,235,221,0.4)',
              textTransform: 'uppercase',
            }}
          >
            Demo credentials are pre-filled. Real sign-up and password reset arrive in a later
            iteration.
          </Typography>
        </Box>
      </Box>
    </Box>
  )
}
