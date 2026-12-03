import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
    const session = request.cookies.get('admin_session');

    // If already logged in and visiting login, go directly to /admin
    if ((request.nextUrl.pathname === '/login' || request.nextUrl.pathname === '/admin/login') && session) {
        return NextResponse.redirect(new URL('/admin', request.url));
    }

    // Check if we are on a protected admin route
    if (request.nextUrl.pathname.startsWith('/admin')) {
        // allow access to login page
        if (request.nextUrl.pathname === '/admin/login') {
            return NextResponse.next();
        }

        // check for session cookie
        if (!session) {
            return NextResponse.redirect(new URL('/login', request.url));
        }
    }

    return NextResponse.next();
}

export const config = {
    matcher: ['/admin/:path*', '/login'],
};
