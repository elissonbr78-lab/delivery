import { redirect } from 'next/navigation';
import { getFinancialStats } from '@/app/admin/actions';
import { getCurrentAdminSession } from '@/app/admin/auth';
import { formatCurrency } from '@/lib/whatsapp';
import { 
    Banknote, 
    CreditCard, 
    Smartphone, 
    Coins, 
    TrendingUp, 
    Calendar, 
    DollarSign,
    Bike,
    Store
} from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function FinancePage() {
    const session = await getCurrentAdminSession();
    if (!session) {
        redirect('/login');
    }
    if (session.role !== 'admin' && session.role !== 'manager') {
        redirect('/admin');
    }

    const stats = await getFinancialStats();

    const paymentMethods = [
        {
            key: 'TWINT',
            name: 'TWINT (Instant)',
            icon: Smartphone,
            color: 'text-[#4A5D28]',
            bg: 'bg-[#4A5D28]/10 border-[#4A5D28]/20',
            data: stats.paymentBreakdown['TWINT'] || { count: 0, total: 0 }
        },
        {
            key: 'Carte',
            name: 'Carte Bancaire',
            icon: CreditCard,
            color: 'text-sky-700',
            bg: 'bg-sky-50 border-sky-200',
            data: stats.paymentBreakdown['Carte'] || { count: 0, total: 0 }
        },
        {
            key: 'Espèces',
            name: 'Espèces (Cash)',
            icon: Coins,
            color: 'text-[#B88339]',
            bg: 'bg-[#B88339]/10 border-[#B88339]/20',
            data: stats.paymentBreakdown['Espèces'] || { count: 0, total: 0 }
        }
    ];

    return (
        <div className="space-y-6">
            {/* Page Header */}
            <div>
                <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-xl bg-[#4A5D28]/10 text-[#4A5D28] border border-[#4A5D28]/20">
                        <Banknote className="w-6 h-6" />
                    </div>
                    <div>
                        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#221E1B] tracking-tight font-serif">
                            Gestion Financière & Encaissements
                        </h1>
                        <p className="text-[#6F665E] text-xs sm:text-sm mt-0.5">
                            Suivi du chiffre d&apos;affaires, répartition par mode de paiement et trésorerie en francs suisses (CHF)
                        </p>
                    </div>
                </div>
            </div>

            {/* Top KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* Total Chiffre d'Affaires */}
                <div className="bg-white border border-[#E8E1D5] p-5 rounded-2xl shadow-xs space-y-3">
                    <div className="flex items-center justify-between text-[#6F665E]">
                        <span className="text-xs font-bold uppercase tracking-wider">Chiffre d&apos;Affaires Total</span>
                        <div className="w-9 h-9 rounded-xl bg-[#4A5D28]/10 border border-[#4A5D28]/20 flex items-center justify-center text-[#4A5D28]">
                            <TrendingUp className="w-4 h-4" />
                        </div>
                    </div>
                    <div>
                        <h3 className="text-2xl sm:text-3xl font-extrabold text-[#221E1B]">
                            {formatCurrency(stats.totalRevenue)}
                        </h3>
                        <p className="text-xs text-[#857B74] mt-1">
                            {stats.totalOrdersCount} commandes cumulées
                        </p>
                    </div>
                </div>

                {/* Aujourd'hui */}
                <div className="bg-white border border-[#E8E1D5] p-5 rounded-2xl shadow-xs space-y-3">
                    <div className="flex items-center justify-between text-[#6F665E]">
                        <span className="text-xs font-bold uppercase tracking-wider">Chiffre du Jour</span>
                        <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
                            <Calendar className="w-4 h-4" />
                        </div>
                    </div>
                    <div>
                        <h3 className="text-2xl sm:text-3xl font-extrabold text-emerald-700">
                            {formatCurrency(stats.todayRevenue)}
                        </h3>
                        <p className="text-xs text-[#857B74] mt-1">
                            Commandes passées aujourd&apos;hui
                        </p>
                    </div>
                </div>

                {/* Panier Moyen */}
                <div className="bg-white border border-[#E8E1D5] p-5 rounded-2xl shadow-xs space-y-3">
                    <div className="flex items-center justify-between text-[#6F665E]">
                        <span className="text-xs font-bold uppercase tracking-wider">Panier Moyen</span>
                        <div className="w-9 h-9 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-700">
                            <DollarSign className="w-4 h-4" />
                        </div>
                    </div>
                    <div>
                        <h3 className="text-2xl sm:text-3xl font-extrabold text-sky-700">
                            {formatCurrency(stats.averageTicket)}
                        </h3>
                        <p className="text-xs text-[#857B74] mt-1">
                            Montant moyen par client
                        </p>
                    </div>
                </div>

                {/* En préparation / À encaisser */}
                <div className="bg-white border border-[#E8E1D5] p-5 rounded-2xl shadow-xs space-y-3">
                    <div className="flex items-center justify-between text-[#6F665E]">
                        <span className="text-xs font-bold uppercase tracking-wider">En Cours / Attente</span>
                        <div className="w-9 h-9 rounded-xl bg-[#B88339]/10 border border-[#B88339]/20 flex items-center justify-center text-[#B88339]">
                            <Banknote className="w-4 h-4" />
                        </div>
                    </div>
                    <div>
                        <h3 className="text-2xl sm:text-3xl font-extrabold text-[#B88339]">
                            {formatCurrency(stats.pendingRevenue)}
                        </h3>
                        <p className="text-xs text-[#857B74] mt-1">
                            Commandes en atelier / cours
                        </p>
                    </div>
                </div>
            </div>

            {/* Payment Methods & Channels Breakdown */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Par Mode de Paiement */}
                <div className="lg:col-span-2 bg-white border border-[#E8E1D5] rounded-2xl p-6 shadow-xs space-y-5">
                    <h2 className="text-base font-bold text-[#221E1B] flex items-center gap-2 font-serif">
                        <span>Répartition par Mode de Paiement</span>
                        <span className="text-xs text-[#857B74] font-normal">(Genève & Suisse)</span>
                    </h2>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        {paymentMethods.map((pm) => {
                            const Icon = pm.icon;
                            const share = stats.totalRevenue > 0
                                ? Math.round((pm.data.total / stats.totalRevenue) * 100)
                                : 0;

                            return (
                                <div key={pm.key} className="bg-[#FAF7F2] border border-[#E8E1D5] p-4 rounded-xl space-y-3">
                                    <div className="flex items-center justify-between">
                                        <div className={`p-2 rounded-lg border ${pm.bg} ${pm.color}`}>
                                            <Icon className="w-4 h-4" />
                                        </div>
                                        <span className="text-xs font-bold text-[#6F665E]">{share}%</span>
                                    </div>
                                    <div>
                                        <span className="text-xs text-[#6F665E] block font-medium">{pm.name}</span>
                                        <span className={`text-lg font-extrabold block mt-0.5 ${pm.color}`}>
                                            {formatCurrency(pm.data.total)}
                                        </span>
                                        <span className="text-[11px] text-[#857B74]">
                                            {pm.data.count} commande(s)
                                        </span>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Par Canal (Livraison vs À Emporter) */}
                <div className="bg-white border border-[#E8E1D5] rounded-2xl p-6 shadow-xs space-y-5">
                    <h2 className="text-base font-bold text-[#221E1B] font-serif">Canaux de Vente</h2>

                    <div className="space-y-4">
                        {/* Livraison */}
                        <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E8E1D5] flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="p-2 rounded-lg bg-sky-50 text-sky-700 border border-sky-200">
                                    <Bike className="w-4 h-4" />
                                </div>
                                <div>
                                    <span className="text-xs font-bold text-[#221E1B] block">Livraison à domicile</span>
                                    <span className="text-[11px] text-[#857B74]">{stats.channelBreakdown.delivery.count} commandes</span>
                                </div>
                            </div>
                            <span className="font-extrabold text-sm text-sky-700">
                                {formatCurrency(stats.channelBreakdown.delivery.total)}
                            </span>
                        </div>

                        {/* À emporter */}
                        <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E8E1D5] flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="p-2 rounded-lg bg-[#4A5D28]/10 text-[#4A5D28] border border-[#4A5D28]/20">
                                    <Store className="w-4 h-4" />
                                </div>
                                <div>
                                    <span className="text-xs font-bold text-[#221E1B] block">À emporter (Boutique)</span>
                                    <span className="text-[11px] text-[#857B74]">{stats.channelBreakdown.pickup.count} commandes</span>
                                </div>
                            </div>
                            <span className="font-extrabold text-sm text-[#4A5D28]">
                                {formatCurrency(stats.channelBreakdown.pickup.total)}
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Financial Transactions Journal Table */}
            <div className="bg-white border border-[#E8E1D5] rounded-2xl shadow-xs overflow-hidden">
                <div className="p-4 sm:p-5 border-b border-[#E8E1D5] flex items-center justify-between bg-[#FAF7F2]">
                    <div>
                        <h2 className="font-bold text-[#221E1B] text-base font-serif">Journal des Transactions</h2>
                        <p className="text-xs text-[#6F665E] mt-0.5">Détail des encaissements par commande</p>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-[#FAF7F2] border-b border-[#E8E1D5] text-xs uppercase tracking-wider text-[#6F665E]">
                            <tr>
                                <th className="py-3.5 px-4 font-semibold">N° Commande</th>
                                <th className="py-3.5 px-4 font-semibold">Date & Heure</th>
                                <th className="py-3.5 px-4 font-semibold">Client</th>
                                <th className="py-3.5 px-4 font-semibold">Mode de Paiement</th>
                                <th className="py-3.5 px-4 font-semibold">Canal</th>
                                <th className="py-3.5 px-4 font-semibold">Statut</th>
                                <th className="py-3.5 px-4 font-semibold text-right">Montant (CHF)</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E8E1D5]/60 text-[#221E1B]">
                            {stats.orders.length === 0 ? (
                                <tr>
                                    <td colSpan={7} className="py-12 text-center text-[#857B74]">
                                        Aucune transaction enregistrée.
                                    </td>
                                </tr>
                            ) : (
                                stats.orders.map((order: any) => {
                                    const itemsData = order.items || {};
                                    const customer = typeof itemsData === 'object' && !Array.isArray(itemsData)
                                        ? itemsData.customer || {}
                                        : {};
                                    const isDelivery = customer.deliveryType !== 'pickup';
                                    const paymentMethod = customer.paymentMethod || 'TWINT';

                                    return (
                                        <tr key={order.id} className="hover:bg-[#FAF7F2]/60 transition-colors">
                                            <td className="py-3.5 px-4 font-mono text-xs text-[#857B74]">
                                                #{order.id.slice(0, 8)}
                                            </td>
                                            <td className="py-3.5 px-4 text-xs text-[#6F665E]">
                                                {new Date(order.created_at).toLocaleString('fr-CH')}
                                            </td>
                                            <td className="py-3.5 px-4 font-medium text-[#221E1B]">
                                                {customer.name || 'Client Direct'}
                                            </td>
                                            <td className="py-3.5 px-4">
                                                <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold bg-[#FAF7F2] border border-[#E8E1D5] text-[#4A5D28]">
                                                    {paymentMethod}
                                                </span>
                                            </td>
                                            <td className="py-3.5 px-4 text-xs">
                                                <span className={isDelivery ? 'text-sky-700 bg-sky-50 px-2 py-0.5 rounded' : 'text-[#4A5D28] bg-[#4A5D28]/10 px-2 py-0.5 rounded'}>
                                                    {isDelivery ? 'Livraison' : 'À emporter'}
                                                </span>
                                            </td>
                                            <td className="py-3.5 px-4 text-xs">
                                                <span className={`px-2 py-0.5 rounded-full font-medium ${
                                                    order.status === 'completed'
                                                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                                        : order.status === 'ready'
                                                        ? 'bg-sky-50 text-sky-700 border border-sky-200'
                                                        : 'bg-[#4A5D28]/10 text-[#4A5D28] border border-[#4A5D28]/25'
                                                }`}>
                                                    {order.status === 'completed' ? 'Clôturée' : order.status === 'ready' ? 'Prête' : 'En cours'}
                                                </span>
                                            </td>
                                            <td className="py-3.5 px-4 text-right font-extrabold text-[#4A5D28]">
                                                {formatCurrency(Number(order.total))}
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
