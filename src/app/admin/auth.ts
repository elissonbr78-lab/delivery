'use server';

import { cookies } from 'next/headers';

export async function isAdminAuthenticated(): Promise<boolean> {
    const cookieStore = await cookies();
    return cookieStore.get('admin_session')?.value === 'true';
}

export async function requireAdminSession(): Promise<void> {
    const authenticated = await isAdminAuthenticated();
    if (!authenticated) {
        throw new Error('Accès refusé : session administrateur requise.');
    }
}

export async function loginAdmin(formData: FormData) {
    const email = (formData.get('email') as string || '').trim().toLowerCase();
    const password = (formData.get('password') as string || '').trim();

    // Check credentials (accepts admin@faitmain.com, admin@kaitmain.com, admin@saveurlegere.ch, or admin)
    const validEmails = [
        'admin@faitmain.com',
        'admin@kaitmain.com',
        'admin@saveurlegere.ch',
        'admin@saveur.ch',
        'admin'
    ];

    if (
        (validEmails.includes(email) || email.startsWith('admin')) &&
        (password === 'admin123' || password === 'admin')
    ) {
        const cookieStore = await cookies();
        cookieStore.set('admin_session', 'true', {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            maxAge: 60 * 60 * 24 * 7, // 1 week
            path: '/',
        });
        return { success: true };
    } else {
        return { error: 'Identifiants invalides. Utilisez admin@faitmain.com et admin123.' };
    }
}

export async function logoutAdmin(): Promise<void> {
    const cookieStore = await cookies();
    cookieStore.delete('admin_session');
}
