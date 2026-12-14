import { createTheme } from '@mui/material/styles'

export const colors = {
  ink: '#171A1E',
  inkSoft: '#24282D',
  bone: '#F1EBDD',
  paper: '#FBF7ED',
  paperDeep: '#F6F0E1',
  white: '#FFFDF8',
  cobalt: '#2036D0',
  cobaltSoft: '#E5E7FB',
  cobaltBright: '#7D8CFF',
  vermilion: '#E34A1C',
  vermilionSoft: '#F9E2D8',
  ochre: '#B7791F',
  ochreSoft: '#F4E8CD',
  green: '#2F7D4F',
  greenSoft: '#E2EEDF',
  muted: '#6A675C',
  rule: '#D8D0BE',
}

const serif = '"Instrument Serif", "Iowan Old Style", Georgia, serif'
const grotesk = '"Space Grotesk", "Segoe UI", system-ui, sans-serif'
const mono = '"IBM Plex Mono", ui-monospace, SFMono-Regular, monospace'

export const fonts = { serif, grotesk, mono }

export const theme = createTheme({
  palette: {
    mode: 'light',
    primary: {
      main: colors.cobalt,
      light: colors.cobaltBright,
      dark: '#142497',
      contrastText: colors.bone,
    },
    secondary: {
      main: colors.vermilion,
      light: '#FF7A50',
      dark: '#B3360F',
      contrastText: colors.white,
    },
    background: {
      default: colors.bone,
      paper: colors.paper,
    },
    text: {
      primary: colors.ink,
      secondary: colors.muted,
      disabled: '#A6A190',
    },
    divider: colors.rule,
    success: { main: colors.green },
    warning: { main: colors.ochre },
    error: { main: '#B3361F' },
    info: { main: colors.cobalt },
  },
  shape: { borderRadius: 0 },
  typography: {
    fontFamily: grotesk,
    fontSize: 15,
    h1: { fontFamily: serif, fontWeight: 400, lineHeight: 0.95, letterSpacing: '-0.02em' },
    h2: { fontFamily: serif, fontWeight: 400, lineHeight: 1, letterSpacing: '-0.015em' },
    h3: { fontFamily: serif, fontWeight: 400, lineHeight: 1.02, letterSpacing: '-0.015em' },
    h4: { fontFamily: serif, fontWeight: 400, lineHeight: 1.05, letterSpacing: '-0.01em' },
    h5: { fontFamily: serif, fontWeight: 400, lineHeight: 1.1 },
    h6: { fontFamily: grotesk, fontWeight: 600, lineHeight: 1.25, letterSpacing: '-0.015em' },
    subtitle1: { fontWeight: 600, lineHeight: 1.4 },
    subtitle2: { fontWeight: 600, lineHeight: 1.4 },
    body1: { lineHeight: 1.7 },
    body2: { lineHeight: 1.65 },
    button: {
      fontFamily: grotesk,
      fontWeight: 600,
      textTransform: 'none',
      letterSpacing: '0.01em',
    },
    overline: {
      fontFamily: mono,
      fontSize: 10.5,
      fontWeight: 500,
      letterSpacing: '0.16em',
      lineHeight: 1.4,
    },
    caption: { fontSize: 12, lineHeight: 1.5 },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          backgroundColor: colors.bone,
          backgroundImage:
            'linear-gradient(rgba(23,26,30,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(23,26,30,0.035) 1px, transparent 1px)',
          backgroundSize: '32px 32px',
          color: colors.ink,
        },
      },
    },
    MuiPaper: {
      defaultProps: { elevation: 0 },
      styleOverrides: {
        root: { backgroundImage: 'none', borderRadius: 0 },
      },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: {
          borderRadius: 0,
          minHeight: 40,
          paddingInline: 18,
          fontSize: 13.5,
          fontWeight: 600,
          transition:
            'background-color 120ms ease, color 120ms ease, border-color 120ms ease, box-shadow 120ms ease',
        },
        contained: {
          '&:hover': { boxShadow: '4px 4px 0 rgba(23,26,30,0.18)' },
        },
        outlined: {
          borderColor: colors.ink,
          color: colors.ink,
          '&:hover': {
            borderColor: colors.ink,
            backgroundColor: colors.ink,
            color: colors.bone,
          },
        },
        text: { paddingInline: 8 },
        sizeLarge: { minHeight: 48, paddingInline: 26, fontSize: 14.5 },
        sizeSmall: { minHeight: 32, paddingInline: 13, fontSize: 12.5 },
      },
    },
    MuiIconButton: {
      styleOverrides: {
        root: {
          borderRadius: 0,
          color: colors.ink,
          '&:hover': { backgroundColor: colors.paperDeep },
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 0,
          backgroundColor: colors.white,
          '& fieldset': { borderColor: colors.rule },
          '&:hover fieldset': { borderColor: colors.ink },
          '&.Mui-focused fieldset': { borderColor: colors.cobalt, borderWidth: 1.5 },
        },
      },
    },
    MuiInputLabel: {
      styleOverrides: {
        root: {
          fontFamily: mono,
          fontSize: 11.5,
          letterSpacing: '0.05em',
          color: colors.muted,
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          borderRadius: 0,
          height: 23,
          fontFamily: mono,
          fontSize: 9.5,
          fontWeight: 600,
          letterSpacing: '0.1em',
          textTransform: 'uppercase',
        },
        outlined: { borderColor: colors.rule },
      },
    },
    MuiToggleButton: {
      styleOverrides: {
        root: {
          borderRadius: 0,
          border: '1px solid ' + colors.rule,
          padding: '7px 13px',
          fontFamily: mono,
          fontSize: 10.5,
          fontWeight: 500,
          letterSpacing: '0.09em',
          textTransform: 'uppercase',
          color: colors.muted,
          '&.Mui-selected': {
            backgroundColor: colors.ink,
            borderColor: colors.ink,
            color: colors.bone,
            '&:hover': { backgroundColor: colors.ink, color: colors.bone },
          },
        },
      },
    },
    MuiAvatar: {
      styleOverrides: {
        root: {
          borderRadius: 0,
          fontFamily: mono,
          fontWeight: 600,
          letterSpacing: '0.03em',
        },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          borderRadius: 0,
          border: '1px solid ' + colors.ink,
          boxShadow: '12px 12px 0 rgba(23,26,30,0.22)',
        },
      },
    },
    MuiBackdrop: {
      styleOverrides: {
        root: { backgroundColor: 'rgba(23,26,30,0.72)' },
      },
    },
    MuiAlert: {
      styleOverrides: {
        root: {
          borderRadius: 0,
          border: '1px solid ' + colors.rule,
          borderLeft: '3px solid ' + colors.ink,
          backgroundColor: colors.paper,
          color: colors.ink,
          alignItems: 'center',
          '&.MuiAlert-standardSuccess': {
            borderLeftColor: colors.green,
            backgroundColor: colors.greenSoft,
          },
          '&.MuiAlert-standardError': {
            borderLeftColor: '#B3361F',
            backgroundColor: '#F8EEE9',
          },
          '&.MuiAlert-standardWarning': {
            borderLeftColor: colors.ochre,
            backgroundColor: colors.ochreSoft,
          },
          '&.MuiAlert-standardInfo': {
            borderLeftColor: colors.cobalt,
            backgroundColor: colors.cobaltSoft,
          },
        },
        icon: { color: 'inherit', opacity: 0.8, marginRight: 10, padding: '2px 0' },
        message: { padding: '2px 0', fontSize: 13, lineHeight: 1.55 },
      },
    },
    MuiLinearProgress: {
      styleOverrides: {
        root: { height: 6, borderRadius: 0, backgroundColor: colors.rule },
        bar: { borderRadius: 0 },
      },
    },
    MuiDivider: { styleOverrides: { root: { borderColor: colors.rule } } },
    MuiTooltip: {
      styleOverrides: {
        tooltip: {
          backgroundColor: colors.ink,
          color: colors.bone,
          borderRadius: 0,
          fontFamily: mono,
          fontSize: 10,
          letterSpacing: '0.05em',
        },
      },
    },
    MuiMenuItem: { styleOverrides: { root: { fontFamily: grotesk, fontSize: 14 } } },
  },
})
