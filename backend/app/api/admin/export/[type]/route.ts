import { NextResponse } from 'next/server';
import { getAdminSession, getExportRows } from '@/lib/admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function escapeXml(value: unknown) {
  return String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;');
}

function spreadsheetXml(rows: Record<string, unknown>[], title: string) {
  const columns = rows.length ? Object.keys(rows[0]) : [];
  const cell = (value: unknown) => `<Cell><Data ss:Type="String">${escapeXml(value)}</Data></Cell>`;
  return `<?xml version="1.0"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="${escapeXml(title)}"><Table><Row>${columns.map(cell).join('')}</Row>${rows.map(row => `<Row>${columns.map(column => cell(row[column])).join('')}</Row>`).join('')}</Table></Worksheet></Workbook>`;
}

export async function GET(_request: Request, context: RouteContext<'/api/admin/export/[type]'>) {
  if (!await getAdminSession()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { type } = await context.params;
  if (type !== 'attendance' && type !== 'students') return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const rows = await getExportRows(type);
  const date = new Date().toISOString().slice(0, 10);
  return new NextResponse(spreadsheetXml(rows as Record<string, unknown>[], type === 'attendance' ? 'Attendance' : 'Students'), {
    headers: {
      'Content-Type': 'application/vnd.ms-excel; charset=utf-8',
      'Content-Disposition': `attachment; filename="facescan-${type}-${date}.xls"`,
      'Cache-Control': 'no-store',
    },
  });
}
