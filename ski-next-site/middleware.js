import { NextResponse } from 'next/server';
import { HOME_COOKIE, HOME_MAX_AGE, chooseHomeVariant, validHomeVariant } from './app/lib/homepage-experiment';

export function middleware(request) {
  const existing = validHomeVariant(request.cookies.get(HOME_COOKIE)?.value);
  const random = new Uint32Array(1);
  if (!existing) crypto.getRandomValues(random);
  const variant = chooseHomeVariant(existing, random[0] / 0x100000000);
  const requestHeaders = new Headers(request.headers);
  // Always replace client-supplied values; only this assignment chooses the page.
  requestHeaders.set('x-ski-home-variant', variant);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  if (!existing) response.cookies.set(HOME_COOKIE, variant, {
    maxAge: HOME_MAX_AGE, path: '/', sameSite: 'lax',
    secure: request.nextUrl.protocol === 'https:',
  });
  // A shared CDN response must never show one visitor's assignment to another.
  response.headers.set('Cache-Control', 'private, no-store, max-age=0');
  return response;
}

export const config = { matcher: ['/'] };
