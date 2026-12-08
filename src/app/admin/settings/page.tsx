import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Users, ArrowRight, ShieldCheck } from 'lucide-react';
import { getSettings } from '@/app/admin/actions';
import { getCurrentAdminSession } from '@/app/admin/auth';
import { getAdminUsers } from '@/app/admin/users/actions';
import { SettingsForm } from '@/components/admin/settings-form';

export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
    const session = await getCurrentAdminSession();
    if (!session) {
        redirect('/login');
    }
    if (session.role !== 'admin') {
        redirect('/admin');
    }

    const [settings, users] = await Promise.all([getSettings(), getAdminUsers()]);
    const activeCount = users.filter((u) => u.active).length;

    return (
        <div className="space-y-8">
            <div>
                <h1 className="text-3xl font-extrabold text-[#221E1B] tracking-tight font-serif">
                    Paramètres
                </h1>
                <p className="text-[#6F665E] text-sm mt-1">
                    Configurez les coordonnées du restaurant, le numéro WhatsApp suisse (+41) et les
                    accès utilisateurs.
                </p>
            </div>

            {/* Accès & Utilisateurs Card */}
            <div className="max-w-2xl bg-white border border-[#E8E1D5] rounded-2xl shadow-xs p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5">
                    <div className="w-11 h-11 rounded-xl bg-[#4A5D28]/10 text-[#4A5D28] flex items-center justify-center shrink-0">
                        <Users className="w-5 h-5" />
                    </div>
                    <div className="space-y-1">
                        <div className="flex items-center gap-2">
                            <h2 className="font-bold text-base font-serif text-[#221E1B]">
                                Utilisateurs &amp; Accès au Système
                            </h2>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                                <ShieldCheck className="w-3 h-3" />
                                {activeCount} actif(s)
                            </span>
                        </div>
                        <p className="text-xs text-[#6F665E]">
                            Ajoutez de nouveaux comptes de connexion, définissez les rôles
                            (Administrateur, Gérant, Équipe) et réinitialisez les mots de passe.
                        </p>
                    </div>
                </div>

                <Link
                    href="/admin/users"
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold text-white bg-[#4A5D28] hover:bg-[#3E4F21] rounded-xl shadow-xs transition-all shrink-0"
                >
                    Gérer les utilisateurs
                    <ArrowRight className="w-4 h-4" />
                </Link>
            </div>

            <SettingsForm initialData={settings} />
        </div>
    );
}
