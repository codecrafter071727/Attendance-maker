import { NextRequest, NextResponse } from 'next/server';
import { adminSession, createAdminSession, verifyAdmin } from '@/lib/admin';

export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json();
    const { email, password } = body as { email?: unknown; password?: unknown };
    if (typeof email !== 'string' || typeof password !== 'string') return NextResponse.json({ error: 'Email and password are required' }, { status: 400 });
    const isValid = await verifyAdmin(email.trim().toLowerCase(), password);
    if (!isValid) return NextResponse.json({ error: 'Incorrect email or password' }, { status: 401 });
    const token = await createAdminSession(email.trim().toLowerCase());
    const response = NextResponse.json({ ok: true });
    response.cookies.set({ name: adminSession.cookieName, value: token, httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: adminSession.maxAge });
    return response;
  } catch (error) {
    console.error('Admin login failed', error);
    return NextResponse.json({ error: 'Login is not configured yet' }, { status: 500 });
  }
}
