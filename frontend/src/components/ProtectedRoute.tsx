import { Box, Typography } from '@mui/material'
import { Navigate } from 'react-router-dom'
import type { ReactNode } from 'react'
import { useAuth } from '../context/AuthContext'
import { dashboardPathForRole } from '../lib/api'
import type { Role } from '../types'

export function ProtectedRoute({
  allowedRole,
  children,
}: {
  allowedRole: Role
  children: ReactNode
}) {
  const { user, isLoading } = useAuth()

  if (isLoading) {
    return (
      <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
        <Typography color="text.secondary">Checking your session…</Typography>
      </Box>
    )
  }
  if (!user) return <Navigate to="/login" replace />
  if (user.role !== allowedRole) return <Navigate to={dashboardPathForRole(user.role)} replace />
  return <>{children}</>
}
