'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import {
    SESSION_COOKIE_NAME,
    SESSION_DURATION_SECONDS,
} from '@/lib/session-token';
import {
    authenticateUser,
    revokeSessionByToken,
    verifySessionFromToken,
} from '@/services/user-service';
import type { AuthSession } from '@/types';

export async function getCurrentAdminSession(): Promise<AuthSession | null> {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return null;
    return verifySessionFromToken(token);
}

export async function isAdminAuthenticated(): Promise<boolean> {
    const session = await getCurrentAdminSession();
    return session !== null;
}

export async function requireAdminSession(): Promise<AuthSession> {
    const session = await getCurrentAdminSession();
    if (!session) {
        throw new Error('Accès refusé : session administrateur requise.');
    }
    return session;
}

export async function requireAdminRole(): Promise<AuthSession> {
    const session = await requireAdminSession();
    if (session.role !== 'admin') {
        throw new Error('Accès refusé : droits administrateur requis pour cette action.');
    }
    return session;
}

export async function loginAdmin(formData: FormData) {
    const email = String(formData.get('email') || '').trim().toLowerCase();
    const password = String(formData.get('password') || '');

    if (!email || !password) {
        return { error: 'Veuillez renseigner votre adresse e-mail et votre mot de passe.' };
    }

    try {
        const result = await authenticateUser(email, password);
        if ('error' in result) {
            return { error: result.error };
        }

        const cookieStore = await cookies();
        cookieStore.set(SESSION_COOKIE_NAME, result.token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            maxAge: SESSION_DURATION_SECONDS,
            path: '/',
        });

        return { success: true };
    } catch (error) {
        console.error('[auth] Login error:', error);
        return { error: 'Impossible de vérifier vos identifiants pour le moment.' };
    }
}

export async function logoutAdmin(): Promise<void> {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (token) {
        await revokeSessionByToken(token);
    }
    cookieStore.delete(SESSION_COOKIE_NAME);
    redirect('/login');
}
