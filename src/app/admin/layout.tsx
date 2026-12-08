import { redirect } from 'next/navigation';
import { AdminNav } from '@/components/admin/admin-header';
import { getCurrentAdminSession } from '@/app/admin/auth';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const session = await getCurrentAdminSession();
    if (!session) {
        redirect('/login');
    }

    return (
        <div className="min-h-screen bg-[#FAF7F2] text-[#221E1B] flex flex-col md:flex-row">
            {/* Responsive Navigation (Sidebar on desktop, Topbar + Drawer on mobile/tablet) */}
            <AdminNav
                currentUser={{
                    name: session.name,
                    email: session.email,
                    role: session.role,
                }}
            />

            {/* Main Content Area */}
            <main className="flex-1 md:ml-64 p-4 sm:p-6 md:p-8 bg-[#FAF7F2] overflow-x-hidden">
                <div className="max-w-6xl mx-auto">
                    {children}
                </div>
            </main>
        </div>
    );
}
