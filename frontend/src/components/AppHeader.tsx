import LogoutIcon from '@mui/icons-material/Logout'
import SensorsIcon from '@mui/icons-material/Sensors'
import { AppBar, Avatar, Button, Chip, Stack, Toolbar, Typography } from '@mui/material'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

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
        bgcolor: 'background.paper',
        borderBottom: '1px solid',
        borderColor: 'divider',
        color: 'text.primary',
      }}
    >
      <Toolbar sx={{ maxWidth: 1200, width: '100%', mx: 'auto' }}>
        <Stack
          direction="row"
          spacing={1.5}
          sx={{ flexGrow: 1, minWidth: 0, alignItems: 'center' }}
        >
          <Stack
            sx={{
              alignItems: 'center',
              justifyContent: 'center',
              width: 38,
              height: 38,
              borderRadius: 2,
              bgcolor: 'primary.main',
              color: 'primary.contrastText',
            }}
          >
            <SensorsIcon fontSize="small" />
          </Stack>
          <Stack spacing={0} sx={{ minWidth: 0 }}>
            <Typography
              variant="subtitle1"
              sx={{ fontWeight: 750, letterSpacing: '-0.02em', lineHeight: 1.2 }}
            >
              Expert
              <Typography component="span" color="secondary.main" sx={{ fontWeight: 750 }}>
                Signal
              </Typography>
            </Typography>
            <Typography variant="caption" color="text.secondary" noWrap>
              {user.role === 'fde' ? 'FDE requirement gathering' : 'SME response portal'}
            </Typography>
          </Stack>
        </Stack>

        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
          <Avatar
            sx={{ width: 36, height: 36, bgcolor: 'secondary.main', fontSize: 14, fontWeight: 700 }}
          >
            {getInitials(user.name)}
          </Avatar>
          <Stack spacing={0} sx={{ display: { xs: 'none', sm: 'flex' } }}>
            <Typography variant="body2" sx={{ fontWeight: 650, lineHeight: 1.25 }}>
              {user.name}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {user.title}
            </Typography>
          </Stack>
          <Chip
            label={user.role}
            size="small"
            variant="outlined"
            color={user.role === 'fde' ? 'primary' : 'secondary'}
            sx={{ textTransform: 'uppercase', letterSpacing: '0.08em', fontSize: 11 }}
          />
          <Button
            color="inherit"
            startIcon={<LogoutIcon />}
            onClick={() => {
              logout()
              navigate('/login', { replace: true })
            }}
          >
            Log out
          </Button>
        </Stack>
      </Toolbar>
    </AppBar>
  )
}
