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
  ado: {
    baseUrl: (process.env.ADO_BASE_URL ?? 'https://dev.azure.com').replace(/\/$/, ''),
    organization: process.env.ADO_ORGANIZATION ?? '',
    project: process.env.ADO_PROJECT ?? '',
    pat: process.env.ADO_PAT ?? '',
    apiVersion: process.env.ADO_API_VERSION ?? '7.1',
    attachmentMaxChars: Number(process.env.ADO_ATTACHMENT_MAX_CHARS ?? 12000),
  },
  teams: {
    tenantId: process.env.MS_GRAPH_TENANT_ID ?? '',
    clientId: process.env.MS_GRAPH_CLIENT_ID ?? '',
    clientSecret: process.env.MS_GRAPH_CLIENT_SECRET ?? '',
    organizerUserId: process.env.TEAMS_ORGANIZER_USER_ID ?? '',
  },
  gemini: {
    apiKey: process.env.GEMINI_API_KEY ?? '',
    liveModel: process.env.GEMINI_LIVE_MODEL ?? 'gemini-3.8-live',
    voiceName: process.env.GEMINI_VOICE_NAME ?? 'Kore',
  },
  openRouter: {
    apiKey: process.env.OPENROUTER_API_KEY ?? '',
    baseUrl: (process.env.OPENROUTER_BASE_URL ?? 'https://openrouter.ai/api/v1').replace(/\/$/, ''),
    model: process.env.OPENROUTER_MODEL ?? 'meta/muse-ember-1.1:free',
  },
}
