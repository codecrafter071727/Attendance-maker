import { NextRequest, NextResponse } from 'next/server';
import { adminSession } from '@/lib/admin';

export async function POST(request: NextRequest) {
  const response = NextResponse.redirect(new URL('/login', request.url));
  response.cookies.set({ name: adminSession.cookieName, value: '', path: '/', maxAge: 0 });
  return response;
}
