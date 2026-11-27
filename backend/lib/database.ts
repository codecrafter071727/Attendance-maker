import { neon } from '@neondatabase/serverless';

function getSql() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL is not configured');
  return neon(databaseUrl);
}

let initialized = false;

export async function ensureSchema() {
  if (initialized) return;
  const sql = getSql();
  await sql`CREATE TABLE IF NOT EXISTS sync_devices (
    device_id TEXT PRIMARY KEY,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`;
  await sql`CREATE TABLE IF NOT EXISTS classes (
    device_id TEXT NOT NULL REFERENCES sync_devices(device_id) ON DELETE CASCADE,
    local_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    section TEXT NOT NULL,
    semester TEXT,
    created_at TEXT NOT NULL,
    PRIMARY KEY (device_id, local_id)
  )`;
  await sql`CREATE TABLE IF NOT EXISTS students (
    device_id TEXT NOT NULL REFERENCES sync_devices(device_id) ON DELETE CASCADE,
    local_id INTEGER NOT NULL,
    class_local_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    roll_number TEXT NOT NULL,
    student_identifier TEXT,
    is_enrolled BOOLEAN NOT NULL DEFAULT FALSE,
    enrolled_at TEXT,
    PRIMARY KEY (device_id, local_id)
  )`;
  await sql`CREATE TABLE IF NOT EXISTS face_embeddings (
    device_id TEXT NOT NULL REFERENCES sync_devices(device_id) ON DELETE CASCADE,
    local_id INTEGER NOT NULL,
    student_local_id INTEGER NOT NULL,
    embedding TEXT NOT NULL,
    capture_index INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    PRIMARY KEY (device_id, local_id)
  )`;
  await sql`CREATE TABLE IF NOT EXISTS attendance (
    device_id TEXT NOT NULL REFERENCES sync_devices(device_id) ON DELETE CASCADE,
    local_id INTEGER NOT NULL,
    class_local_id INTEGER NOT NULL,
    attendance_date DATE NOT NULL,
    photo_uri TEXT,
    created_at TEXT NOT NULL,
    PRIMARY KEY (device_id, local_id)
  )`;
  await sql`CREATE TABLE IF NOT EXISTS attendance_records (
    device_id TEXT NOT NULL REFERENCES sync_devices(device_id) ON DELETE CASCADE,
    local_id INTEGER NOT NULL,
    attendance_local_id INTEGER NOT NULL,
    student_local_id INTEGER,
    status TEXT NOT NULL,
    confidence DOUBLE PRECISION,
    face_box TEXT,
    face_image_uri TEXT,
    created_at TEXT NOT NULL,
    PRIMARY KEY (device_id, local_id)
  )`;
  await sql`CREATE INDEX IF NOT EXISTS students_device_class_idx ON students (device_id, class_local_id)`;
  await sql`CREATE INDEX IF NOT EXISTS attendance_device_class_idx ON attendance (device_id, class_local_id, attendance_date DESC)`;
  await sql`CREATE TABLE IF NOT EXISTS admin_users (
    email TEXT PRIMARY KEY,
    password_hash TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`;
  await sql`CREATE TABLE IF NOT EXISTS admin_sessions (
    token TEXT PRIMARY KEY,
    email TEXT NOT NULL REFERENCES admin_users(email) ON DELETE CASCADE,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`;
  await sql`CREATE INDEX IF NOT EXISTS admin_sessions_expiry_idx ON admin_sessions (expires_at)`;
  initialized = true;
}

export { getSql };
