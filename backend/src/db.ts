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
    'CREATE TABLE IF NOT EXISTS answers (',
    '  submission_id TEXT NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,',
    '  question_id TEXT NOT NULL,',
    '  value_json TEXT NOT NULL,',
    '  PRIMARY KEY (submission_id, question_id)',
    ');',
  ].join('\n'),
)
