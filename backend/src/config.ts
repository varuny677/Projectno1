import dotenv from 'dotenv'
import path from 'node:path'

// Project-root .env holds shared secrets (OpenRouter key); backend/.env holds backend settings.
dotenv.config({ path: path.resolve(__dirname, '../../.env') })
dotenv.config({ path: path.resolve(__dirname, '../.env') })

export const config = {
  port: Number(process.env.PORT ?? 4000),
  jwtSecret: process.env.JWT_SECRET ?? 'project1-dev-secret-change-me-in-production',
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
  databasePath: process.env.DATABASE_PATH ?? path.resolve(__dirname, '../data/project1.sqlite'),
  openRouter: {
    apiKey: process.env.OPENROUTER_API_KEY ?? '',
    baseUrl: (process.env.OPENROUTER_BASE_URL ?? 'https://openrouter.ai/api/v1').replace(/\/$/, ''),
    model: process.env.OPENROUTER_MODEL ?? 'meta/muse-ember-1.1:free',
  },
}
