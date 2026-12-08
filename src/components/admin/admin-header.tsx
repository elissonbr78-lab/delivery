'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { 
    LayoutDashboard, 
    Sparkles, 
    ShoppingCart, 
    Settings, 
    LogOut, 
    Tags, 
    Menu, 
    X, 
    ExternalLink,
    ChefHat,
    Banknote,
    Package,
    Users
} from 'lucide-react';
import { logoutAdmin } from '@/app/admin/auth';
import type { UserRole } from '@/types';

const NAV_ITEMS: Array<{
    href: string;
    label: string;
    icon: typeof LayoutDashboard;
    roles: readonly UserRole[];
}> = [
    { href: '/admin', label: 'Dashboard', icon: LayoutDashboard, roles: ['admin', 'manager', 'staff'] },
    { href: '/admin/kitchen', label: 'Atelier / Préparation', icon: ChefHat, roles: ['admin', 'manager', 'staff'] },
    { href: '/admin/orders', label: 'Commandes', icon: ShoppingCart, roles: ['admin', 'manager', 'staff'] },
    { href: '/admin/finance', label: 'Finances & Caisse', icon: Banknote, roles: ['admin', 'manager'] },
    { href: '/admin/stock', label: 'Gestion des Stocks', icon: Package, roles: ['admin', 'manager', 'staff'] },
    { href: '/admin/products', label: 'Conserves & Produits', icon: Sparkles, roles: ['admin', 'manager'] },
    { href: '/admin/categories', label: 'Catégories', icon: Tags, roles: ['admin', 'manager'] },
    { href: '/admin/users', label: 'Utilisateurs', icon: Users, roles: ['admin'] },
    { href: '/admin/settings', label: 'Paramètres', icon: Settings, roles: ['admin'] },
];

const ROLE_LABELS: Record<UserRole, string> = {
    admin: 'Administrateur',
    manager: 'Gérant',
    staff: 'Équipe',
};

interface AdminNavProps {
    currentUser?: {
        name: string;
        email: string;
        role: UserRole;
    } | null;
}

export function AdminNav({ currentUser }: AdminNavProps) {
    const pathname = usePathname();
    const [mobileOpen, setMobileOpen] = useState(false);
    const visibleNavItems = NAV_ITEMS.filter(
        (item) => !currentUser || item.roles.includes(currentUser.role)
    );

    return (
        <>
            {/* Topbar for Mobile and Tablet (< md) */}
            <header className="sticky top-0 z-40 flex md:hidden items-center justify-between h-16 px-4 bg-white/95 border-b border-[#E8E1D5] backdrop-blur-md">
                <Link href="/admin" className="flex items-center gap-2">
                    <div className="relative h-11 w-32 overflow-hidden rounded-lg bg-[#FAF7F2] p-1 border border-[#E8E1D5]">
                        <Image
                            src="/logo.png"
                            alt="Saveur Légère"
                            fill
                            className="object-contain"
                            priority
                        />
                    </div>
                </Link>

                <div className="flex items-center gap-2">
                    <Link
                        href="/"
                        target="_blank"
                        className="p-2 text-[#5B5550] hover:text-[#4A5D28] rounded-lg hover:bg-[#FAF7F2] transition-colors"
                        title="Voir le site client"
                    >
                        <ExternalLink className="w-4 h-4" />
                    </Link>

                    <button
                        type="button"
                        onClick={() => setMobileOpen(!mobileOpen)}
                        aria-label="Menu administration"
                        className="p-2 text-[#221E1B] hover:text-[#4A5D28] rounded-lg bg-[#FAF7F2] hover:bg-[#EFE7DA] transition-colors cursor-pointer"
                    >
                        {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
                    </button>
                </div>
            </header>

            {/* Mobile Drawer Dropdown (< md) */}
            {mobileOpen && (
                <div className="fixed inset-x-0 top-16 bottom-0 z-30 bg-[#FAF7F2]/95 backdrop-blur-md md:hidden p-4 flex flex-col justify-between overflow-y-auto">
                    <nav className="space-y-1.5">
                        <p className="px-3 py-1 text-xs font-semibold uppercase tracking-wider text-[#857B74]">
                            Menu Administration
                        </p>
                        {visibleNavItems.map((item) => {
                            const Icon = item.icon;
                            const isActive = pathname === item.href || (item.href !== '/admin' && pathname.startsWith(item.href));

                            return (
                                <Link
                                    key={item.href}
                                    href={item.href}
                                    onClick={() => setMobileOpen(false)}
                                    className={`flex items-center gap-3 px-3.5 py-3 text-sm font-semibold rounded-xl transition-all ${
                                        isActive
                                            ? 'bg-[#4A5D28]/15 text-[#4A5D28] border border-[#4A5D28]/30 font-bold'
                                            : 'text-[#221E1B] hover:bg-white hover:text-[#4A5D28]'
                                    }`}
                                >
                                    <Icon className={`w-5 h-5 ${isActive ? 'text-[#4A5D28]' : 'text-[#857B74]'}`} />
                                    {item.label}
                                </Link>
                            );
                        })}

                        <Link
                            href="/"
                            target="_blank"
                            onClick={() => setMobileOpen(false)}
                            className="flex items-center gap-3 px-3.5 py-3 text-sm font-medium text-[#5B5550] hover:text-[#4A5D28] rounded-xl hover:bg-white transition-colors"
                        >
                            <ExternalLink className="w-5 h-5 text-[#857B74]" />
                            Voir le site client
                        </Link>
                    </nav>

                    <div className="pt-4 border-t border-[#E8E1D5] mt-6 space-y-3">
                        {currentUser && (
                            <div className="px-3.5 py-2.5 rounded-xl bg-white border border-[#E8E1D5]">
                                <p className="text-xs font-bold text-[#221E1B] truncate">
                                    {currentUser.name}
                                </p>
                                <p className="text-[11px] text-[#6F665E] truncate">
                                    {currentUser.email}
                                </p>
                                <span className="inline-block mt-1 px-2 py-0.5 text-[10px] font-semibold rounded-full bg-[#4A5D28]/10 text-[#4A5D28]">
                                    {ROLE_LABELS[currentUser.role] || currentUser.role}
                                </span>
                            </div>
                        )}
                        <form action={logoutAdmin}>
                            <button
                                type="submit"
                                className="flex w-full items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-red-600 bg-red-50 hover:bg-red-100 rounded-xl border border-red-200 transition-colors cursor-pointer"
                            >
                                <LogOut className="w-4 h-4" />
                                Se déconnecter
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Desktop Sidebar (>= md) */}
            <aside className="fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-[#E8E1D5] hidden md:flex flex-col">
                <div className="flex h-20 items-center justify-between px-6 border-b border-[#E8E1D5]">
                    <Link href="/admin" className="flex items-center gap-3">
                        <div className="relative h-12 w-36 overflow-hidden rounded-xl bg-[#FAF7F2] p-1 border border-[#E8E1D5]">
                            <Image
                                src="/logo.png"
                                alt="Saveur Légère Genève"
                                fill
                                className="object-contain"
                                priority
                            />
                        </div>
                    </Link>
                </div>

                <nav className="flex-1 px-4 py-6 space-y-1.5">
                    {visibleNavItems.map((item) => {
                        const Icon = item.icon;
                        const isActive = pathname === item.href || (item.href !== '/admin' && pathname.startsWith(item.href));

                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                className={`flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-xl transition-colors ${
                                    isActive
                                        ? 'bg-[#4A5D28]/15 text-[#4A5D28] font-bold border border-[#4A5D28]/30'
                                        : 'text-[#5B5550] hover:bg-[#FAF7F2] hover:text-[#4A5D28]'
                                }`}
                            >
                                <Icon className={`w-5 h-5 ${isActive ? 'text-[#4A5D28]' : 'text-[#857B74]'}`} />
                                {item.label}
                            </Link>
                        );
                    })}

                    <div className="pt-4 mt-4 border-t border-[#E8E1D5]">
                        <Link
                            href="/"
                            target="_blank"
                            className="flex items-center gap-3 px-3.5 py-2 text-xs font-medium text-[#857B74] hover:text-[#4A5D28] transition-colors"
                        >
                            <ExternalLink className="w-4 h-4 text-[#857B74]" />
                            Voir le site client
                        </Link>
                    </div>
                </nav>

                <div className="p-4 border-t border-[#E8E1D5] space-y-3">
                    {currentUser && (
                        <div className="px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#E8E1D5]">
                            <p className="text-xs font-bold text-[#221E1B] truncate">
                                {currentUser.name}
                            </p>
                            <p className="text-[11px] text-[#6F665E] truncate">
                                {currentUser.email}
                            </p>
                            <span className="inline-block mt-1 px-2 py-0.5 text-[10px] font-semibold rounded-full bg-[#4A5D28]/10 text-[#4A5D28]">
                                {ROLE_LABELS[currentUser.role] || currentUser.role}
                            </span>
                        </div>
                    )}
                    <form action={logoutAdmin}>
                        <button
                            type="submit"
                            className="flex w-full items-center gap-3 px-3 py-2 text-sm font-medium text-red-600 rounded-xl hover:bg-red-50 transition-colors cursor-pointer"
                        >
                            <LogOut className="w-5 h-5" />
                            Se déconnecter
                        </button>
                    </form>
                </div>
            </aside>
        </>
    );
}
