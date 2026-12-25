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
  // Agents that ask for Markdown get the llms.txt summary of the site instead of HTML.
  const isPublicHome = req.nextUrl.pathname === '/landing';
  if (isPublicHome && req.headers.get('accept')?.includes('text/markdown')) {
    const url = req.nextUrl.clone();
    url.pathname = '/llms.txt';
    return NextResponse.rewrite(url, { headers: { Vary: 'Accept' } });
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/', '/landing'],
};
