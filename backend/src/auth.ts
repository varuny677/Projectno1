import jwt from 'jsonwebtoken'
import type { NextFunction, Request, Response } from 'express'
import { config } from './config'
import { HttpError } from './errors'
import { findUserById, toPublicUser } from './store'
import type { PublicUser, Role } from './types'

export function signToken(user: PublicUser): string {
  return jwt.sign({ email: user.email, role: user.role }, config.jwtSecret, {
    subject: user.id,
    expiresIn: '8h',
  })
}

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const header = req.header('Authorization')
  if (!header || !header.startsWith('Bearer ')) {
    next(new HttpError(401, 'Missing or invalid Authorization header'))
    return
  }
  try {
    const payload = jwt.verify(header.slice('Bearer '.length), config.jwtSecret)
    const userId = typeof payload === 'object' && payload !== null ? String(payload.sub ?? '') : ''
    const storedUser = userId ? findUserById(userId) : undefined
    if (!storedUser) {
      next(new HttpError(401, 'Invalid token'))
      return
    }
    req.user = toPublicUser(storedUser)
    next()
  } catch {
    next(new HttpError(401, 'Invalid or expired token'))
  }
}

export function requireRole(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new HttpError(401, 'Authentication required'))
      return
    }
    if (!roles.includes(req.user.role)) {
      next(new HttpError(403, 'You do not have access to this resource'))
      return
    }
    next()
  }
}
