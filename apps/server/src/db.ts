import { DatabaseSync } from 'node:sqlite';

const SCHEMA = `
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS utenti (
  id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, password TEXT NOT NULL,
  pseudonimo TEXT NOT NULL UNIQUE COLLATE NOCASE, verificato INTEGER NOT NULL DEFAULT 0, creato TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessioni (
  hash TEXT PRIMARY KEY, utente TEXT NOT NULL REFERENCES utenti(id) ON DELETE CASCADE, scade INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS token (
  hash TEXT PRIMARY KEY, utente TEXT NOT NULL REFERENCES utenti(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL, scade INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS sync_token (
  hash TEXT PRIMARY KEY, utente TEXT NOT NULL UNIQUE REFERENCES utenti(id) ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS punteggi (
  utente TEXT PRIMARY KEY REFERENCES utenti(id) ON DELETE CASCADE,
  punti INTEGER NOT NULL, streak INTEGER NOT NULL, competitiva INTEGER NOT NULL,
  rif_punti INTEGER NOT NULL, rif_quando INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS profili (
  utente TEXT PRIMARY KEY REFERENCES utenti(id) ON DELETE CASCADE, dati TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS metriche (
  utente TEXT NOT NULL REFERENCES utenti(id) ON DELETE CASCADE, settimana TEXT NOT NULL,
  mtvd REAL, mda REAL, recidiva REAL, n INTEGER NOT NULL, PRIMARY KEY (utente, settimana));
`;

export function apriDb(percorso: string): DatabaseSync {
  const db = new DatabaseSync(percorso);
  db.exec(SCHEMA);
  return db;
}
