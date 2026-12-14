import { Box, Stack, Typography } from '@mui/material'
import type { SxProps, Theme } from '@mui/material/styles'
import type { ReactNode } from 'react'
import { colors, fonts } from '../theme'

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
          fontFamily: fonts.mono,
          fontSize: 10.5,
          fontWeight: 500,
          letterSpacing: '0.16em',
          lineHeight: 1.4,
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
      <rect width="32" height="32" fill={colors.cobalt} />
      <path
        d="M4 20.5h4.5L11 12l4.5 14L20 15.5l2.5 5H28"
        fill="none"
        stroke={colors.bone}
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <rect x="26" y="4" width="4" height="4" fill={colors.vermilion} />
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
  color = colors.cobalt,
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
      sx={mergeSx({ width: '100%', height, display: 'block', color }, sx)}
    >
      <line
        x1="0"
        y1="30"
        x2="320"
        y2="30"
        stroke="currentColor"
        strokeOpacity="0.18"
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
          px: 1,
          py: 0.4,
          border: '1px solid',
          borderColor: color,
          bgcolor: solid ? color : 'transparent',
          color: solid ? colors.paper : color,
          fontFamily: fonts.mono,
          fontSize: 9.5,
          fontWeight: 600,
          letterSpacing: '0.14em',
          lineHeight: 1.2,
          textTransform: 'uppercase',
          transform: rotate ? 'rotate(' + rotate + 'deg)' : 'none',
          whiteSpace: 'nowrap',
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
      <Box sx={{ height: '1px', bgcolor: 'text.primary', mb: 2 }} />
      <Stack
        direction="row"
        spacing={{ xs: 2, md: 3 }}
        sx={{ alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap' }}
      >
        <Stack
          direction="row"
          spacing={{ xs: 2, md: 2.5 }}
          sx={{ alignItems: 'flex-end', minWidth: 0 }}
        >
          <Typography
            aria-hidden
            sx={{
              fontFamily: fonts.serif,
              fontSize: { xs: 52, md: 74 },
              lineHeight: 0.72,
              color: 'transparent',
              WebkitTextStroke: '1px ' + colors.ink,
              opacity: 0.4,
              flexShrink: 0,
            }}
          >
            {index}
          </Typography>
          <Box sx={{ pb: 0.25, minWidth: 0 }}>
            <MonoLabel color="secondary.main">{eyebrow}</MonoLabel>
            <Typography
              sx={{
                fontFamily: fonts.serif,
                fontSize: { xs: 30, md: 42 },
                lineHeight: 1.02,
                letterSpacing: '-0.015em',
                mt: 0.5,
              }}
            >
              {title}
            </Typography>
          </Box>
        </Stack>
        <Stack direction="row" spacing={2} sx={{ alignItems: 'center', pb: 0.6, flexWrap: 'wrap' }}>
          {note ? (
            <MonoLabel
              sx={{
                display: { xs: 'none', md: 'inline-block' },
                maxWidth: 380,
                textAlign: 'right',
              }}
            >
              {note}
            </MonoLabel>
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
  const tickSx = ticks
    ? {
        '&::before': {
          content: '""',
          position: 'absolute',
          top: -1,
          left: -1,
          width: 9,
          height: 9,
          borderTop: '2px solid ' + colors.ink,
          borderLeft: '2px solid ' + colors.ink,
          pointerEvents: 'none',
        },
        '&::after': {
          content: '""',
          position: 'absolute',
          bottom: -1,
          right: -1,
          width: 9,
          height: 9,
          borderBottom: '2px solid ' + colors.ink,
          borderRight: '2px solid ' + colors.ink,
          pointerEvents: 'none',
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
          borderColor: 'divider',
          ...tickSx,
        },
        sx,
      )}
    >
      {children}
    </Box>
  )
}

export function EmptyState({
  code = 'NO SIGNAL',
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
    <Box sx={mergeSx({ p: { xs: 3, md: 5 }, position: 'relative', overflow: 'hidden' }, sx)}>
      <MonoLabel color="secondary.main">{code}</MonoLabel>
      <Typography
        sx={{
          fontFamily: fonts.serif,
          fontSize: { xs: 30, md: 38 },
          lineHeight: 1.05,
          mt: 1.5,
          maxWidth: '18ch',
        }}
      >
        {title}
      </Typography>
      <Box
        sx={{
          mt: 1.5,
          color: 'text.secondary',
          maxWidth: '56ch',
          fontSize: 14.5,
          lineHeight: 1.75,
        }}
      >
        {children}
      </Box>
      <SignalTrace seed={traceSeed} height={44} color={colors.rule} sx={{ mt: 3 }} />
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
      <Box sx={{ width: '100%', maxWidth: 380 }}>
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
          <SignalMark size={32} />
          <Box>
            <Typography sx={{ fontFamily: fonts.serif, fontSize: 26, lineHeight: 1 }}>
              Expert
              <Box component="span" sx={{ fontStyle: 'italic', color: 'primary.main' }}>
                Signal
              </Box>
            </Typography>
            <MonoLabel sx={{ fontSize: 8 }}>Field research instrument</MonoLabel>
          </Box>
        </Stack>
        <Box sx={{ mt: 3, pt: 1.5, borderTop: '1px solid', borderColor: 'text.primary' }}>
          <MonoLabel color="secondary.main" sx={{ fontSize: 9 }}>
            {label}
          </MonoLabel>
        </Box>
        <SignalTrace seed={4} height={36} color={colors.cobalt} sx={{ mt: 1.5 }} />
      </Box>
    </Box>
  )
}

export function Metric({ label, value }: { label: string; value: string }) {
  return (
    <Box sx={{ textAlign: 'right' }}>
      <MonoLabel>{label}</MonoLabel>
      <Typography sx={{ fontFamily: fonts.serif, fontSize: 22, lineHeight: 0.95, mt: 0.5 }}>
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
      sx={{ bgcolor: 'text.primary', color: colors.bone, mt: { xs: 8, md: 12 } }}
    >
      <Box
        sx={{
          maxWidth: 1280,
          mx: 'auto',
          px: { xs: 3, md: 5 },
          py: { xs: 4, md: 5 },
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: '1.25fr 0.75fr' },
          gap: 4,
        }}
      >
        <Box>
          <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center' }}>
            <SignalMark size={30} />
            <Typography sx={{ fontFamily: fonts.serif, fontSize: 25, lineHeight: 1 }}>
              Expert
              <Box component="span" sx={{ fontStyle: 'italic', color: colors.cobaltBright }}>
                Signal
              </Box>
            </Typography>
          </Stack>
          <Typography
            sx={{
              mt: 1.75,
              maxWidth: 540,
              fontFamily: fonts.mono,
              fontSize: 10,
              letterSpacing: '0.06em',
              lineHeight: 1.9,
              color: 'rgba(241,235,221,0.52)',
              textTransform: 'uppercase',
            }}
          >
            {note ??
              'Private expert interviews. Segmented by experience, never ranked by seniority.'}
          </Typography>
        </Box>
        <Stack
          spacing={0.75}
          sx={{ alignItems: { xs: 'flex-start', md: 'flex-end' }, justifyContent: 'flex-end' }}
        >
          <MonoLabel sx={{ color: 'rgba(241,235,221,0.52)', fontSize: 9.5 }}>
            Field edition / iteration 01
          </MonoLabel>
          <MonoLabel sx={{ color: 'rgba(241,235,221,0.52)', fontSize: 9.5 }}>
            FDE & SME views stay separate
          </MonoLabel>
          <MonoLabel sx={{ color: 'rgba(241,235,221,0.52)', fontSize: 9.5 }}>
            © {year} Expert Signal
          </MonoLabel>
        </Stack>
      </Box>
    </Box>
  )
}
