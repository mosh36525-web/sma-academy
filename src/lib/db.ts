import { Pool } from "pg";

declare global {
  var __smaPgPool: Pool | undefined;
}

const connectionString = process.env.DATABASE_URL;

export const pool =
  global.__smaPgPool ||
  new Pool({
    connectionString,
    ssl: connectionString?.includes("localhost")
      ? false
      : { rejectUnauthorized: false },
  });

if (process.env.NODE_ENV !== "production") {
  global.__smaPgPool = pool;
}

let initialized = false;

export async function initDatabase() {
  if (initialized) return;
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not configured");
  }

  await pool.query(`
    CREATE TABLE IF NOT EXISTS players (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      age_group TEXT NOT NULL,
      position TEXT NOT NULL,
      phone TEXT DEFAULT '',
      subscription_status TEXT DEFAULT 'ACTIVE',
      subscription_until TEXT DEFAULT '',
      attendance_rate INTEGER DEFAULT 100,
      technical_rating NUMERIC(3,1) DEFAULT 8.0,
      physical_rating NUMERIC(3,1) DEFAULT 8.0,
      discipline_rating NUMERIC(3,1) DEFAULT 8.5,
      coach_notes TEXT DEFAULT '',
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS callups (
      id TEXT PRIMARY KEY,
      match_title TEXT NOT NULL,
      match_date TEXT NOT NULL,
      location TEXT NOT NULL,
      notes TEXT DEFAULT '',
      player_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
      responses JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS coaches (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      specialty TEXT DEFAULT 'مدرب عام',
      age_group TEXT DEFAULT 'جميع الفئات',
      phone TEXT DEFAULT '',
      access_code TEXT UNIQUE NOT NULL,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS admins (
      email TEXT PRIMARY KEY,
      role TEXT NOT NULL DEFAULT 'ADMIN',
      added_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS gallery (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      caption TEXT DEFAULT '',
      image_url TEXT NOT NULL,
      tag TEXT DEFAULT 'الأكاديمية',
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS trial_requests (
      id SERIAL PRIMARY KEY,
      player_name TEXT NOT NULL,
      age_info TEXT NOT NULL,
      phone TEXT NOT NULL,
      notes TEXT DEFAULT '',
      status TEXT DEFAULT 'PENDING',
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    INSERT INTO admins (email, role, added_at)
    VALUES ('mosh36525@gmail.com', 'SUPER_ADMIN', '2026-11-28')
    ON CONFLICT (email) DO NOTHING;
  `);

  await pool.query(`
    ALTER TABLE players ADD COLUMN IF NOT EXISTS access_code TEXT DEFAULT '';
    ALTER TABLE players ADD COLUMN IF NOT EXISTS avatar_url TEXT DEFAULT '';
    ALTER TABLE players ADD COLUMN IF NOT EXISTS coach_name TEXT DEFAULT '';
  `);
  initialized = true;
}


