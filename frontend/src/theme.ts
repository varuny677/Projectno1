import { createTheme } from '@mui/material/styles'

/**
 * Shidoka-aligned design tokens for ExpertSignal.
 * Source language: @kyndryl-design-system/shidoka-foundation 2.9.x
 * Cool-gray canvas, white container surfaces, spruce primary, warm-red brand,
 * AI gradient borders, 4-8px geometry, light enterprise typography.
 */
export const colors = {
  // Surfaces and ink
  ink: '#1d2125',
  inkSoft: '#2d3234',
  slate: '#4b5357',
  muted: '#667076',
  disabled: '#97a1a6',
  page: '#f8f9fa',
  pageAlt: '#f5f6f6',
  surface: '#ffffff',
  surfaceSubtle: '#fafbfb',
  surfaceTint: '#f6f7f9',
  border: '#d5d9db',
  borderSoft: '#e1e5e7',

  // Primary / brand
  spruce: '#2f808c',
  spruceDark: '#215763',
  spruceDeep: '#193d4b',
  spruceSoft: '#ddf0f3',
  spruceBright: '#3fadbd',
  brand: '#ff462d',
  brandDark: '#cc1800',
  brandSoft: '#fededa',

  // Status
  success: '#187e3f',
  successSoft: '#e5f7eb',
  warning: '#d86301',
  warningSoft: '#fef9e5',
  error: '#bf3223',
  errorSoft: '#f7e6e6',
  info: '#237f96',
  infoSoft: '#e9f2ff',
}

export const fonts = {
  sans: "'Inter', 'Helvetica Neue', Arial, sans-serif",
  mono: "'Roboto Mono', ui-monospace, SFMono-Regular, monospace",
}

export const shadows = {
  card: '0px 1px 2px rgba(21, 25, 29, 0.06), 0px 2px 8px rgba(21, 25, 29, 0.04)',
  raised: '0px 2px 12px rgba(21, 25, 29, 0.10)',
  header: '0px 1px 2px rgba(21, 25, 29, 0.08), 0px 8px 24px rgba(21, 25, 29, 0.08)',
  dialog: '0px 12px 32px rgba(21, 25, 29, 0.20)',
}

export const aiGradient = 'linear-gradient(120deg, #ff6b57 0%, #ff9688 34%, #8ecfd9 100%)'
export const aiBorderSx = {
  border: '1px solid transparent',
  background: 'linear-gradient(#ffffff, #ffffff) padding-box, ' + aiGradient + ' border-box',
  borderRadius: '8px',
} as const

export const theme = createTheme({
  palette: {
    mode: 'light',
    primary: {
      main: colors.spruce,
      light: colors.spruceBright,
      dark: colors.spruceDark,
      contrastText: colors.surface,
    },
    secondary: {
      main: colors.brand,
      light: '#ff6b57',
      dark: colors.brandDark,
      contrastText: '#ffffff',
    },
    background: {
      default: colors.page,
      paper: colors.surface,
    },
    text: {
      primary: colors.inkSoft,
      secondary: colors.slate,
      disabled: colors.disabled,
    },
    divider: colors.borderSoft,
    success: { main: colors.success, light: colors.successSoft, dark: '#0d4422' },
    warning: { main: colors.warning, light: colors.warningSoft, dark: '#643000' },
    error: { main: colors.error, light: colors.errorSoft, dark: '#6a0c00' },
    info: { main: colors.info, light: colors.infoSoft, dark: '#155b7f' },
  },
  shape: { borderRadius: 8 },
  typography: {
    fontFamily: fonts.sans,
    fontSize: 14,
    htmlFontSize: 16,
    h1: {
      fontSize: '2.5rem',
      fontWeight: 300,
      lineHeight: 1.12,
      letterSpacing: '-0.025em',
      color: colors.ink,
    },
    h2: {
      fontSize: '2rem',
      fontWeight: 300,
      lineHeight: 1.18,
      letterSpacing: '-0.02em',
      color: colors.ink,
    },
    h3: {
      fontSize: '1.625rem',
      fontWeight: 400,
      lineHeight: 1.25,
      letterSpacing: '-0.015em',
      color: colors.ink,
    },
    h4: {
      fontSize: '1.375rem',
      fontWeight: 500,
      lineHeight: 1.3,
      letterSpacing: '-0.01em',
      color: colors.ink,
    },
    h5: { fontSize: '1.125rem', fontWeight: 600, lineHeight: 1.35, color: colors.ink },
    h6: { fontSize: '1rem', fontWeight: 600, lineHeight: 1.4, color: colors.ink },
    subtitle1: { fontSize: '1rem', fontWeight: 500, lineHeight: 1.5 },
    subtitle2: { fontSize: '0.875rem', fontWeight: 600, lineHeight: 1.5 },
    body1: { fontSize: '0.9375rem', lineHeight: 1.65 },
    body2: { fontSize: '0.875rem', lineHeight: 1.6 },
    button: {
      fontFamily: fonts.sans,
      fontWeight: 500,
      textTransform: 'none',
      letterSpacing: 0,
      fontSize: '0.875rem',
    },
    overline: {
      fontFamily: fonts.sans,
      fontSize: '0.6875rem',
      fontWeight: 600,
      letterSpacing: '0.06em',
      lineHeight: 1.5,
      textTransform: 'uppercase',
    },
    caption: { fontSize: '0.75rem', lineHeight: 1.5 },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        html: { backgroundColor: colors.page },
        body: {
          backgroundColor: colors.page,
          color: colors.inkSoft,
          fontFamily: fonts.sans,
          WebkitFontSmoothing: 'antialiased',
          MozOsxFontSmoothing: 'grayscale',
        },
        '::selection': { backgroundColor: colors.spruceSoft, color: colors.spruceDeep },
        '*': { boxSizing: 'border-box' },
        a: { color: colors.spruceDark },
      },
    },
    MuiPaper: {
      defaultProps: { elevation: 0 },
      styleOverrides: {
        root: { backgroundImage: 'none', borderRadius: 8 },
      },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: {
          borderRadius: 6,
          minHeight: 44,
          paddingInline: 20,
          fontSize: '0.875rem',
          fontWeight: 500,
          letterSpacing: 0,
          lineHeight: 1.4,
          textTransform: 'none',
          transition:
            'background-color 150ms ease, color 150ms ease, border-color 150ms ease, box-shadow 150ms ease',
          '&:focus-visible': {
            outline: '2px solid ' + colors.spruceBright,
            outlineOffset: 2,
          },
        },
        contained: {
          '&.MuiButton-colorPrimary': {
            backgroundColor: colors.spruce,
            color: '#ffffff',
            '&:hover': { backgroundColor: colors.spruceDark },
            '&:active': { backgroundColor: colors.spruceDeep },
            '&.Mui-disabled': { backgroundColor: '#e7eaed', color: colors.disabled },
          },
          '&.MuiButton-colorSecondary': {
            backgroundColor: colors.brand,
            color: '#ffffff',
            '&:hover': { backgroundColor: colors.brandDark },
            '&:active': { backgroundColor: '#9b1200' },
          },
        },
        outlined: {
          borderColor: colors.border,
          color: colors.inkSoft,
          backgroundColor: '#ffffff',
          '&:hover': {
            borderColor: colors.spruce,
            backgroundColor: colors.surfaceTint,
          },
          '&.MuiButton-colorPrimary': {
            borderColor: colors.spruce,
            color: colors.spruceDark,
            backgroundColor: 'transparent',
            '&:hover': {
              borderColor: colors.spruceDark,
              backgroundColor: colors.spruceSoft,
            },
          },
        },
        text: {
          '&.MuiButton-colorPrimary': { color: colors.spruceDark },
        },
        sizeMedium: { minHeight: 48, paddingInline: 22 },
        sizeSmall: { minHeight: 32, paddingInline: 12, fontSize: '0.8125rem', borderRadius: 4 },
        sizeLarge: { minHeight: 52, paddingInline: 26, fontSize: '0.9375rem' },
      },
    },
    MuiIconButton: {
      styleOverrides: {
        root: {
          borderRadius: 6,
          color: colors.slate,
          '&:hover': { backgroundColor: colors.surfaceTint, color: colors.ink },
          '&:focus-visible': {
            outline: '2px solid ' + colors.spruceBright,
            outlineOffset: 2,
          },
        },
        sizeSmall: { padding: 6 },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 4,
          backgroundColor: '#ffffff',
          fontSize: '0.9375rem',
          '& fieldset': { borderColor: colors.border },
          '&:hover fieldset': { borderColor: '#b6bdc0' },
          '&.Mui-focused fieldset': {
            borderColor: colors.spruceBright,
            borderWidth: 2,
          },
          '&.Mui-disabled': { backgroundColor: '#edf1f2' },
        },
        input: { padding: '13px 16px' },
        sizeSmall: { padding: '9px 14px', fontSize: '0.875rem' },
        multiline: { padding: '13px 16px' },
      },
    },
    MuiInputLabel: {
      styleOverrides: {
        root: {
          fontFamily: fonts.sans,
          fontSize: '0.875rem',
          color: colors.slate,
          '&.Mui-focused': { color: colors.spruceDark },
        },
        sizeSmall: { fontSize: '0.8125rem' },
      },
    },
    MuiFormHelperText: {
      styleOverrides: { root: { fontSize: '0.75rem' } },
    },
    MuiSelect: {
      styleOverrides: { select: { fontSize: '0.9375rem' } },
    },
    MuiMenu: {
      styleOverrides: {
        paper: {
          marginTop: 4,
          border: '1px solid ' + colors.borderSoft,
          boxShadow: '0px 2px 12px rgba(21, 25, 29, 0.12)',
          borderRadius: 8,
        },
      },
    },
    MuiMenuItem: {
      styleOverrides: {
        root: {
          fontFamily: fonts.sans,
          fontSize: '0.875rem',
          minHeight: 40,
          '&:hover': { backgroundColor: colors.surfaceTint },
          '&.Mui-selected': {
            backgroundColor: colors.spruceSoft,
            color: colors.spruceDeep,
          },
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          borderRadius: 4,
          height: 24,
          fontFamily: fonts.sans,
          fontSize: '0.75rem',
          fontWeight: 500,
          letterSpacing: 0,
        },
        outlined: { borderColor: colors.border },
        sizeSmall: { height: 20, fontSize: '0.6875rem' },
      },
    },
    MuiToggleButtonGroup: {
      styleOverrides: {
        root: {
          backgroundColor: '#edf1f2',
          borderRadius: 8,
          padding: 3,
          gap: 2,
          border: '1px solid ' + colors.borderSoft,
        },
        grouped: { border: 0, borderRadius: 6 + ' !important' },
      },
    },
    MuiToggleButton: {
      styleOverrides: {
        root: {
          borderRadius: 6,
          border: 0,
          padding: '7px 14px',
          fontFamily: fonts.sans,
          fontSize: '0.8125rem',
          fontWeight: 500,
          letterSpacing: 0,
          textTransform: 'none',
          color: colors.slate,
          '&.Mui-selected': {
            backgroundColor: '#ffffff',
            color: colors.spruceDeep,
            boxShadow: '0px 1px 2px rgba(21, 25, 29, 0.12)',
            '&:hover': { backgroundColor: '#ffffff', color: colors.spruceDeep },
          },
          '&:hover': { backgroundColor: 'rgba(255,255,255,0.6)', color: colors.ink },
        },
      },
    },
    MuiAvatar: {
      styleOverrides: {
        root: {
          backgroundColor: colors.spruceDeep,
          color: '#ffffff',
          fontFamily: fonts.sans,
          fontWeight: 600,
        },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          borderRadius: 12,
          border: '1px solid ' + colors.borderSoft,
          boxShadow: shadows.dialog,
          overflow: 'hidden',
        },
      },
    },
    MuiBackdrop: {
      styleOverrides: {
        root: { backgroundColor: 'rgba(21, 25, 29, 0.48)' },
      },
    },
    MuiAlert: {
      styleOverrides: {
        root: {
          borderRadius: 8,
          border: '1px solid transparent',
          alignItems: 'flex-start',
          padding: '10px 14px',
          fontSize: '0.8125rem',
        },
        icon: { padding: '3px 0', marginRight: 10, opacity: 1 },
        message: { padding: '1px 0', fontSize: '0.8125rem', lineHeight: 1.6 },
        colorSuccess: {
          backgroundColor: colors.successSoft,
          color: '#0d4422',
          borderColor: '#c4f3d6',
          '& .MuiAlert-icon': { color: colors.success },
        },
        colorError: {
          backgroundColor: colors.errorSoft,
          color: '#6a0c00',
          borderColor: '#ffc5c5',
          '& .MuiAlert-icon': { color: colors.error },
        },
        colorWarning: {
          backgroundColor: colors.warningSoft,
          color: '#643000',
          borderColor: '#ffe88e',
          '& .MuiAlert-icon': { color: colors.warning },
        },
        colorInfo: {
          backgroundColor: colors.infoSoft,
          color: '#155b7f',
          borderColor: '#cce1fe',
          '& .MuiAlert-icon': { color: colors.info },
        },
      },
    },
    MuiLinearProgress: {
      styleOverrides: {
        root: {
          height: 6,
          borderRadius: 3,
          backgroundColor: '#e7eaed',
          overflow: 'hidden',
        },
        bar: { borderRadius: 3, backgroundColor: colors.spruce },
      },
    },
    MuiDivider: { styleOverrides: { root: { borderColor: colors.borderSoft } } },
    MuiTooltip: {
      styleOverrides: {
        tooltip: {
          backgroundColor: colors.ink,
          color: '#ffffff',
          borderRadius: 4,
          fontFamily: fonts.sans,
          fontSize: '0.75rem',
          padding: '6px 10px',
          boxShadow: shadows.raised,
        },
        arrow: { color: colors.ink },
      },
    },
    MuiToolbar: {
      styleOverrides: {
        root: { minHeight: 60 },
      },
    },
    MuiSkeleton: {
      styleOverrides: { root: { borderRadius: 4, backgroundColor: '#edf1f2' } },
    },
  },
})
