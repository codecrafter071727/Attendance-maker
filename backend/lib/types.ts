export type SyncRow = Record<string, unknown>;

export type SyncSnapshot = {
  deviceId: string;
  classes: SyncRow[];
  students: SyncRow[];
  embeddings: SyncRow[];
  attendance: SyncRow[];
  attendanceRecords: SyncRow[];
};

export function isSyncSnapshot(value: unknown): value is SyncSnapshot {
  if (!value || typeof value !== 'object') return false;
  const snapshot = value as Record<string, unknown>;
  return typeof snapshot.deviceId === 'string' && snapshot.deviceId.length > 0
    && ['classes', 'students', 'embeddings', 'attendance', 'attendanceRecords'].every(key => Array.isArray(snapshot[key]));
}
