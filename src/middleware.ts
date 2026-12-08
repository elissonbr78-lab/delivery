import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { SESSION_COOKIE_NAME, verifySignedSessionToken } from '@/lib/session-token';

export async function middleware(request: NextRequest) {
    const rawToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    const validPayload = await verifySignedSessionToken(rawToken);
    const isAuthenticated = validPayload !== null;
    const { pathname } = request.nextUrl;

    // Canonicalize /admin/login -> /login so AdminLayout always enforces authentication
    if (pathname === '/admin/login') {
        const target = isAuthenticated ? '/admin' : '/login';
        return NextResponse.redirect(new URL(target, request.url));
    }

    // If already validly logged in and visiting login, go directly to /admin
    if (pathname === '/login' && isAuthenticated) {
        return NextResponse.redirect(new URL('/admin', request.url));
    }

    // Protect all /admin routes
    if (pathname.startsWith('/admin')) {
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
