import { NextRequest, NextResponse } from 'next/server';
import { ensureSchema, getSql } from '@/lib/database';
import { isSyncSnapshot } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const unauthorized = () => NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

export async function POST(request: NextRequest) {
  const token = process.env.SYNC_API_TOKEN;
  if (!token || request.headers.get('authorization') !== `Bearer ${token}`) return unauthorized();

  try {
    const payload: unknown = await request.json();
    if (!isSyncSnapshot(payload)) return NextResponse.json({ error: 'Invalid sync payload' }, { status: 400 });

    await ensureSchema();
    const sql = getSql();
    const deviceId = payload.deviceId;

    await sql`INSERT INTO sync_devices (device_id, updated_at) VALUES (${deviceId}, NOW())
      ON CONFLICT (device_id) DO UPDATE SET updated_at = EXCLUDED.updated_at`;

    for (const row of payload.classes) await sql`INSERT INTO classes (device_id, local_id, name, section, semester, created_at)
      VALUES (${deviceId}, ${row.id as number}, ${row.name as string}, ${row.section as string}, ${row.semester as string | null}, ${row.created_at as string})
      ON CONFLICT (device_id, local_id) DO UPDATE SET name = EXCLUDED.name, section = EXCLUDED.section, semester = EXCLUDED.semester`;
    for (const row of payload.students) await sql`INSERT INTO students (device_id, local_id, class_local_id, name, roll_number, student_identifier, is_enrolled, enrolled_at)
      VALUES (${deviceId}, ${row.id as number}, ${row.class_id as number}, ${row.name as string}, ${row.roll_number as string}, ${row.student_id as string | null}, ${Boolean(row.is_enrolled)}, ${row.enrolled_at as string | null})
      ON CONFLICT (device_id, local_id) DO UPDATE SET name = EXCLUDED.name, roll_number = EXCLUDED.roll_number, student_identifier = EXCLUDED.student_identifier, is_enrolled = EXCLUDED.is_enrolled, enrolled_at = EXCLUDED.enrolled_at`;
    for (const row of payload.embeddings) await sql`INSERT INTO face_embeddings (device_id, local_id, student_local_id, embedding, capture_index, created_at)
      VALUES (${deviceId}, ${row.id as number}, ${row.student_id as number}, ${row.embedding as string}, ${row.capture_index as number}, ${row.created_at as string})
      ON CONFLICT (device_id, local_id) DO UPDATE SET embedding = EXCLUDED.embedding, capture_index = EXCLUDED.capture_index`;
    for (const row of payload.attendance) await sql`INSERT INTO attendance (device_id, local_id, class_local_id, attendance_date, photo_uri, created_at)
      VALUES (${deviceId}, ${row.id as number}, ${row.class_id as number}, ${row.date as string}, ${row.photo_uri as string | null}, ${row.created_at as string})
      ON CONFLICT (device_id, local_id) DO UPDATE SET photo_uri = EXCLUDED.photo_uri`;
    for (const row of payload.attendanceRecords) await sql`INSERT INTO attendance_records (device_id, local_id, attendance_local_id, student_local_id, status, confidence, face_box, face_image_uri, created_at)
      VALUES (${deviceId}, ${row.id as number}, ${row.attendance_id as number}, ${row.student_id as number | null}, ${row.status as string}, ${row.confidence as number | null}, ${row.face_box as string | null}, ${row.face_image_uri as string | null}, ${row.created_at as string})
      ON CONFLICT (device_id, local_id) DO UPDATE SET student_local_id = EXCLUDED.student_local_id, status = EXCLUDED.status, confidence = EXCLUDED.confidence, face_box = EXCLUDED.face_box, face_image_uri = EXCLUDED.face_image_uri`;

    return NextResponse.json({ ok: true, synced: { classes: payload.classes.length, students: payload.students.length, embeddings: payload.embeddings.length, attendance: payload.attendance.length, attendanceRecords: payload.attendanceRecords.length } });
  } catch (error) {
    console.error('Sync failed', error);
    return NextResponse.json({ error: 'Unable to persist sync data' }, { status: 500 });
  }
}
