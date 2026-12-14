import { createTheme } from '@mui/material/styles'

const pine = '#1d4a44'
const clay = '#bc6c25'

export const theme = createTheme({
  palette: {
    mode: 'light',
    primary: {
      main: pine,
      light: '#3e7a6e',
      dark: '#12332e',
      contrastText: '#f7f3ea',
    },
    secondary: {
      main: clay,
      light: '#f3e2c7',
      dark: '#8a4a12',
      contrastText: '#ffffff',
    },
    background: {
      default: '#f5f1e8',
      paper: '#fffcf4',
    },
    text: {
      primary: '#1b2420',
      secondary: '#5f6b64',
      disabled: '#9aa39d',
    },
    divider: '#e0d9c8',
    success: { main: '#2e7d32' },
    error: { main: '#b3261e' },
    warning: { main: '#b26a00' },
  },
  shape: { borderRadius: 10 },
  typography: {
    fontFamily: '"Public Sans", Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
    fontSize: 15,
    h1: { fontFamily: '"Fraunces", Georgia, "Times New Roman", serif', fontWeight: 560 },
    h2: { fontFamily: '"Fraunces", Georgia, "Times New Roman", serif', fontWeight: 560 },
    h3: { fontFamily: '"Fraunces", Georgia, "Times New Roman", serif', fontWeight: 560 },
    h4: { fontFamily: '"Fraunces", Georgia, "Times New Roman", serif', fontWeight: 560 },
    h5: { fontFamily: '"Fraunces", Georgia, "Times New Roman", serif', fontWeight: 560 },
    h6: { fontWeight: 650 },
    button: { textTransform: 'none', fontWeight: 600 },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: { backgroundColor: '#f5f1e8' },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: { backgroundImage: 'none' },
      },
    },
    MuiButton: {
      styleOverrides: {
        root: { borderRadius: 8, boxShadow: 'none' },
      },
      defaultProps: { disableElevation: true },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: { borderRadius: 8, backgroundColor: '#ffffff' },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: { fontWeight: 600 },
      },
    },
  },
})
