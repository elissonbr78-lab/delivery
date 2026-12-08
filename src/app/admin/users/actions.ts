'use server';

import { revalidatePath } from 'next/cache';
import { requireAdminRole, requireAdminSession } from '@/app/admin/auth';
import {
    createUser,
    deleteUser,
    listUsers,
    resetUserPassword,
    updateUserAccess,
    UserServiceError,
} from '@/services/user-service';
import type { AdminUser, UserRole } from '@/types';

function formatActionError(error: unknown, fallback: string): string {
    if (error instanceof UserServiceError) {
        return error.message;
    }
    if (error instanceof Error && error.message.startsWith('Accès refusé')) {
        return error.message;
    }
    console.error('[users/actions] Error:', error);
    return fallback;
}

export async function getAdminUsers(): Promise<AdminUser[]> {
    const session = await requireAdminSession();
    return listUsers(session.organizationId);
}

export async function createUserAction(formData: FormData): Promise<
    { success: true; user: AdminUser } | { success: false; error: string }
> {
    try {
        const session = await requireAdminRole();
        const name = String(formData.get('name') || '');
        const email = String(formData.get('email') || '');
        const password = String(formData.get('password') || '');
        const confirmPassword = String(formData.get('confirm_password') || '');
        const role = String(formData.get('role') || 'staff');

        if (password !== confirmPassword) {
            return { success: false, error: 'Les mots de passe ne correspondent pas.' };
        }

        const user = await createUser({
            organizationId: session.organizationId,
            name,
            email,
            password,
            role,
            createdBy: session.userId,
        });

        revalidatePath('/admin/users');
        revalidatePath('/admin/settings');
        return { success: true, user };
    } catch (error) {
        return {
            success: false,
            error: formatActionError(error, "Erreur lors de la création de l'utilisateur."),
        };
    }
}

export async function updateUserAccessAction(input: {
    userId: string;
    role?: UserRole;
    active?: boolean;
}): Promise<{ success: true; user: AdminUser } | { success: false; error: string }> {
    try {
        const session = await requireAdminRole();
        const user = await updateUserAccess({
            organizationId: session.organizationId,
            targetUserId: input.userId,
            actorUserId: session.userId,
            role: input.role,
            active: input.active,
        });

        revalidatePath('/admin/users');
        revalidatePath('/admin/settings');
        return { success: true, user };
    } catch (error) {
        return {
            success: false,
            error: formatActionError(error, "Impossible de mettre à jour cet utilisateur."),
        };
    }
}

export async function resetUserPasswordAction(input: {
    userId: string;
    newPassword: string;
    confirmPassword: string;
}): Promise<{ success: true } | { success: false; error: string }> {
    try {
        const session = await requireAdminRole();
        if (input.newPassword !== input.confirmPassword) {
            return { success: false, error: 'Les mots de passe ne correspondent pas.' };
        }

        await resetUserPassword({
            organizationId: session.organizationId,
            targetUserId: input.userId,
            newPassword: input.newPassword,
        });

        revalidatePath('/admin/users');
        return { success: true };
    } catch (error) {
        return {
            success: false,
            error: formatActionError(error, 'Impossible de réinitialiser le mot de passe.'),
        };
    }
}

export async function deleteUserAction(
    userId: string
): Promise<{ success: true } | { success: false; error: string }> {
    try {
        const session = await requireAdminRole();
        await deleteUser({
            organizationId: session.organizationId,
            targetUserId: userId,
            actorUserId: session.userId,
        });

        revalidatePath('/admin/users');
        revalidatePath('/admin/settings');
        return { success: true };
    } catch (error) {
        return {
            success: false,
            error: formatActionError(error, "Impossible de supprimer l'utilisateur."),
        };
    }
}

