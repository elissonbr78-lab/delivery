import { redirect } from 'next/navigation';
import { getOrders } from '../actions';
import { getCurrentAdminSession } from '../auth';
import { formatCurrency } from '@/lib/whatsapp';
import Link from 'next/link';
import { ChefHat } from 'lucide-react';
import { CancelOrderButton } from '@/components/admin/cancel-order-button';

export const dynamic = 'force-dynamic';

export default async function OrdersPage() {
    const session = await getCurrentAdminSession();
    if (!session) {
        redirect('/login');
    }

    const orders = await getOrders();

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-extrabold text-[#221E1B] tracking-tight font-serif">Commandes Reçues</h1>
                    <p className="text-[#6F665E] text-sm mt-1">Historique des commandes enregistrées via la boutique en ligne et WhatsApp</p>
                </div>
                <Link
                    href="/admin/kitchen"
                    className="inline-flex items-center gap-2 bg-[#4A5D28] hover:bg-[#3E4F21] text-white font-bold px-4 py-2.5 rounded-xl shadow-xs transition-all cursor-pointer text-sm"
                >
                    <ChefHat className="w-4 h-4" />
                    Atelier & Préparation (Direct)
                </Link>
            </div>

            <div className="bg-white border border-[#E8E1D5] rounded-2xl shadow-xs overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead className="bg-[#FAF7F2] border-b border-[#E8E1D5] text-xs uppercase tracking-wider text-[#6F665E]">
                            <tr>
                                <th className="py-3.5 px-4 font-semibold">N° Commande</th>
                                <th className="py-3.5 px-4 font-semibold">Date / Heure</th>
                                <th className="py-3.5 px-4 font-semibold">Montant (CHF)</th>
                                <th className="py-3.5 px-4 font-semibold">Statut</th>
                                <th className="py-3.5 px-4 font-semibold">Détails & Client</th>
                                <th className="py-3.5 px-4 font-semibold text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E8E1D5]/60 text-sm">
                            {orders.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="py-12 text-center text-[#857B74]">
                                        Aucune commande enregistrée pour le moment.
                                    </td>
                                </tr>
                            ) : (
                                orders.map((order: any) => {
                                    let itemsList = [];
                                    let customerInfo: any = null;
                                    if (order.items) {
                                        if (Array.isArray(order.items)) {
                                            itemsList = order.items;
                                        } else if (typeof order.items === 'object') {
                                            itemsList = order.items.items || [];
                                            customerInfo = order.items.customer || null;
                                        }
                                    }

                                    const isReady = order.status === 'ready';
                                    const isCompleted = order.status === 'completed';
                                    const isCancelled = order.status === 'cancelled';

                                    return (
                                        <tr
                                            key={order.id}
                                            className={`hover:bg-[#FAF7F2]/60 transition-colors ${isCancelled ? 'opacity-65' : ''}`}
                                        >
                                            <td className="py-4 px-4 text-[#857B74] font-mono text-xs">
                                                #{order.id.slice(0, 8)}
                                            </td>
                                            <td className="py-4 px-4 text-[#221E1B] text-xs">
                                                {new Date(order.created_at).toLocaleString('fr-CH')}
                                            </td>
                                            <td className={`py-4 px-4 font-extrabold ${isCancelled ? 'line-through text-[#857B74]' : 'text-[#4A5D28]'}`}>
                                                {formatCurrency(Number(order.total))}
                                            </td>
                                            <td className="py-4 px-4">
                                                <span
                                                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                                                        isCancelled
                                                            ? 'bg-red-50 text-red-700 border-red-200'
                                                            : isReady
                                                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                              : isCompleted
                                                                ? 'bg-[#EFE7DA] text-[#6F665E] border-[#D8CEC0]'
                                                                : 'bg-[#4A5D28]/10 text-[#4A5D28] border-[#4A5D28]/30'
                                                    }`}
                                                >
                                                    {isCancelled
                                                        ? '❌ Annulée'
                                                        : isReady
                                                          ? '🟢 Prêt pour le retrait'
                                                          : isCompleted
                                                            ? '✅ Terminé'
                                                            : '🟡 En préparation'}
                                                </span>
                                            </td>
                                            <td className="py-4 px-4 text-[#221E1B]">
                                                <div className="max-w-md text-xs text-[#221E1B]">
                                                    {customerInfo?.name && (
                                                        <span className="font-semibold text-[#221E1B] mr-1.5 block sm:inline">
                                                            {customerInfo.name} ({customerInfo.deliveryType === 'pickup' ? 'À emporter' : 'Livraison'}) :
                                                        </span>
                                                    )}
                                                    <span className="text-[#6F665E]">
                                                        {itemsList.length > 0
                                                            ? itemsList.map((i: any) => `${i.quantity}x ${i.name}`).join(', ')
                                                            : 'Détails non disponibles'}
                                                    </span>
                                                </div>
                                            </td>
                                            <td className="py-4 px-4 text-right">
                                                {!isCancelled && !isCompleted && (
                                                    <CancelOrderButton orderId={order.id} compact />
                                                )}
                                                {isCancelled && order.stock_restored && (
                                                    <span className="text-[11px] font-medium text-[#857B74]">
                                                        Stock restitué
                                                    </span>
                                                )}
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
