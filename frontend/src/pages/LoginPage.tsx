import ArrowForwardIcon from '@mui/icons-material/ArrowForward'
import EngineeringIcon from '@mui/icons-material/Engineering'
import LockIcon from '@mui/icons-material/Lock'
import MailIcon from '@mui/icons-material/Mail'
import PsychologyIcon from '@mui/icons-material/Psychology'
import SensorsIcon from '@mui/icons-material/Sensors'
import {
  Alert,
  Box,
  Button,
  InputAdornment,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { dashboardPathForRole } from '../lib/api'
import type { Role } from '../types'

const demoCredentials: Record<Role, { email: string; password: string }> = {
  fde: { email: 'fde@demo.local', password: 'Fde@123' },
  sme: { email: 'sme@demo.local', password: 'Sme@123' },
}

const methodSteps = [
  {
    title: 'Capture privately',
    description: 'Five minutes, one SME at a time. No group call, and no senior voice in the room.',
  },
  {
    title: 'Keep the context',
    description:
      'Years of experience and AI familiarity travel with every answer, so no view is just a vote.',
  },
  {
    title: "Compare, don't average",
    description:
      'Agreement becomes the process. Disagreement becomes the next question worth asking.',
  },
]

const ringSizes = [340, 520, 720, 940]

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
            '. Please use the ' +
            (loggedInUser.role === 'fde' ? 'FDE' : 'SME') +
            ' login.',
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
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', md: '1.08fr 0.92fr' },
        minHeight: '100vh',
      }}
    >
      <Box
        sx={{
          position: 'relative',
          overflow: 'hidden',
          bgcolor: 'primary.dark',
          color: 'primary.contrastText',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          px: { xs: 4, md: 10 },
          py: { xs: 7, md: 10 },
        }}
      >
        {ringSizes.map((size) => (
          <Box
            key={size}
            sx={{
              position: 'absolute',
              width: size,
              height: size,
              borderRadius: '50%',
              border: '1px solid rgba(247, 243, 234, 0.13)',
              top: '50%',
              left: '-8%',
              transform: 'translateY(-50%)',
              pointerEvents: 'none',
            }}
          />
        ))}
        <Box sx={{ position: 'relative', maxWidth: 560 }}>
          <Stack direction="row" spacing={1.25} sx={{ mb: 5, alignItems: 'center' }}>
            <Stack
              sx={{
                alignItems: 'center',
                justifyContent: 'center',
                width: 40,
                height: 40,
                borderRadius: 2,
                bgcolor: 'secondary.main',
                color: '#fff',
              }}
            >
              <SensorsIcon />
            </Stack>
            <Stack spacing={0}>
              <Typography
                variant="subtitle1"
                sx={{ fontWeight: 750, letterSpacing: '-0.02em', lineHeight: 1.2 }}
              >
                ExpertSignal
              </Typography>
              <Typography variant="caption" sx={{ color: 'rgba(247, 243, 234, 0.65)' }}>
                A field research instrument
              </Typography>
            </Stack>
          </Stack>

          <Typography
            variant="h1"
            sx={{ fontSize: { xs: 42, md: 60 }, lineHeight: 1.05, fontWeight: 540, mb: 3 }}
          >
            The same process,{' '}
            <Typography
              component="span"
              variant="inherit"
              sx={{ fontStyle: 'italic', color: 'secondary.light' }}
            >
              honestly
            </Typography>{' '}
            described.
          </Typography>
          <Typography
            sx={{
              color: 'rgba(247, 243, 234, 0.74)',
              fontSize: 17,
              lineHeight: 1.7,
              maxWidth: '52ch',
            }}
          >
            SMEs answer privately and independently instead of being talked over on a group call.
            FDEs then see where experts genuinely agree — and where different experience leads to
            different realities.
          </Typography>

          <Stack spacing={0} sx={{ mt: 6 }}>
            {methodSteps.map((step, index) => (
              <Stack
                key={step.title}
                direction="row"
                spacing={2.5}
                sx={{
                  py: 2.5,
                  borderTop: '1px solid rgba(247, 243, 234, 0.18)',
                  ...(index === methodSteps.length - 1
                    ? { borderBottom: '1px solid rgba(247, 243, 234, 0.18)' }
                    : {}),
                }}
              >
                <Typography
                  sx={{
                    fontFamily: 'ui-monospace, monospace',
                    fontSize: 13,
                    color: 'secondary.light',
                    pt: 0.4,
                  }}
                >
                  0{index + 1}
                </Typography>
                <Box>
                  <Typography sx={{ fontWeight: 650, mb: 0.4 }}>{step.title}</Typography>
                  <Typography
                    variant="body2"
                    sx={{ color: 'rgba(247, 243, 234, 0.68)', lineHeight: 1.6 }}
                  >
                    {step.description}
                  </Typography>
                </Box>
              </Stack>
            ))}
          </Stack>
        </Box>
      </Box>

      <Box
        component="main"
        sx={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          px: { xs: 3, md: 8 },
          py: { xs: 6, md: 8 },
          bgcolor: 'background.default',
        }}
      >
        <Box sx={{ width: 'min(400px, 100%)', mx: 'auto' }}>
          <Typography variant="h2" sx={{ fontSize: 34, fontWeight: 540, mb: 1 }}>
            Sign in
          </Typography>
          <Typography color="text.secondary" sx={{ mb: 3.5 }}>
            FDE and SME accounts are separate. Choose your portal to continue.
          </Typography>

          <ToggleButtonGroup
            exclusive
            fullWidth
            value={portal}
            onChange={(_event, nextPortal: Role | null) => {
              if (nextPortal) selectPortal(nextPortal)
            }}
            aria-label="Portal"
            sx={{ mb: 3 }}
          >
            <ToggleButton value="fde" sx={{ py: 1.4, gap: 1, textTransform: 'none' }}>
              <EngineeringIcon fontSize="small" />
              <Box sx={{ textAlign: 'left' }}>
                <Typography variant="body2" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
                  FDE
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Requirement gathering
                </Typography>
              </Box>
            </ToggleButton>
            <ToggleButton value="sme" sx={{ py: 1.4, gap: 1, textTransform: 'none' }}>
              <PsychologyIcon fontSize="small" />
              <Box sx={{ textAlign: 'left' }}>
                <Typography variant="body2" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
                  SME
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Subject matter expert
                </Typography>
              </Box>
            </ToggleButton>
          </ToggleButtonGroup>

          <Box component="form" onSubmit={handleSubmit} sx={{ display: 'grid', gap: 2 }}>
            <TextField
              label="Email"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <MailIcon fontSize="small" />
                    </InputAdornment>
                  ),
                },
              }}
            />
            <TextField
              label="Password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <LockIcon fontSize="small" />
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
              sx={{ py: 1.4 }}
            >
              {isSubmitting
                ? 'Signing in…'
                : 'Sign in to ' + (portal === 'fde' ? 'FDE portal' : 'SME portal')}
            </Button>
          </Box>

          <Typography
            variant="body2"
            color="text.secondary"
            sx={{
              mt: 3,
              pt: 2.5,
              borderTop: '1px solid',
              borderColor: 'divider',
              lineHeight: 1.65,
            }}
          >
            Iteration 1 demo account is pre-filled above. Real sign-up and password reset arrive in
            a later iteration.
          </Typography>
        </Box>
      </Box>
    </Box>
  )
}
