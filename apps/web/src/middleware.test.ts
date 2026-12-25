import { NextRequest } from 'next/server';
import { expect, test } from 'vitest';
import { middleware } from './middleware';

function visit(url: string, cookie = '') {
  return middleware(new NextRequest(url, { headers: cookie ? { cookie } : {} }));
}

test('serves the dashboard directly at the root even without a session cookie', () => {
  const res = visit('https://example.com/');
  expect(res.headers.get('location')).toBeNull();
});

test.each(['cw_session=x', 'sb-ref-auth-token=x', 'sb-ref-auth-token.0=x'])(
  'keeps the dashboard at the root when %s is present',
  (cookie) => {
    expect(visit('https://example.com/', cookie).headers.get('location')).toBeNull();
  }
);

test('still forwards the Google OAuth callback received at the root', () => {
  const res = visit('https://example.com/?code=a&state=b', 'cw_google_oauth=x');
  expect(res.headers.get('x-middleware-rewrite')).toContain('/api/auth/google/callback');
});

test('serves the Markdown summary at /landing when an agent asks for it', () => {
  const res = middleware(new NextRequest('https://example.com/landing', { headers: { accept: 'text/markdown' } }));
  expect(res.headers.get('x-middleware-rewrite')).toContain('/llms.txt');
});

test('serves normal HTML to browsers on the landing page', () => {
  expect(visit('https://example.com/landing').headers.get('x-middleware-rewrite')).toBeNull();
});
