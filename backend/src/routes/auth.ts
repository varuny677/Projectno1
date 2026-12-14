import bcrypt from 'bcryptjs'
import { Router } from 'express'
import { z } from 'zod'
import { requireAuth, signToken } from '../auth'
import { HttpError } from '../errors'
import { findUserByEmail, toPublicUser } from '../store'

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
})

export const authRouter = Router()

authRouter.post('/login', (req, res, next) => {
  try {
    const { email, password } = loginSchema.parse(req.body)
    const user = findUserByEmail(email)
    // Same message for unknown email and wrong password: do not leak which one failed.
    if (!user || !bcrypt.compareSync(password, user.passwordHash)) {
      throw new HttpError(401, 'Invalid email or password')
    }
    const publicUser = toPublicUser(user)
    res.json({ token: signToken(publicUser), user: publicUser })
  } catch (error) {
    next(error)
  }
})

authRouter.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user })
})

authRouter.post('/logout', requireAuth, (_req, res) => {
  // Stateless JWT: the client discards the token. Kept for a clean logout contract.
  res.json({ ok: true })
})
