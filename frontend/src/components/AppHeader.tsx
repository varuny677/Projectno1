import LogoutIcon from '@mui/icons-material/Logout'
import { AppBar, Avatar, Box, IconButton, Stack, Toolbar, Typography } from '@mui/material'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { colors, fonts, shadows } from '../theme'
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
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  if (!user) return null

  return (
    <AppBar
      position="sticky"
      elevation={0}
      sx={{
        top: 0,
        bgcolor: 'transparent',
        backgroundImage: 'none',
        color: colors.ink,
        p: scrolled ? 0 : { xs: 0, md: '8px 8px 0' },
        transition: 'padding 180ms ease',
        zIndex: (theme) => theme.zIndex.appBar,
      }}
    >
      <Box
        sx={{
          bgcolor: 'rgba(255,255,255,0.96)',
          backdropFilter: 'saturate(160%) blur(10px)',
          border: '1px solid',
          borderColor: scrolled ? colors.borderSoft : '#e6eaeb',
          borderTop: 0,
          borderRadius: scrolled ? 0 : { xs: 0, md: '8px' },
          boxShadow: scrolled ? '0px 1px 2px rgba(21,25,29,0.08)' : shadows.card,
          transition: 'border-radius 180ms ease, box-shadow 180ms ease, border-color 180ms ease',
        }}
      >
        <Toolbar
          disableGutters
          sx={{
            maxWidth: 1280,
            width: '100%',
            mx: 'auto',
            px: { xs: 2, md: 3 },
            minHeight: { xs: 58, md: 64 },
            gap: { xs: 1.5, md: 2.5 },
          }}
        >
          <Stack
            direction="row"
            spacing={1.25}
            sx={{ alignItems: 'center', flexGrow: 1, minWidth: 0 }}
          >
            <SignalMark size={32} />
            <Box sx={{ minWidth: 0 }}>
              <Typography
                sx={{
                  fontSize: 18,
                  fontWeight: 600,
                  lineHeight: 1.05,
                  letterSpacing: '-0.02em',
                  color: colors.ink,
                }}
              >
                Expert<span style={{ color: colors.spruce }}>Signal</span>
              </Typography>
              <MonoLabel
                sx={{
                  display: { xs: 'none', sm: 'block' },
                  fontSize: 8.5,
                  letterSpacing: '0.12em',
                  color: 'text.secondary',
                  mt: 0.25,
                }}
              >
                Private expert research
              </MonoLabel>
            </Box>

            <Box
              aria-hidden
              sx={{
                display: { xs: 'none', lg: 'block' },
                width: '1px',
                height: 26,
                bgcolor: colors.borderSoft,
                mx: 0.5,
              }}
            />

            <Stack
              direction="row"
              spacing={1}
              sx={{ display: { xs: 'none', lg: 'flex' }, alignItems: 'center', minWidth: 0 }}
            >
              <Box
                sx={{
                  px: 1,
                  py: 0.3,
                  borderRadius: '4px',
                  bgcolor: colors.spruceSoft,
                  color: colors.spruceDark,
                  fontFamily: fonts.mono,
                  fontSize: 10.5,
                  fontWeight: 500,
                  letterSpacing: '0.04em',
                  textTransform: 'uppercase',
                  flexShrink: 0,
                }}
              >
                {user.role}
              </Box>
              <Typography noWrap sx={{ fontSize: 12.5, color: 'text.secondary', maxWidth: 320 }}>
                {user.role === 'fde'
                  ? 'Questionnaire studio and segmented signal'
                  : 'Your interview, nobody else’s answers'}
              </Typography>
            </Stack>
          </Stack>

          <Stack direction="row" spacing={{ xs: 1, sm: 1.5 }} sx={{ alignItems: 'center' }}>
            <Stack spacing={0.1} sx={{ display: { xs: 'none', md: 'flex' }, textAlign: 'right' }}>
              <Typography
                sx={{ fontSize: 13, fontWeight: 600, lineHeight: 1.2, color: colors.ink }}
              >
                {user.name}
              </Typography>
              <Typography sx={{ fontSize: 11.5, lineHeight: 1.3, color: 'text.secondary' }}>
                {user.title}
              </Typography>
            </Stack>
            <Avatar
              sx={{
                width: 34,
                height: 34,
                bgcolor: colors.spruceSoft,
                color: colors.spruceDeep,
                fontSize: 12,
                fontWeight: 600,
                border: '1px solid',
                borderColor: '#cbe5e9',
              }}
            >
              {getInitials(user.name)}
            </Avatar>
            <Box aria-hidden sx={{ width: '1px', height: 24, bgcolor: colors.borderSoft }} />
            <IconButton
              aria-label="Log out"
              onClick={() => {
                logout()
                navigate('/login', { replace: true })
              }}
              sx={{
                color: 'text.secondary',
                border: '1px solid transparent',
                '&:hover': {
                  color: colors.spruceDark,
                  bgcolor: colors.spruceSoft,
                  borderColor: '#cbe5e9',
                },
              }}
            >
              <LogoutIcon fontSize="small" />
            </IconButton>
          </Stack>
        </Toolbar>
      </Box>
    </AppBar>
  )
}
