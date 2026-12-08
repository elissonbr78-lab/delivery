import { redirect } from 'next/navigation';
import { getCurrentAdminSession } from '@/app/admin/auth';
import { getAdminUsers } from '@/app/admin/users/actions';
import { UsersManager } from '@/components/admin/users-manager';

export const dynamic = 'force-dynamic';

export default async function UsersPage() {
    const session = await getCurrentAdminSession();
    if (!session) {
        redirect('/login');
    }
    if (session.role !== 'admin') {
        redirect('/admin');
    }

    const users = await getAdminUsers();

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-3xl font-extrabold text-[#221E1B] tracking-tight font-serif">
                    Utilisateurs &amp; Accès
                </h1>
                <p className="text-[#6F665E] text-sm mt-1">
                    Créez des comptes individuels, gérez les rôles et révoquez les accès en toute
                    sécurité.
                </p>
            </div>

            <UsersManager
                initialUsers={users}
                currentUserId={session.userId}
                currentUserRole={session.role}
            />
        </div>
    );
}

