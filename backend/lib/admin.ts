import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';
import { ensureSchema, getSql } from '@/lib/database';

const SESSION_COOKIE = 'facescan_admin_session';
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;
const FALLBACK_ADMIN_EMAIL = 'admin@facescan.local';
const FALLBACK_ADMIN_PASSWORD = 'FaceScan@2026';

export async function ensureDefaultAdmin() {
  const emailFromEnv = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const passwordFromEnv = process.env.ADMIN_PASSWORD;
  const isConfigured = Boolean(emailFromEnv && passwordFromEnv);

  if (!isConfigured && process.env.NODE_ENV === 'production') {
    throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD must be configured in production');
  }

  // Prefer env credentials; fall back to local-only defaults outside production.
  const email = (emailFromEnv || FALLBACK_ADMIN_EMAIL).trim().toLowerCase();
  const password = passwordFromEnv || FALLBACK_ADMIN_PASSWORD;

  await ensureSchema();
  const sql = getSql();
  const [existing] = await sql`SELECT email, password_hash FROM admin_users WHERE email = ${email}`;

  if (!existing) {
    const passwordHash = await bcrypt.hash(password, 12);
    await sql`INSERT INTO admin_users (email, password_hash) VALUES (${email}, ${passwordHash})`;
  } else if (isConfigured) {
    // Rotate the hash when ADMIN_PASSWORD changes (insert-only left stale passwords).
    const matches = await bcrypt.compare(password, existing.password_hash as string);
    if (!matches) {
      const passwordHash = await bcrypt.hash(password, 12);
      await sql`UPDATE admin_users SET password_hash = ${passwordHash} WHERE email = ${email}`;
      await sql`DELETE FROM admin_sessions WHERE email = ${email}`;
    }
  }

  // Drop the leftover local test account once a real admin email is configured.
  if (isConfigured && email !== FALLBACK_ADMIN_EMAIL) {
    await sql`DELETE FROM admin_users WHERE email = ${FALLBACK_ADMIN_EMAIL}`;
  }
}

export async function verifyAdmin(email: string, password: string) {
  await ensureDefaultAdmin();
  const sql = getSql();
  const [admin] = await sql`SELECT email, password_hash FROM admin_users WHERE email = ${email}`;
  if (!admin) return false;
  return bcrypt.compare(password, admin.password_hash as string);
}

export async function createAdminSession(email: string) {
  const token = crypto.randomUUID().replaceAll('-', '') + crypto.randomUUID().replaceAll('-', '');
  const sql = getSql();
  await sql`INSERT INTO admin_sessions (token, email, expires_at) VALUES (${token}, ${email}, NOW() + INTERVAL '7 days')`;
  return token;
}

export async function getAdminSession() {
  await ensureSchema();
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const sql = getSql();
  const [session] = await sql`SELECT email FROM admin_sessions WHERE token = ${token} AND expires_at > NOW()`;
  return session?.email as string | undefined;
}

export async function getDashboardData() {
  await ensureSchema();
  const sql = getSql();
  const [totals] = await sql`SELECT
    (SELECT COUNT(*) FROM sync_devices) AS devices,
    (SELECT COUNT(*) FROM classes) AS classes,
    (SELECT COUNT(*) FROM students) AS students,
    (SELECT COUNT(*) FROM face_embeddings) AS embeddings,
    (SELECT COUNT(*) FROM attendance) AS attendance,
    (SELECT COUNT(*) FROM attendance_records WHERE status = 'present') AS present_records,
    (SELECT COUNT(*) FROM attendance_records WHERE status = 'absent') AS absent_records,
    (SELECT COUNT(*) FROM attendance_records WHERE status IN ('uncertain', 'unknown')) AS review_records`;
  const classes = await sql`SELECT c.device_id, c.local_id, c.name, c.section, c.semester,
    COUNT(DISTINCT s.local_id) AS student_count,
    COUNT(DISTINCT fe.local_id) AS embedding_count,
    COUNT(DISTINCT a.local_id) AS attendance_count,
    MAX(a.attendance_date) AS last_attendance
    FROM classes c
    LEFT JOIN students s ON s.device_id = c.device_id AND s.class_local_id = c.local_id
    LEFT JOIN face_embeddings fe ON fe.device_id = c.device_id AND fe.student_local_id = s.local_id
    LEFT JOIN attendance a ON a.device_id = c.device_id AND a.class_local_id = c.local_id
    GROUP BY c.device_id, c.local_id, c.name, c.section, c.semester
    ORDER BY last_attendance DESC NULLS LAST, c.name ASC`;
  const activity = await sql`SELECT a.device_id, a.local_id, a.attendance_date, c.name AS class_name,
    COUNT(ar.local_id) FILTER (WHERE ar.status = 'present') AS present_count,
    COUNT(ar.local_id) FILTER (WHERE ar.status = 'absent') AS absent_count,
    COUNT(ar.local_id) FILTER (WHERE ar.status IN ('uncertain', 'unknown')) AS review_count
    FROM attendance a
    JOIN classes c ON c.device_id = a.device_id AND c.local_id = a.class_local_id
    LEFT JOIN attendance_records ar ON ar.device_id = a.device_id AND ar.attendance_local_id = a.local_id
    GROUP BY a.device_id, a.local_id, a.attendance_date, c.name
    ORDER BY a.attendance_date DESC, a.local_id DESC LIMIT 20`;
  const devices = await sql`SELECT d.device_id, d.updated_at, COUNT(DISTINCT c.local_id) AS class_count,
    COUNT(DISTINCT s.local_id) AS student_count
    FROM sync_devices d
    LEFT JOIN classes c ON c.device_id = d.device_id
    LEFT JOIN students s ON s.device_id = d.device_id
    GROUP BY d.device_id, d.updated_at
    ORDER BY d.updated_at DESC`;
  const students = await sql`SELECT s.device_id, s.local_id, s.name, s.roll_number, s.student_identifier,
    s.is_enrolled, s.enrolled_at, c.name AS class_name, c.section, c.semester,
    COUNT(ar.local_id) FILTER (WHERE ar.status = 'present') AS present_count,
    COUNT(ar.local_id) FILTER (WHERE ar.status = 'absent') AS absent_count,
    COUNT(ar.local_id) AS marked_count
    FROM students s
    JOIN classes c ON c.device_id = s.device_id AND c.local_id = s.class_local_id
    LEFT JOIN attendance_records ar ON ar.device_id = s.device_id AND ar.student_local_id = s.local_id
    GROUP BY s.device_id, s.local_id, s.name, s.roll_number, s.student_identifier, s.is_enrolled, s.enrolled_at,
      c.name, c.section, c.semester
    ORDER BY c.name ASC, s.roll_number ASC, s.name ASC`;
  const trend = await sql`SELECT a.attendance_date,
    COUNT(ar.local_id) FILTER (WHERE ar.status = 'present') AS present_count,
    COUNT(ar.local_id) FILTER (WHERE ar.status = 'absent') AS absent_count,
    COUNT(ar.local_id) FILTER (WHERE ar.status IN ('uncertain', 'unknown')) AS review_count
    FROM attendance a
    LEFT JOIN attendance_records ar ON ar.device_id = a.device_id AND ar.attendance_local_id = a.local_id
    GROUP BY a.attendance_date
    ORDER BY a.attendance_date DESC LIMIT 14`;
  return { totals: totals as Record<string, number>, classes, activity, devices, students, trend: trend.reverse() };
}

export async function getExportRows(type: 'attendance' | 'students') {
  await ensureSchema();
  const sql = getSql();
  if (type === 'students') return sql`SELECT s.device_id AS "Device", c.name AS "Class", c.section AS "Section", c.semester AS "Semester",
    s.name AS "Student name", s.roll_number AS "Roll number", s.student_identifier AS "Student ID",
    CASE WHEN s.is_enrolled THEN 'Yes' ELSE 'No' END AS "Face enrolled", s.enrolled_at AS "Enrolled at",
    COUNT(ar.local_id) FILTER (WHERE ar.status = 'present') AS "Present records",
    COUNT(ar.local_id) FILTER (WHERE ar.status = 'absent') AS "Absent records",
    COUNT(ar.local_id) AS "Total marked", CASE WHEN COUNT(ar.local_id) = 0 THEN NULL
      ELSE ROUND(100.0 * COUNT(ar.local_id) FILTER (WHERE ar.status = 'present') / COUNT(ar.local_id), 1) END AS "Attendance %"
    FROM students s JOIN classes c ON c.device_id = s.device_id AND c.local_id = s.class_local_id
    LEFT JOIN attendance_records ar ON ar.device_id = s.device_id AND ar.student_local_id = s.local_id
    GROUP BY s.device_id, s.local_id, c.name, c.section, c.semester
    ORDER BY c.name, s.roll_number, s.name`;
  return sql`SELECT a.device_id AS "Device", a.attendance_date AS "Date", c.name AS "Class", c.section AS "Section",
    c.semester AS "Semester", s.name AS "Student name", s.roll_number AS "Roll number", s.student_identifier AS "Student ID",
    ar.status AS "Status", ar.confidence AS "Confidence", ar.created_at AS "Recorded at"
    FROM attendance_records ar JOIN attendance a ON a.device_id = ar.device_id AND a.local_id = ar.attendance_local_id
    JOIN classes c ON c.device_id = a.device_id AND c.local_id = a.class_local_id
    LEFT JOIN students s ON s.device_id = ar.device_id AND s.local_id = ar.student_local_id
    ORDER BY a.attendance_date DESC, c.name, s.roll_number, ar.local_id`;
}

export const adminSession = { cookieName: SESSION_COOKIE, maxAge: SESSION_MAX_AGE_SECONDS };
