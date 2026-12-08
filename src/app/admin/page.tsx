import { db } from '@/lib/db';
import { Sparkles, ShoppingCart, TrendingUp, ChefHat, Banknote, ArrowRight, Package, AlertTriangle } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { formatCurrency } from '@/lib/whatsapp';
import { getCurrentAdminSession } from '@/app/admin/auth';

export const dynamic = 'force-dynamic';

async function getStats(orgId: string) {

    const [
        productsCount,
        ordersCount,
        revenue,
        kitchenPending,
        kitchenReady,
        stockAlerts,
    ] = await Promise.all([
        db.query('SELECT COUNT(*) FROM products WHERE organization_id = $1 AND active = true', [orgId]),
        db.query("SELECT COUNT(*) FROM orders WHERE organization_id = $1 AND status != 'cancelled'", [orgId]),
        db.query('SELECT SUM(total) FROM orders WHERE organization_id = $1 AND status != $2', [orgId, 'cancelled']),
        db.query(
            "SELECT COUNT(*) FROM orders WHERE organization_id = $1 AND status IN ('pending', 'confirmed', 'preparing')",
            [orgId]
        ),
        db.query("SELECT COUNT(*) FROM orders WHERE organization_id = $1 AND status = 'ready'", [orgId]),
        db.query(
            `
            SELECT
                COUNT(*) FILTER (WHERE stock_quantity <= 0) AS out_of_stock,
                COUNT(*) FILTER (WHERE stock_quantity > 0 AND stock_quantity <= min_stock_alert) AS low_stock,
                COALESCE(SUM(stock_quantity), 0) AS total_units
            FROM products
            WHERE organization_id = $1 AND active = true AND track_stock = true
            `,
            [orgId]
        ),
    ]);

    return {
        products: parseInt(productsCount.rows[0].count, 10),
        orders: parseInt(ordersCount.rows[0].count, 10),
        revenue: parseFloat(revenue.rows[0].sum || 0),
        kitchenPending: parseInt(kitchenPending.rows[0].count, 10),
        kitchenReady: parseInt(kitchenReady.rows[0].count, 10),
        outOfStock: parseInt(stockAlerts.rows[0]?.out_of_stock || 0, 10),
        lowStock: parseInt(stockAlerts.rows[0]?.low_stock || 0, 10),
        totalStockUnits: parseInt(stockAlerts.rows[0]?.total_units || 0, 10),
    };
}

export default async function AdminPage() {
    const session = await getCurrentAdminSession();
    if (!session) {
        redirect('/login');
    }
    const canViewFinance = session.role === 'admin' || session.role === 'manager';
    const stats = await getStats(session.organizationId);
    const hasStockIssues = stats.outOfStock > 0 || stats.lowStock > 0;

    return (
        <div className="space-y-8">
            <div>
                <h1 className="text-3xl font-extrabold text-[#221E1B] tracking-tight font-serif">Dashboard Saveur Légère</h1>
                <p className="text-[#6F665E] mt-1">Panneau d&apos;administration de Saveur Légère - Conserves Maison Genève.</p>
            </div>

            {/* Quick Alert Banners */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Link
                    href="/admin/kitchen"
                    className="flex items-center justify-between p-5 rounded-2xl bg-white border border-[#4A5D28]/30 hover:border-[#4A5D28] shadow-xs hover:shadow-md transition-all group"
                >
                    <div className="flex items-center gap-4">
                        <div className="p-3 rounded-2xl bg-[#4A5D28]/10 text-[#4A5D28] border border-[#4A5D28]/20 group-hover:scale-105 transition-transform">
                            <ChefHat className="w-6 h-6" />
                        </div>
                        <div>
                            <span className="text-xs font-bold uppercase tracking-wider text-[#4A5D28]">
                                Atelier / Préparation
                            </span>
                            <h3 className="text-lg font-bold text-[#221E1B] group-hover:text-[#4A5D28] transition-colors">
                                {stats.kitchenPending} en préparation · {stats.kitchenReady} prêt(s)
                            </h3>
                            <p className="text-xs text-[#6F665E]">
                                Gérer les commandes et le conditionnement
                            </p>
                        </div>
                    </div>
                    <ArrowRight className="w-5 h-5 text-[#4A5D28] group-hover:translate-x-1 transition-transform flex-shrink-0" />
                </Link>

                <Link
                    href="/admin/stock"
                    className={`flex items-center justify-between p-5 rounded-2xl bg-white border shadow-xs hover:shadow-md transition-all group ${
                        stats.outOfStock > 0
                            ? 'border-red-300 hover:border-red-500'
                            : stats.lowStock > 0
                              ? 'border-amber-300 hover:border-amber-500'
                              : 'border-[#4A5D28]/30 hover:border-[#4A5D28]'
                    }`}
                >
                    <div className="flex items-center gap-4">
                        <div
                            className={`p-3 rounded-2xl border group-hover:scale-105 transition-transform ${
                                stats.outOfStock > 0
                                    ? 'bg-red-50 text-red-600 border-red-200'
                                    : stats.lowStock > 0
                                      ? 'bg-amber-50 text-amber-700 border-amber-200'
                                      : 'bg-[#4A5D28]/10 text-[#4A5D28] border-[#4A5D28]/20'
                            }`}
                        >
                            {hasStockIssues ? <AlertTriangle className="w-6 h-6" /> : <Package className="w-6 h-6" />}
                        </div>
                        <div>
                            <span
                                className={`text-xs font-bold uppercase tracking-wider ${
                                    stats.outOfStock > 0
                                        ? 'text-red-600'
                                        : stats.lowStock > 0
                                          ? 'text-amber-700'
                                          : 'text-[#4A5D28]'
                                }`}
                            >
                                Gestion des Stocks
                            </span>
                            <h3 className="text-lg font-bold text-[#221E1B] group-hover:text-[#4A5D28] transition-colors">
                                {hasStockIssues
                                    ? `${stats.outOfStock} rupture · ${stats.lowStock} faible(s)`
                                    : `${stats.totalStockUnits} unités disponibles`}
                            </h3>
                            <p className="text-xs text-[#6F665E]">
                                {hasStockIssues
                                    ? 'Réapprovisionnement conseillé'
                                    : 'Inventaire et historique des mouvements'}
                            </p>
                        </div>
                    </div>
                    <ArrowRight className="w-5 h-5 text-[#4A5D28] group-hover:translate-x-1 transition-transform flex-shrink-0" />
                </Link>

                {canViewFinance && (
                    <Link
                        href="/admin/finance"
                        className="flex items-center justify-between p-5 rounded-2xl bg-white border border-[#B88339]/30 hover:border-[#B88339] shadow-xs hover:shadow-md transition-all group"
                    >
                        <div className="flex items-center gap-4">
                            <div className="p-3 rounded-2xl bg-[#B88339]/10 text-[#B88339] border border-[#B88339]/20 group-hover:scale-105 transition-transform">
                                <Banknote className="w-6 h-6" />
                            </div>
                            <div>
                                <span className="text-xs font-bold uppercase tracking-wider text-[#B88339]">
                                    Trésorerie & Finances
                                </span>
                                <h3 className="text-lg font-bold text-[#221E1B] group-hover:text-[#B88339] transition-colors">
                                    {formatCurrency(stats.revenue)}
                                </h3>
                                <p className="text-xs text-[#6F665E]">
                                    Encaissements TWINT, Carte et Espèces
                                </p>
                            </div>
                        </div>
                        <ArrowRight className="w-5 h-5 text-[#B88339] group-hover:translate-x-1 transition-transform flex-shrink-0" />
                    </Link>
                )}
            </div>

            {/* Standard Metrics */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Products Card */}
                <div className="bg-white p-6 rounded-2xl border border-[#E8E1D5] shadow-xs">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-xs font-semibold uppercase tracking-wider text-[#857B74]">Produits & Conserves</p>
                            <h3 className="text-3xl font-extrabold text-[#221E1B] mt-1.5">{stats.products}</h3>
                        </div>
                        <div className="w-12 h-12 rounded-2xl bg-[#4A5D28]/10 border border-[#4A5D28]/20 flex items-center justify-center text-[#4A5D28]">
                            <Sparkles className="w-6 h-6" />
                        </div>
                    </div>
                    <div className="mt-4 pt-3 border-t border-[#E8E1D5]">
                        <Link href="/admin/products" className="text-xs font-semibold uppercase tracking-wider text-[#4A5D28] hover:underline transition-colors">
                            Gérer le catalogue &rarr;
                        </Link>
                    </div>
                </div>

                {/* Orders Card */}
                <div className="bg-white p-6 rounded-2xl border border-[#E8E1D5] shadow-xs">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-xs font-semibold uppercase tracking-wider text-[#857B74]">Total Commandes</p>
                            <h3 className="text-3xl font-extrabold text-[#221E1B] mt-1.5">{stats.orders}</h3>
                        </div>
                        <div className="w-12 h-12 rounded-2xl bg-[#D89839]/10 border border-[#D89839]/20 flex items-center justify-center text-[#D89839]">
                            <ShoppingCart className="w-6 h-6" />
                        </div>
                    </div>
                    <div className="mt-4 pt-3 border-t border-[#E8E1D5]">
                        <Link href="/admin/orders" className="text-xs font-semibold uppercase tracking-wider text-[#D89839] hover:underline transition-colors">
                            Voir les commandes &rarr;
                        </Link>
                    </div>
                </div>

                {/* Revenue Card */}
                {canViewFinance && (
                    <div className="bg-white p-6 rounded-2xl border border-[#E8E1D5] shadow-xs">
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-xs font-semibold uppercase tracking-wider text-[#857B74]">Chiffre d&apos;Affaires (CHF)</p>
                                <h3 className="text-3xl font-extrabold text-[#4A5D28] mt-1.5">{formatCurrency(stats.revenue)}</h3>
                            </div>
                            <div className="w-12 h-12 rounded-2xl bg-[#4A5D28]/10 border border-[#4A5D28]/20 flex items-center justify-center text-[#4A5D28]">
                                <TrendingUp className="w-6 h-6" />
                            </div>
                        </div>
                        <div className="mt-4 pt-3 border-t border-[#E8E1D5]">
                            <Link href="/admin/finance" className="text-xs font-semibold uppercase tracking-wider text-[#4A5D28] hover:underline transition-colors">
                                Rapport financier détaillé &rarr;
                            </Link>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
