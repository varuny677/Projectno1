import { Box, CircularProgress, Stack, Typography } from '@mui/material'
import type { SxProps, Theme } from '@mui/material/styles'
import type { ReactNode } from 'react'
import { aiGradient, colors, fonts, shadows } from '../theme'

type Sx = SxProps<Theme> | undefined

function mergeSx(base: SxProps<Theme>, sx: Sx): SxProps<Theme> {
  if (!sx) return base
  return [base, ...(Array.isArray(sx) ? sx : [sx])] as SxProps<Theme>
}

export function MonoLabel({
  children,
  color = 'text.secondary',
  sx,
}: {
  children: ReactNode
  color?: string
  sx?: Sx
}) {
  return (
    <Typography
      component="span"
      sx={mergeSx(
        {
          display: 'inline-block',
          fontFamily: fonts.sans,
          fontSize: 11,
          fontWeight: 600,
          letterSpacing: '0.05em',
          lineHeight: 1.5,
          textTransform: 'uppercase',
          color,
        },
        sx,
      )}
    >
      {children}
    </Typography>
  )
}

export function SignalMark({ size = 32 }: { size?: number }) {
  return (
    <Box
      component="svg"
      viewBox="0 0 32 32"
      aria-hidden
      sx={{ width: size, height: size, display: 'block', flexShrink: 0 }}
    >
      <rect width="32" height="32" rx="8" fill={colors.spruce} />
      <path
        d="M6.5 20.5c4.75 0 4.75-9 9.5-9s4.75 9 9.5 9"
        fill="none"
        stroke="#ffffff"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle cx="25.5" cy="6.5" r="2.6" fill={colors.brand} />
    </Box>
  )
}

function tracePath(seed: number): string {
  let state = Math.max(1, Math.floor(seed)) * 9301 + 49297
  const next = () => {
    state = (state * 9301 + 49297) % 233280
    return state / 233280
  }
  let d = 'M0 30'
  for (let x = 16; x <= 320; x += 16) {
    const y = 30 + Math.sin(x / 34 + seed) * 13 + (next() - 0.5) * 12
    d += ' L' + x + ' ' + y.toFixed(1)
  }
  return d
}

export function SignalTrace({
  seed = 5,
  height = 36,
  color = colors.spruce,
  sx,
}: {
  seed?: number
  height?: number
  color?: string
  sx?: Sx
}) {
  return (
    <Box
      component="svg"
      viewBox="0 0 320 60"
      preserveAspectRatio="none"
      aria-hidden
      sx={mergeSx({ width: '100%', height, display: 'block', color, opacity: 0.55 }, sx)}
    >
      <line
        x1="0"
        y1="30"
        x2="320"
        y2="30"
        stroke="currentColor"
        strokeOpacity="0.2"
        strokeDasharray="2 6"
      />
      <path
        d={tracePath(seed)}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        vectorEffect="non-scaling-stroke"
        strokeLinejoin="round"
      />
    </Box>
  )
}

export function Stamp({
  label,
  color = 'text.primary',
  rotate = 0,
  solid = false,
  sx,
}: {
  label: string
  color?: string
  rotate?: number
  solid?: boolean
  sx?: Sx
}) {
  return (
    <Typography
      component="span"
      sx={mergeSx(
        {
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: 22,
          px: 1,
          py: 0.25,
          border: '1px solid',
          borderColor: solid ? color : colors.border,
          bgcolor: solid ? color : colors.surfaceSubtle,
          color: solid ? '#ffffff' : color === 'text.primary' ? colors.slate : color,
          fontFamily: fonts.sans,
          fontSize: 11,
          fontWeight: 500,
          letterSpacing: '0.01em',
          lineHeight: 1.4,
          borderRadius: '4px',
          transform: rotate ? 'rotate(' + rotate + 'deg)' : 'none',
          whiteSpace: 'nowrap',
          maxWidth: '100%',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        },
        sx,
      )}
    >
      {label}
    </Typography>
  )
}

export function SectionHeading({
  index,
  eyebrow,
  title,
  note,
  aside,
}: {
  index: string
  eyebrow: string
  title: string
  note?: string
  aside?: ReactNode
}) {
  return (
    <Box>
      <Stack
        direction="row"
        spacing={2}
        sx={{ alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5 }}
      >
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', minWidth: 0 }}>
          <Box
            aria-hidden
            sx={{
              minWidth: 30,
              height: 26,
              px: 0.75,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: '4px',
              bgcolor: colors.spruceSoft,
              color: colors.spruceDark,
              fontFamily: fonts.mono,
              fontSize: 11,
              fontWeight: 500,
              letterSpacing: '0.02em',
              flexShrink: 0,
            }}
          >
            {index}
          </Box>
          <Box sx={{ minWidth: 0 }}>
            <MonoLabel color="primary.dark" sx={{ fontSize: 10.5 }}>
              {eyebrow}
            </MonoLabel>
            <Typography
              component="h2"
              sx={{
                fontSize: { xs: 21, md: 24 },
                fontWeight: 500,
                lineHeight: 1.25,
                letterSpacing: '-0.01em',
                color: colors.ink,
                mt: 0.25,
              }}
            >
              {title}
            </Typography>
          </Box>
        </Stack>
        <Stack
          direction="row"
          spacing={1.5}
          sx={{ alignItems: 'center', pb: 0.25, flexWrap: 'wrap', rowGap: 1 }}
        >
          {note ? (
            <Typography
              component="span"
              sx={{
                display: { xs: 'none', md: 'inline-block' },
                maxWidth: 400,
                textAlign: 'right',
                fontSize: 12.5,
                lineHeight: 1.5,
                color: 'text.secondary',
              }}
            >
              {note}
            </Typography>
          ) : null}
          {aside}
        </Stack>
      </Stack>
    </Box>
  )
}

export function Panel({
  children,
  ticks = false,
  sx,
}: {
  children: ReactNode
  ticks?: boolean
  sx?: Sx
}) {
  const accentSx = ticks
    ? {
        '&::before': {
          content: '""',
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 3,
          background: aiGradient,
          pointerEvents: 'none',
          zIndex: 1,
        },
      }
    : {}
  return (
    <Box
      sx={mergeSx(
        {
          position: 'relative',
          bgcolor: 'background.paper',
          border: '1px solid',
          borderColor: colors.borderSoft,
          borderRadius: '8px',
          boxShadow: shadows.card,
          overflow: 'hidden',
          ...accentSx,
        },
        sx,
      )}
    >
      {children}
    </Box>
  )
}

export function EmptyState({
  code = 'Nothing here yet',
  title,
  children,
  traceSeed = 9,
  sx,
}: {
  code?: string
  title: string
  children: ReactNode
  traceSeed?: number
  sx?: Sx
}) {
  return (
    <Box sx={mergeSx({ p: { xs: 3, md: 4 }, position: 'relative', overflow: 'hidden' }, sx)}>
      <MonoLabel color="primary.main">{code}</MonoLabel>
      <Typography
        component="h3"
        sx={{
          fontSize: { xs: 22, md: 26 },
          fontWeight: 400,
          lineHeight: 1.2,
          letterSpacing: '-0.01em',
          mt: 1,
          color: colors.ink,
          maxWidth: '30ch',
        }}
      >
        {title}
      </Typography>
      <Box
        sx={{
          mt: 1.25,
          color: 'text.secondary',
          maxWidth: '58ch',
          fontSize: 13.5,
          lineHeight: 1.7,
        }}
      >
        {children}
      </Box>
      <SignalTrace
        seed={traceSeed}
        height={30}
        color={colors.spruce}
        sx={{ mt: 2.5, maxWidth: 320, opacity: 0.3 }}
      />
    </Box>
  )
}

export function LoadingSheet({ label }: { label: string }) {
  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        px: 3,
        bgcolor: 'background.default',
      }}
    >
      <Box sx={{ width: '100%', maxWidth: 340, textAlign: 'center' }}>
        <Stack
          direction="row"
          spacing={1.25}
          sx={{ alignItems: 'center', justifyContent: 'center' }}
        >
          <SignalMark size={36} />
          <Box sx={{ textAlign: 'left' }}>
            <Typography
              sx={{
                fontSize: 22,
                fontWeight: 600,
                lineHeight: 1.1,
                letterSpacing: '-0.02em',
                color: colors.ink,
              }}
            >
              ExpertSignal
            </Typography>
            <MonoLabel sx={{ fontSize: 9.5, letterSpacing: '0.1em' }}>
              Private expert research
            </MonoLabel>
          </Box>
        </Stack>
        <Stack
          direction="row"
          spacing={1.25}
          sx={{ mt: 3, alignItems: 'center', justifyContent: 'center', color: 'text.secondary' }}
        >
          <CircularProgress size={16} thickness={5} />
          <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>{label}</Typography>
        </Stack>
      </Box>
    </Box>
  )
}

export function Metric({ label, value }: { label: string; value: string }) {
  return (
    <Box sx={{ textAlign: 'right' }}>
      <MonoLabel sx={{ fontSize: 10 }}>{label}</MonoLabel>
      <Typography
        sx={{ fontSize: 20, fontWeight: 600, lineHeight: 1.15, mt: 0.25, color: colors.ink }}
      >
        {value}
      </Typography>
    </Box>
  )
}

const footerYear = new Date().getFullYear()

export function PageFooter({ note }: { note?: string }) {
  const year = footerYear
  return (
    <Box
      component="footer"
      sx={{
        bgcolor: colors.surfaceSubtle,
        borderTop: '1px solid',
        borderColor: colors.borderSoft,
        mt: { xs: 7, md: 10 },
      }}
    >
      <Box
        sx={{
          maxWidth: 1280,
          mx: 'auto',
          px: { xs: 2.5, md: 5 },
          py: { xs: 3.5, md: 4.5 },
          display: 'flex',
          flexWrap: 'wrap',
          gap: 2.5,
          alignItems: 'flex-start',
          justifyContent: 'space-between',
        }}
      >
        <Box>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <SignalMark size={26} />
            <Typography sx={{ fontSize: 17, fontWeight: 600, lineHeight: 1, color: colors.ink }}>
              ExpertSignal
            </Typography>
          </Stack>
          <Typography
            sx={{
              mt: 1.25,
              maxWidth: 520,
              fontSize: 12,
              lineHeight: 1.7,
              color: 'text.secondary',
            }}
          >
            {note ??
              'Private expert interviews. Segmented by experience, never ranked by seniority.'}
          </Typography>
        </Box>
        <Stack spacing={0.4} sx={{ alignItems: { xs: 'flex-start', md: 'flex-end' } }}>
          <MonoLabel sx={{ fontSize: 9.5, color: 'text.disabled' }}>
            FDE and SME views stay separate
          </MonoLabel>
          <Typography sx={{ fontSize: 11.5, color: 'text.secondary' }}>
            © {year} ExpertSignal
          </Typography>
        </Stack>
      </Box>
    </Box>
  )
}
