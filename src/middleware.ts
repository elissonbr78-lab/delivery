import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { SESSION_COOKIE_NAME, verifySignedSessionToken } from '@/lib/session-token';

export async function middleware(request: NextRequest) {
    const rawToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    const validPayload = await verifySignedSessionToken(rawToken);
    const isAuthenticated = validPayload !== null;
    const { pathname } = request.nextUrl;

    // If already validly logged in and visiting login, go directly to /admin
    if ((pathname === '/login' || pathname === '/admin/login') && isAuthenticated) {
        return NextResponse.redirect(new URL('/admin', request.url));
    }

    // Protect all /admin routes except /admin/login
    if (pathname.startsWith('/admin') && pathname !== '/admin/login') {
        if (!isAuthenticated) {
            const response = NextResponse.redirect(new URL('/login', request.url));
            if (rawToken) {
                response.cookies.delete(SESSION_COOKIE_NAME);
            }
            return response;
        }
    }

    return NextResponse.next();
}

export const config = {
    matcher: ['/admin/:path*', '/login'],
};
