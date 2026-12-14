import LogoutIcon from '@mui/icons-material/Logout'
import { AppBar, Avatar, Box, IconButton, Stack, Toolbar, Typography } from '@mui/material'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { colors, fonts } from '../theme'
import { MonoLabel, SignalMark } from './ui'

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
}

export function AppHeader() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  if (!user) return null

  return (
    <AppBar
      position="sticky"
      elevation={0}
      sx={{
        bgcolor: 'text.primary',
        backgroundImage: 'none',
        color: colors.bone,
        borderBottom: '1px solid rgba(241,235,221,0.16)',
      }}
    >
      <Box aria-hidden sx={{ display: 'flex', height: 3 }}>
        <Box sx={{ width: '34%', bgcolor: colors.cobalt }} />
        <Box sx={{ width: '9%', bgcolor: colors.vermilion }} />
        <Box sx={{ width: '4%', bgcolor: colors.ochre }} />
        <Box sx={{ flexGrow: 1, bgcolor: colors.ink }} />
      </Box>
      <Toolbar
        disableGutters
        sx={{
          maxWidth: 1280,
          width: '100%',
          mx: 'auto',
          px: { xs: 2.5, md: 5 },
          gap: 2,
        }}
      >
        <Stack
          direction="row"
          spacing={1.5}
          sx={{ alignItems: 'center', flexGrow: 1, minWidth: 0 }}
        >
          <SignalMark size={34} />
          <Box sx={{ minWidth: 0 }}>
            <Typography
              sx={{
                fontFamily: fonts.serif,
                fontSize: 25,
                lineHeight: 0.95,
                letterSpacing: '-0.02em',
                color: colors.bone,
              }}
            >
              Expert
              <Box component="span" sx={{ fontStyle: 'italic', color: colors.cobaltBright }}>
                Signal
              </Box>
            </Typography>
            <MonoLabel
              sx={{ color: 'rgba(241,235,221,0.46)', fontSize: 8, letterSpacing: '0.2em' }}
            >
              Field research instrument
            </MonoLabel>
          </Box>

          <Box
            aria-hidden
            sx={{
              display: { xs: 'none', lg: 'block' },
              width: '1px',
              height: 30,
              bgcolor: 'rgba(241,235,221,0.2)',
              ml: 1.5,
            }}
          />
          <Stack spacing={0.2} sx={{ display: { xs: 'none', lg: 'flex' }, ml: 1 }}>
            <MonoLabel sx={{ color: 'rgba(241,235,221,0.72)', fontSize: 9 }}>
              Station / {user.role === 'fde' ? 'FDE 01' : 'SME 02'}
            </MonoLabel>
            <Typography
              variant="caption"
              sx={{ color: 'rgba(241,235,221,0.42)', fontFamily: fonts.mono, fontSize: 9 }}
            >
              {user.role === 'fde'
                ? 'Private interviews, segmented signal'
                : 'Your answers, nobody else’s'}
            </Typography>
          </Stack>
        </Stack>

        <Stack direction="row" spacing={{ xs: 1.25, sm: 1.75 }} sx={{ alignItems: 'center' }}>
          <Box
            sx={{
              display: { xs: 'none', sm: 'block' },
              px: 1,
              py: 0.45,
              border: '1px solid rgba(241,235,221,0.28)',
            }}
          >
            <MonoLabel sx={{ color: 'rgba(241,235,221,0.72)', fontSize: 8.5 }}>
              {user.role}
            </MonoLabel>
          </Box>
          <Stack spacing={0.15} sx={{ display: { xs: 'none', md: 'flex' }, textAlign: 'right' }}>
            <Typography
              sx={{ fontSize: 12.5, fontWeight: 600, lineHeight: 1.2, color: colors.bone }}
            >
              {user.name}
            </Typography>
            <MonoLabel
              sx={{ color: 'rgba(241,235,221,0.44)', fontSize: 8.5, letterSpacing: '0.1em' }}
            >
              {user.title}
            </MonoLabel>
          </Stack>
          <Avatar
            sx={{
              width: 34,
              height: 34,
              bgcolor: colors.vermilion,
              color: colors.paper,
              fontSize: 11,
              border: '1px solid rgba(241,235,221,0.25)',
            }}
          >
            {getInitials(user.name)}
          </Avatar>
          <Box aria-hidden sx={{ width: '1px', height: 24, bgcolor: 'rgba(241,235,221,0.18)' }} />
          <IconButton
            aria-label="Log out"
            onClick={() => {
              logout()
              navigate('/login', { replace: true })
            }}
            sx={{
              color: 'rgba(241,235,221,0.7)',
              border: '1px solid transparent',
              '&:hover': {
                color: colors.bone,
                backgroundColor: 'transparent',
                borderColor: 'rgba(241,235,221,0.32)',
              },
            }}
          >
            <LogoutIcon fontSize="small" />
          </IconButton>
        </Stack>
      </Toolbar>
    </AppBar>
  )
}
