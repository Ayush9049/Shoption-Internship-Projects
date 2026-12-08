import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 1. Bypass static assets, internal Next.js files, login page, and public images
  if (
    pathname === '/login' ||
    pathname.startsWith('/login') ||
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api') ||
    pathname === '/favicon.ico' ||
    pathname === '/icon.png' ||
    pathname === '/apple-icon.png' ||
    pathname.endsWith('.png') ||
    pathname.endsWith('.jpg') ||
    pathname.endsWith('.svg') ||
    pathname.endsWith('.ico')
  ) {
    return NextResponse.next();
  }

  // 2. Check for authentication tokens from cookies
  const ownerToken = request.cookies.get('owner_token')?.value;
  const leadlensToken = request.cookies.get('leadlens_access_token')?.value;
  const clientToken = request.cookies.get('client_token')?.value;
  const isAuthenticated = Boolean(ownerToken || leadlensToken || clientToken);

  // 3. For protected pages (like root '/' or admin pages), if user is not authenticated, redirect to /login
  if (!isAuthenticated) {
    const loginUrl = new URL('/login', request.url);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico, images
     */
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
};
