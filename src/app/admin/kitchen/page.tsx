'use client';

import { useState, useEffect, useRef } from 'react';
import { 
    ChefHat, 
    Clock, 
    Bike, 
    Store, 
    CheckCircle2, 
    Volume2, 
    VolumeX, 
    Bell, 
    RefreshCw, 
    AlertCircle,
    User,
    Phone,
    MapPin
} from 'lucide-react';
import { updateOrderStatus } from '@/app/admin/actions';
import { CancelOrderButton } from '@/components/admin/cancel-order-button';
import { formatCurrency } from '@/lib/whatsapp';
import { soundManager } from '@/lib/sounds';

interface OrderItem {
    id: string;
    name: string;
    price: number;
    quantity: number;
}

interface Order {
    id: string;
    total: number;
    status: string;
    items: {
        items?: OrderItem[];
        customer?: {
            name?: string;
            phone?: string;
            deliveryType?: string;
            address?: string;
            paymentMethod?: string;
            notes?: string;
        };
    } | any;
    created_at: string;
    updated_at: string;
}

export default function KitchenKDSPage() {
    const [orders, setOrders] = useState<Order[]>([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState<'pending' | 'ready' | 'completed' | 'all'>('pending');
    const [soundEnabled, setSoundEnabled] = useState(true);
    const [audioAllowed, setAudioAllowed] = useState(false);
    const [isRefreshing, setIsRefreshing] = useState(false);

    const prevOrderCountRef = useRef<number>(0);
    const prevPendingCountRef = useRef<number>(0);
    const isFirstLoadRef = useRef<boolean>(true);

    const fetchOrders = async (silent = false) => {
        try {
            if (!silent) setIsRefreshing(true);
            const res = await fetch('/api/orders/polling', { cache: 'no-store' });
            if (res.status === 401) {
                window.location.href = '/login';
                return;
            }
            if (!res.ok) throw new Error('Erreur de chargement');
            const data = await res.json();
            
            const newOrders: Order[] = data.orders || [];
            
            const currentPendingCount = newOrders.filter(
                (o) => o.status === 'pending' || o.status === 'confirmed' || o.status === 'preparing'
            ).length;

            if (!isFirstLoadRef.current && soundEnabled && audioAllowed) {
                if (currentPendingCount > prevPendingCountRef.current || newOrders.length > prevOrderCountRef.current) {
                    soundManager.playNewOrderAlert();
                }
            }

            prevOrderCountRef.current = newOrders.length;
            prevPendingCountRef.current = currentPendingCount;
            isFirstLoadRef.current = false;

            setOrders(newOrders);
        } catch (err) {
            console.error('Erreur KDS Polling:', err);
        } finally {
            setLoading(false);
            if (!silent) setIsRefreshing(false);
        }
    };

    useEffect(() => {
        setAudioAllowed(soundManager.isAudioContextReady());
        fetchOrders();

        const interval = setInterval(() => {
            fetchOrders(true);
        }, 5000);

        return () => clearInterval(interval);
    }, [soundEnabled, audioAllowed]);

    const handleEnableAudio = () => {
        soundManager.unlockAudio();
        soundManager.playNewOrderAlert();
        setAudioAllowed(true);
        setSoundEnabled(true);
    };

    const handleToggleSound = () => {
        const nextState = !soundEnabled;
        setSoundEnabled(nextState);
        soundManager.setSoundEnabled(nextState);
    };

    const handleReleaseOrder = async (orderId: string) => {
        try {
            await updateOrderStatus(orderId, 'ready');
            if (soundEnabled && audioAllowed) {
                soundManager.playOrderReadyChime();
            }
            fetchOrders(true);
        } catch (err) {
            console.error('Erreur lors du changement de statut:', err);
        }
    };

    const handleCompleteOrder = async (orderId: string) => {
        try {
            await updateOrderStatus(orderId, 'completed');
            fetchOrders(true);
        } catch (err) {
            console.error('Erreur lors de la clôture:', err);
        }
    };

    const handleBackToKitchen = async (orderId: string) => {
        try {
            await updateOrderStatus(orderId, 'preparing');
            fetchOrders(true);
        } catch (err) {
            console.error('Erreur retour en préparation:', err);
        }
    };

    const preparingOrders = orders.filter(
        (o) => o.status === 'pending' || o.status === 'confirmed' || o.status === 'preparing'
    );
    const readyOrders = orders.filter((o) => o.status === 'ready');
    const completedOrders = orders.filter((o) => o.status === 'completed');

    let displayedOrders = orders;
    if (filter === 'pending') displayedOrders = preparingOrders;
    else if (filter === 'ready') displayedOrders = readyOrders;
    else if (filter === 'completed') displayedOrders = completedOrders;

    const getTimeAgo = (dateStr: string) => {
        const diffMs = new Date().getTime() - new Date(dateStr).getTime();
        const minutes = Math.floor(diffMs / 60000);
        if (minutes < 1) return 'À l’instant';
        if (minutes === 1) return 'Il y a 1 min';
        if (minutes < 60) return `Il y a ${minutes} min`;
        const hours = Math.floor(minutes / 60);
        return `Il y a ${hours}h ${minutes % 60}m`;
    };

    return (
        <div className="space-y-6">
            {/* Top Bar with Audio Controls and Live Status */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-[#E8E1D5] p-5 rounded-2xl shadow-xs">
                <div>
                    <div className="flex items-center gap-3">
                        <div className="p-2.5 rounded-xl bg-[#4A5D28]/10 text-[#4A5D28] border border-[#4A5D28]/20">
                            <ChefHat className="w-6 h-6" />
                        </div>
                        <div>
                            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#221E1B] tracking-tight font-serif flex items-center gap-2">
                                Atelier & Préparation
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#4A5D28]/10 text-[#4A5D28] border border-[#4A5D28]/30">
                                    En direct
                                </span>
                            </h1>
                            <p className="text-[#6F665E] text-xs sm:text-sm mt-0.5">
                                Suivi en direct des commandes, préparation et conditionnement pour livraison ou retrait
                            </p>
                        </div>
                    </div>
                </div>

                {/* Sound & Action Controls */}
                <div className="flex items-center gap-2 flex-wrap">
                    {!audioAllowed ? (
                        <button
                            type="button"
                            onClick={handleEnableAudio}
                            className="flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-xl bg-[#4A5D28] hover:bg-[#3E4F21] text-white shadow-sm cursor-pointer active:scale-95 transition-all"
                        >
                            <Bell className="w-4 h-4 animate-bounce" />
                            <span>Activer Alerte Sonore</span>
                        </button>
                    ) : (
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={handleToggleSound}
                                className={`flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border transition-all cursor-pointer ${
                                    soundEnabled
                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                        : 'bg-[#FAF7F2] text-[#857B74] border-[#E8E1D5]'
                                }`}
                                title={soundEnabled ? 'Désactiver le son' : 'Activer le son'}
                            >
                                {soundEnabled ? (
                                    <>
                                        <Volume2 className="w-4 h-4" />
                                        <span>Son Actif</span>
                                    </>
                                ) : (
                                    <>
                                        <VolumeX className="w-4 h-4" />
                                        <span>Son Coupé</span>
                                    </>
                                )}
                            </button>
                        </div>
                    )}

                    <button
                        type="button"
                        onClick={() => fetchOrders(false)}
                        className="p-2 text-[#5B5550] hover:text-[#221E1B] bg-[#FAF7F2] border border-[#E8E1D5] hover:bg-[#EFE7DA] rounded-xl transition-all cursor-pointer"
                        title="Actualiser les commandes"
                    >
                        <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
                    </button>
                </div>
            </div>

            {/* Filter Tabs */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <button
                    type="button"
                    onClick={() => setFilter('pending')}
                    className={`flex items-center justify-between p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                        filter === 'pending'
                            ? 'bg-[#4A5D28]/10 border-[#4A5D28] text-[#4A5D28] shadow-xs'
                            : 'bg-white border-[#E8E1D5] hover:bg-[#FAF7F2] text-[#5B5550]'
                    }`}
                >
                    <div>
                        <span className="block text-xs font-bold uppercase tracking-wider text-[#4A5D28]">
                            En Préparation
                        </span>
                        <span className="text-xs text-[#6F665E]">À préparer</span>
                    </div>
                    <span className="text-2xl font-extrabold text-[#4A5D28]">
                        {preparingOrders.length}
                    </span>
                </button>

                <button
                    type="button"
                    onClick={() => setFilter('ready')}
                    className={`flex items-center justify-between p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                        filter === 'ready'
                            ? 'bg-emerald-50 border-emerald-500 text-emerald-700 shadow-xs'
                            : 'bg-white border-[#E8E1D5] hover:bg-[#FAF7F2] text-[#5B5550]'
                    }`}
                >
                    <div>
                        <span className="block text-xs font-bold uppercase tracking-wider text-emerald-700">
                            Prêt / Conditionné
                        </span>
                        <span className="text-xs text-[#6F665E]">Pour retrait</span>
                    </div>
                    <span className="text-2xl font-extrabold text-emerald-700">
                        {readyOrders.length}
                    </span>
                </button>

                <button
                    type="button"
                    onClick={() => setFilter('completed')}
                    className={`flex items-center justify-between p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                        filter === 'completed'
                            ? 'bg-[#EFE7DA] border-[#D8CEC0] text-[#221E1B] shadow-xs'
                            : 'bg-white border-[#E8E1D5] hover:bg-[#FAF7F2] text-[#5B5550]'
                    }`}
                >
                    <div>
                        <span className="block text-xs font-bold uppercase tracking-wider text-[#221E1B]">
                            Terminés
                        </span>
                        <span className="text-xs text-[#6F665E]">Remis au client</span>
                    </div>
                    <span className="text-2xl font-extrabold text-[#221E1B]">
                        {completedOrders.length}
                    </span>
                </button>

                <button
                    type="button"
                    onClick={() => setFilter('all')}
                    className={`flex items-center justify-between p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                        filter === 'all'
                            ? 'bg-[#EFE7DA] border-[#B8AB99] text-[#221E1B]'
                            : 'bg-white border-[#E8E1D5] hover:bg-[#FAF7F2] text-[#5B5550]'
                    }`}
                >
                    <div>
                        <span className="block text-xs font-bold uppercase tracking-wider text-[#221E1B]">
                            Tous
                        </span>
                        <span className="text-xs text-[#6F665E]">Historique global</span>
                    </div>
                    <span className="text-2xl font-extrabold text-[#221E1B]">
                        {orders.length}
                    </span>
                </button>
            </div>

            {/* Orders Grid */}
            {loading ? (
                <div className="py-20 text-center text-[#857B74]">
                    <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-3 text-[#4A5D28]" />
                    <p className="text-sm">Chargement des commandes de l'atelier...</p>
                </div>
            ) : displayedOrders.length === 0 ? (
                <div className="py-16 text-center bg-white border border-[#E8E1D5] rounded-3xl max-w-xl mx-auto space-y-3 shadow-xs">
                    <ChefHat className="w-12 h-12 text-[#B8AB99] mx-auto" />
                    <h3 className="text-lg font-bold text-[#221E1B] font-serif">Aucune commande dans cette section</h3>
                    <p className="text-xs text-[#6F665E] max-w-sm mx-auto">
                        Dès qu'un client passera commande, le ticket apparaîtra ici avec une alerte sonore.
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {displayedOrders.map((order) => {
                        const itemsData = order.items || {};
                        const rawItems: OrderItem[] = Array.isArray(itemsData)
                            ? itemsData
                            : itemsData.items || [];
                        const customer = itemsData.customer || {};
                        const isDelivery = customer.deliveryType !== 'pickup';
                        const isReady = order.status === 'ready';
                        const isCompleted = order.status === 'completed';
                        const isCancelled = order.status === 'cancelled';

                        return (
                            <div
                                key={order.id}
                                className={`flex flex-col justify-between rounded-2xl border shadow-xs transition-all duration-200 overflow-hidden ${
                                    isCancelled
                                        ? 'bg-[#FAF7F2] border-red-200 opacity-70'
                                        : isReady
                                          ? 'bg-white border-emerald-400 ring-2 ring-emerald-100'
                                          : isCompleted
                                            ? 'bg-[#FAF7F2] border-[#E8E1D5] opacity-75'
                                            : 'bg-white border-[#E8E1D5] hover:border-[#4A5D28]/40'
                                }`}
                            >
                                {/* Card Header */}
                                <div className="p-4 border-b border-[#E8E1D5] bg-[#FAF7F2] space-y-2">
                                    <div className="flex items-center justify-between">
                                        <span className="font-mono text-sm font-bold text-[#4A5D28]">
                                            #{order.id.slice(0, 8)}
                                        </span>

                                        <div className="flex items-center gap-1.5 text-xs text-[#6F665E]">
                                            <Clock className="w-3.5 h-3.5" />
                                            <span>{getTimeAgo(order.created_at)}</span>
                                        </div>
                                    </div>

                                    <div className="flex items-center justify-between gap-2">
                                        {/* Delivery Type Badge */}
                                        <span
                                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border ${
                                                isDelivery
                                                    ? 'bg-sky-50 text-sky-700 border-sky-200'
                                                    : 'bg-[#4A5D28]/10 text-[#4A5D28] border-[#4A5D28]/30'
                                            }`}
                                        >
                                            {isDelivery ? (
                                                <>
                                                    <Bike className="w-3.5 h-3.5" />
                                                    <span>Livraison</span>
                                                </>
                                            ) : (
                                                <>
                                                    <Store className="w-3.5 h-3.5" />
                                                    <span>À emporter</span>
                                                </>
                                            )}
                                        </span>

                                        {/* Status Badge */}
                                        <span
                                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold border ${
                                                isCancelled
                                                    ? 'bg-red-50 text-red-700 border-red-200'
                                                    : isReady
                                                      ? 'bg-emerald-100 text-emerald-800 border-emerald-300 animate-pulse'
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
                                    </div>
                                </div>

                                {/* Customer Info */}
                                <div className="px-4 py-3 bg-white border-b border-[#E8E1D5] space-y-1 text-xs">
                                    {customer.name && (
                                        <div className="flex items-center gap-1.5 text-[#221E1B] font-semibold">
                                            <User className="w-3.5 h-3.5 text-[#857B74]" />
                                            <span>{customer.name}</span>
                                        </div>
                                    )}

                                    {customer.phone && (
                                        <div className="flex items-center gap-1.5 text-[#5B5550]">
                                            <Phone className="w-3.5 h-3.5 text-[#857B74]" />
                                            <span>{customer.phone}</span>
                                        </div>
                                    )}

                                    {isDelivery && customer.address && (
                                        <div className="flex items-start gap-1.5 text-[#5B5550] pt-0.5">
                                            <MapPin className="w-3.5 h-3.5 text-[#4A5D28] flex-shrink-0 mt-0.5" />
                                            <span className="line-clamp-2">{customer.address}</span>
                                        </div>
                                    )}
                                </div>

                                {/* Items List */}
                                <div className="p-4 flex-1 space-y-2.5 bg-white">
                                    <div className="space-y-2">
                                        {rawItems.map((item, idx) => (
                                            <div
                                                key={idx}
                                                className="flex items-center justify-between text-sm py-1 border-b border-[#E8E1D5]/60 last:border-0"
                                            >
                                                <div className="flex items-center gap-2.5">
                                                    <span className="flex items-center justify-center w-6 h-6 rounded-lg bg-[#4A5D28]/10 text-[#4A5D28] font-extrabold text-xs border border-[#4A5D28]/25">
                                                        {item.quantity}x
                                                    </span>
                                                    <span className="font-semibold text-[#221E1B]">
                                                        {item.name}
                                                    </span>
                                                </div>
                                                <span className="text-xs text-[#6F665E] font-mono">
                                                    {formatCurrency(item.price * item.quantity)}
                                                </span>
                                            </div>
                                        ))}
                                    </div>

                                    {/* Customer Notes */}
                                    {customer.notes && (
                                        <div className="mt-3 p-2.5 rounded-xl bg-[#FAF7F2] border border-[#E8E1D5] text-[#221E1B] text-xs flex items-start gap-2">
                                            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-[#B88339]" />
                                            <div>
                                                <span className="font-bold block text-[#B88339]">Remarque client:</span>
                                                <span>{customer.notes}</span>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {/* Total and Actions */}
                                <div className="p-4 bg-[#FAF7F2] border-t border-[#E8E1D5] space-y-3">
                                    <div className="flex items-center justify-between text-xs">
                                        <span className="text-[#6F665E]">
                                            Mode: <strong className="text-[#221E1B]">{customer.paymentMethod || 'TWINT'}</strong>
                                        </span>
                                        <span className="text-base font-extrabold text-[#4A5D28]">
                                            {formatCurrency(Number(order.total))}
                                        </span>
                                    </div>

                                    {/* Action Buttons */}
                                    <div className="space-y-2">
                                        {!isReady && !isCompleted && !isCancelled && (
                                            <>
                                                <button
                                                    type="button"
                                                    onClick={() => handleReleaseOrder(order.id)}
                                                    className="w-full py-3 px-4 rounded-xl font-extrabold text-sm text-white bg-[#4A5D28] hover:bg-[#3E4F21] shadow-sm flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-95"
                                                >
                                                    <ChefHat className="w-4 h-4" />
                                                    <span>Libérer pour le Retrait (Prêt)</span>
                                                </button>
                                                <CancelOrderButton
                                                    orderId={order.id}
                                                    onCancelled={() => fetchOrders(true)}
                                                />
                                            </>
                                        )}

                                        {isReady && (
                                            <button
                                                type="button"
                                                onClick={() => handleCompleteOrder(order.id)}
                                                className="w-full py-3 px-4 rounded-xl font-extrabold text-sm text-white bg-emerald-600 hover:bg-emerald-700 shadow-sm flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-95"
                                            >
                                                <CheckCircle2 className="w-4 h-4" />
                                                <span>Remis au Client / Livreur</span>
                                            </button>
                                        )}

                                        {isReady && (
                                            <button
                                                type="button"
                                                onClick={() => handleBackToKitchen(order.id)}
                                                className="w-full py-1.5 text-xs text-[#857B74] hover:text-[#221E1B] text-center transition-colors cursor-pointer"
                                            >
                                                Replacer en préparation
                                            </button>
                                        )}

                                        {isCompleted && (
                                            <div className="text-center py-1 text-xs text-[#857B74] font-medium">
                                                Commande clôturée
                                            </div>
                                        )}

                                        {isCancelled && (
                                            <div className="text-center py-1 text-xs text-red-600 font-semibold">
                                                Commande annulée (stock restitué)
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
