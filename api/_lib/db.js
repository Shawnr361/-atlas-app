// api/_lib/db.js: ATLAS's saved data. One Postgres table holds every entity
// (memories, goals, skills, installed modules...) as JSON, so new entity types need no migration.
import { neon } from '@neondatabase/serverless';

export const dbUrl = () => process.env.DATABASE_URL || process.env.POSTGRES_URL || '';
let sql = null;
let ready = null;

export async function db() {
  if (!dbUrl()) return null;
  if (!sql) sql = neon(dbUrl());
  if (!ready) {
    ready = sql`CREATE TABLE IF NOT EXISTS atlas_records (
      entity text NOT NULL,
      id text NOT NULL,
      data jsonb NOT NULL,
      updated_at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (entity, id)
    )`.catch((e) => { ready = null; throw e; });
  }
  await ready;
  return sql;
}
