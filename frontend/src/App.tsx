import { Box, Typography } from '@mui/material'
import { Navigate, Route, Routes } from 'react-router-dom'
import { ProtectedRoute } from './components/ProtectedRoute'
import { useAuth } from './context/AuthContext'
import { dashboardPathForRole } from './lib/api'
import { FdeDashboard } from './pages/FdeDashboard'
import { LoginPage } from './pages/LoginPage'
import { SmeDashboard } from './pages/SmeDashboard'

function RootRedirect() {
  const { user, isLoading } = useAuth()
  if (isLoading) {
    return (
      <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
        <Typography color="text.secondary">Loading ExpertSignal…</Typography>
      </Box>
    )
  }
  return <Navigate to={user ? dashboardPathForRole(user.role) : '/login'} replace />
}

export function App() {
  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/fde"
        element={
          <ProtectedRoute allowedRole="fde">
            <FdeDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/sme"
        element={
          <ProtectedRoute allowedRole="sme">
            <SmeDashboard />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
