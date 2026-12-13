import { NextRequest, NextResponse } from 'next/server';

export function middleware(req: NextRequest) {
  // Support Google OAuth redirect_uri configured at root (e.g., https://castwave.tech)
  if (
    req.nextUrl.pathname === '/' &&
    req.nextUrl.searchParams.has('code') &&
    req.nextUrl.searchParams.has('state') &&
    req.cookies.has('cw_google_oauth')
  ) {
    const url = req.nextUrl.clone();
    url.pathname = '/api/auth/google/callback';
    return NextResponse.rewrite(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/'],
};
