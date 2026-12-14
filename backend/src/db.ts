import Database from 'better-sqlite3'
import fs from 'node:fs'
import path from 'node:path'
import { config } from './config'

fs.mkdirSync(path.dirname(config.databasePath), { recursive: true })

export const db = new Database(config.databasePath)
db.pragma('journal_mode = WAL')
db.pragma('foreign_keys = ON')

db.exec(
  [
    'CREATE TABLE IF NOT EXISTS users (',
    '  id TEXT PRIMARY KEY,',
    '  name TEXT NOT NULL,',
    '  email TEXT NOT NULL UNIQUE,',
    '  password_hash TEXT NOT NULL,',
    "  role TEXT NOT NULL CHECK (role IN ('fde', 'sme')),",
    '  title TEXT NOT NULL,',
    '  years_experience INTEGER,',
    '  ai_tool_experience TEXT,',
    "  created_at TEXT NOT NULL DEFAULT (datetime('now'))",
    ');',
    'CREATE TABLE IF NOT EXISTS assessments (',
    '  id TEXT PRIMARY KEY,',
    '  title TEXT NOT NULL,',
    '  description TEXT NOT NULL,',
    "  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),",
    '  created_by TEXT NOT NULL REFERENCES users(id),',
    "  created_at TEXT NOT NULL DEFAULT (datetime('now'))",
    ');',
    'CREATE TABLE IF NOT EXISTS questions (',
    '  id TEXT PRIMARY KEY,',
    '  assessment_id TEXT NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,',
    "  type TEXT NOT NULL CHECK (type IN ('mcq', 'statement')),",
    '  text TEXT NOT NULL,',
    "  options_json TEXT NOT NULL DEFAULT '[]',",
    '  sort_order INTEGER NOT NULL',
    ');',
    'CREATE TABLE IF NOT EXISTS submissions (',
    '  id TEXT PRIMARY KEY,',
    '  assessment_id TEXT NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,',
    '  sme_id TEXT NOT NULL REFERENCES users(id),',
    '  years_experience INTEGER NOT NULL,',
    '  ai_tool_experience TEXT NOT NULL,',
    "  submitted_at TEXT NOT NULL DEFAULT (datetime('now')),",
    '  UNIQUE (assessment_id, sme_id)',
    ');',
    'CREATE TABLE IF NOT EXISTS voice_sessions (',
    '  id TEXT PRIMARY KEY,',
    '  sme_id TEXT NOT NULL REFERENCES users(id),',
    '  assessment_id TEXT NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,',
    '  provider TEXT NOT NULL DEFAULT ' + "'gemini-live'" + ',',
    '  model TEXT NOT NULL,',
    '  status TEXT NOT NULL DEFAULT ' + "'active'" + ',',
    '  current_question_id TEXT,',
    '  years_experience INTEGER NOT NULL DEFAULT 0,',
    "  ai_tool_experience TEXT NOT NULL DEFAULT 'basic',",
    '  draft_answers_json TEXT NOT NULL DEFAULT ' + "'{}'" + ',',
    '  transcript_json TEXT NOT NULL DEFAULT ' + "'[]'" + ',',
    "  created_at TEXT NOT NULL DEFAULT (datetime('now')),",
    "  updated_at TEXT NOT NULL DEFAULT (datetime('now')),",
    '  ended_at TEXT',
    ');',
    'CREATE TABLE IF NOT EXISTS answers (',
    '  submission_id TEXT NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,',
    '  question_id TEXT NOT NULL,',
    '  value_json TEXT NOT NULL,',
    '  PRIMARY KEY (submission_id, question_id)',
    ');',
  ].join('\n'),
)

// Additive migration for databases created before ADO story linkage existed.
const assessmentColumnRows = db.prepare('PRAGMA table_info(assessments)').all() as {
  name: string
}[]
const assessmentColumnNames = new Set(assessmentColumnRows.map((row) => row.name))
if (!assessmentColumnNames.has('ado_story_id')) {
  db.exec('ALTER TABLE assessments ADD COLUMN ado_story_id TEXT')
}
if (!assessmentColumnNames.has('ado_story_title')) {
  db.exec('ALTER TABLE assessments ADD COLUMN ado_story_title TEXT')
}
if (!assessmentColumnNames.has('ado_source')) {
  db.exec('ALTER TABLE assessments ADD COLUMN ado_source TEXT')
}

// Additive migration for voice profile columns on older databases.
const voiceColumnRows = db.prepare('PRAGMA table_info(voice_sessions)').all() as { name: string }[]
const voiceColumnNames = new Set(voiceColumnRows.map((row) => row.name))
if (!voiceColumnNames.has('years_experience')) {
  db.exec('ALTER TABLE voice_sessions ADD COLUMN years_experience INTEGER NOT NULL DEFAULT 0')
}
if (!voiceColumnNames.has('ai_tool_experience')) {
  db.exec("ALTER TABLE voice_sessions ADD COLUMN ai_tool_experience TEXT NOT NULL DEFAULT 'basic'")
}

// Additive migration for Teams meeting linkage on assessments.
const assessmentColumnRowsForTeams = db.prepare('PRAGMA table_info(assessments)').all() as {
  name: string
}[]
const assessmentColumnNamesForTeams = new Set(assessmentColumnRowsForTeams.map((row) => row.name))
if (!assessmentColumnNamesForTeams.has('teams_meeting_id')) {
  db.exec('ALTER TABLE assessments ADD COLUMN teams_meeting_id TEXT')
}
if (!assessmentColumnNamesForTeams.has('teams_meeting_title')) {
  db.exec('ALTER TABLE assessments ADD COLUMN teams_meeting_title TEXT')
}
if (!assessmentColumnNamesForTeams.has('teams_source')) {
  db.exec('ALTER TABLE assessments ADD COLUMN teams_source TEXT')
}
