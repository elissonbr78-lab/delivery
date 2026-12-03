'use client';

import { useState, useMemo } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import {
    Package,
    AlertTriangle,
    XCircle,
    Banknote,
    Search,
    Plus,
    Minus,
    SlidersHorizontal,
    History,
    CheckCircle2,
    Infinity as InfinityIcon,
    X,
    Loader2,
    ArrowRight,
} from 'lucide-react';
import { formatCurrency } from '@/lib/whatsapp';
import {
    formatStockBadgeText,
    formatStockUnit,
    getStockStatus,
    MOVEMENT_TYPE_META,
} from '@/lib/stock';
import {
    adjustStockAction,
    updateProductStockSettingsAction,
} from '@/app/admin/actions';
import type { StockOverview, StockProductRow } from '@/services/stock-service';
import type { StockMovement, StockStatus } from '@/types';

interface StockManagerProps {
    overview: StockOverview;
    movements: StockMovement[];
}

type FilterType = 'all' | StockStatus;
type ModalMode = 'restock' | 'loss' | 'adjustment' | 'settings';

const QUICK_REASONS: Record<'restock' | 'loss' | 'adjustment', string[]> = {
    restock: ['Production atelier', 'Livraison fournisseur', 'Retour client'],
    loss: ['Bocal cassé / défaut', 'Date limite dépassée', 'Dégustation / échantillon'],
    adjustment: ['Inventaire physique', 'Correction de comptage'],
};

export function StockManager({ overview, movements }: StockManagerProps) {
    const router = useRouter();
    const [activeTab, setActiveTab] = useState<'inventory' | 'history'>('inventory');
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState<FilterType>('all');
    const [showInactive, setShowInactive] = useState(false);

    // History filters
    const [historySearch, setHistorySearch] = useState('');
    const [historyTypeFilter, setHistoryTypeFilter] = useState<string>('all');

    // Modal state
    const [selectedProduct, setSelectedProduct] = useState<StockProductRow | null>(null);
    const [modalMode, setModalMode] = useState<ModalMode>('restock');
    const [quantityInput, setQuantityInput] = useState<string>('10');
    const [reasonInput, setReasonInput] = useState<string>('');
    const [settingsTrackStock, setSettingsTrackStock] = useState(true);
    const [settingsMinAlert, setSettingsMinAlert] = useState('5');
    const [settingsUnit, setSettingsUnit] = useState('bocal');
    const [submitting, setSubmitting] = useState(false);
    const [modalError, setModalError] = useState<string | null>(null);
    const [feedbackToast, setFeedbackToast] = useState<string | null>(null);

    const openModal = (product: StockProductRow, mode: ModalMode) => {
        setSelectedProduct(product);
        setModalMode(mode);
        setModalError(null);
        setReasonInput('');
        if (mode === 'restock') {
            setQuantityInput('10');
        } else if (mode === 'loss') {
            setQuantityInput('1');
        } else if (mode === 'adjustment') {
            setQuantityInput(String(product.stock_quantity));
        } else {
            setSettingsTrackStock(product.track_stock);
            setSettingsMinAlert(String(product.min_stock_alert));
            setSettingsUnit(product.stock_unit || 'bocal');
        }
    };

    const closeModal = () => {
        if (submitting) return;
        setSelectedProduct(null);
        setModalError(null);
    };

    const filteredProducts = useMemo(() => {
        const q = search.trim().toLowerCase();
        return overview.products.filter((p) => {
            if (!showInactive && !p.active) return false;
            const status = getStockStatus(p);
            if (statusFilter !== 'all' && status !== statusFilter) return false;
            if (q) {
                const matchName = p.name.toLowerCase().includes(q);
                const matchCat = (p.category || '').toLowerCase().includes(q);
                if (!matchName && !matchCat) return false;
            }
            return true;
        });
    }, [overview.products, search, statusFilter, showInactive]);

    const filteredMovements = useMemo(() => {
        const q = historySearch.trim().toLowerCase();
        return movements.filter((m) => {
            if (historyTypeFilter !== 'all' && m.movement_type !== historyTypeFilter) return false;
            if (q) {
                const inProd = (m.product_name || '').toLowerCase().includes(q);
                const inReason = (m.reason || '').toLowerCase().includes(q);
                const inOrder = (m.order_id || '').toLowerCase().includes(q);
                if (!inProd && !inReason && !inOrder) return false;
            }
            return true;
        });
    }, [movements, historySearch, historyTypeFilter]);

    const previewNextQty = useMemo(() => {
        if (!selectedProduct || modalMode === 'settings') return null;
        const parsed = Math.floor(Number(quantityInput));
        if (!Number.isFinite(parsed) || parsed < 0) return null;
        if (modalMode === 'restock') return selectedProduct.stock_quantity + parsed;
        if (modalMode === 'loss') return selectedProduct.stock_quantity - parsed;
        return parsed;
    }, [selectedProduct, modalMode, quantityInput]);

    const handleModalSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedProduct) return;

        setSubmitting(true);
        setModalError(null);

        try {
            if (modalMode === 'settings') {
                const res = await updateProductStockSettingsAction({
                    productId: selectedProduct.id,
                    track_stock: settingsTrackStock,
                    min_stock_alert: Number(settingsMinAlert),
                    stock_unit: settingsUnit,
                });
                if (!res.success) {
                    setModalError(res.error || 'Erreur lors de la mise à jour.');
                    return;
                }
                setFeedbackToast(`Paramètres de stock mis à jour pour "${selectedProduct.name}".`);
            } else {
                const parsedQty = Math.floor(Number(quantityInput));
                const res = await adjustStockAction({
                    productId: selectedProduct.id,
                    mode: modalMode,
                    quantity: parsedQty,
                    reason: reasonInput,
                });
                if (!res.success) {
                    setModalError(res.error || 'Erreur lors du mouvement de stock.');
                    return;
                }
                setFeedbackToast(
                    `Stock mis à jour pour "${selectedProduct.name}" : ${res.quantityBefore} → ${res.quantityAfter} ${formatStockUnit(res.quantityAfter ?? 0, selectedProduct.stock_unit)}.`
                );
            }

            setSelectedProduct(null);
            router.refresh();
            setTimeout(() => setFeedbackToast(null), 5000);
        } catch (err) {
            console.error(err);
            setModalError('Une erreur inattendue est survenue.');
        } finally {
            setSubmitting(false);
        }
    };

    const { stats } = overview;

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-extrabold text-[#221E1B] tracking-tight font-serif">
                        Gestion des Stocks
                    </h1>
                    <p className="text-[#6F665E] text-sm mt-1">
                        Suivi en temps réel des bocaux, alertes de réapprovisionnement et journal d&apos;audit
                    </p>
                </div>

                {/* Tab Switcher */}
                <div className="inline-flex bg-white border border-[#E8E1D5] rounded-xl p-1 shadow-xs self-start">
                    <button
                        type="button"
                        onClick={() => setActiveTab('inventory')}
                        className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                            activeTab === 'inventory'
                                ? 'bg-[#4A5D28] text-white shadow-xs'
                                : 'text-[#5B5550] hover:text-[#221E1B]'
                        }`}
                    >
                        <Package className="w-4 h-4" />
                        <span>Inventaire ({stats.totalActive})</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab('history')}
                        className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                            activeTab === 'history'
                                ? 'bg-[#4A5D28] text-white shadow-xs'
                                : 'text-[#5B5550] hover:text-[#221E1B]'
                        }`}
                    >
                        <History className="w-4 h-4" />
                        <span>Historique ({movements.length})</span>
                    </button>
                </div>
            </div>

            {/* Toast Banner */}
            {feedbackToast && (
                <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium shadow-xs">
                    <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                        <span>{feedbackToast}</span>
                    </div>
                    <button
                        type="button"
                        onClick={() => setFeedbackToast(null)}
                        className="p-1 text-emerald-600 hover:text-emerald-900 cursor-pointer"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>
            )}

            {/* KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white p-5 rounded-2xl border border-[#E8E1D5] shadow-xs">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-xs font-semibold uppercase tracking-wider text-[#857B74]">
                                Unités en Stock
                            </p>
                            <h3 className="text-2xl font-extrabold text-[#221E1B] mt-1">
                                {stats.totalUnits}
                            </h3>
                            <p className="text-xs text-[#6F665E] mt-1">
                                {stats.trackedCount} suivi(s) · {stats.unlimitedCount} illimité(s)
                            </p>
                        </div>
                        <div className="w-11 h-11 rounded-2xl bg-[#4A5D28]/10 border border-[#4A5D28]/20 flex items-center justify-center text-[#4A5D28]">
                            <Package className="w-5 h-5" />
                        </div>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={() => {
                        setActiveTab('inventory');
                        setStatusFilter(statusFilter === 'low_stock' ? 'all' : 'low_stock');
                    }}
                    className={`text-left bg-white p-5 rounded-2xl border shadow-xs transition-all cursor-pointer ${
                        stats.lowStockCount > 0
                            ? 'border-amber-300 hover:border-amber-400'
                            : 'border-[#E8E1D5] hover:border-[#4A5D28]/40'
                    }`}
                >
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-xs font-semibold uppercase tracking-wider text-amber-700">
                                Stock Faible
                            </p>
                            <h3 className="text-2xl font-extrabold text-amber-700 mt-1">
                                {stats.lowStockCount}
                            </h3>
                            <p className="text-xs text-[#6F665E] mt-1">
                                Sous le seuil d&apos;alerte
                            </p>
                        </div>
                        <div className="w-11 h-11 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600">
                            <AlertTriangle className="w-5 h-5" />
                        </div>
                    </div>
                </button>

                <button
                    type="button"
                    onClick={() => {
                        setActiveTab('inventory');
                        setStatusFilter(statusFilter === 'out_of_stock' ? 'all' : 'out_of_stock');
                    }}
                    className={`text-left bg-white p-5 rounded-2xl border shadow-xs transition-all cursor-pointer ${
                        stats.outOfStockCount > 0
                            ? 'border-red-300 hover:border-red-400'
                            : 'border-[#E8E1D5] hover:border-[#4A5D28]/40'
                    }`}
                >
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-xs font-semibold uppercase tracking-wider text-red-600">
                                Rupture de Stock
                            </p>
                            <h3 className="text-2xl font-extrabold text-red-600 mt-1">
                                {stats.outOfStockCount}
                            </h3>
                            <p className="text-xs text-[#6F665E] mt-1">
                                Bloqués à la vente
                            </p>
                        </div>
                        <div className="w-11 h-11 rounded-2xl bg-red-50 border border-red-200 flex items-center justify-center text-red-600">
                            <XCircle className="w-5 h-5" />
                        </div>
                    </div>
                </button>

                <div className="bg-white p-5 rounded-2xl border border-[#E8E1D5] shadow-xs">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-xs font-semibold uppercase tracking-wider text-[#857B74]">
                                Valeur du Stock
                            </p>
                            <h3 className="text-2xl font-extrabold text-[#4A5D28] mt-1">
                                {formatCurrency(stats.totalStockValue)}
                            </h3>
                            <p className="text-xs text-[#6F665E] mt-1">
                                Valorisation au prix de vente
                            </p>
                        </div>
                        <div className="w-11 h-11 rounded-2xl bg-[#B88339]/10 border border-[#B88339]/20 flex items-center justify-center text-[#B88339]">
                            <Banknote className="w-5 h-5" />
                        </div>
                    </div>
                </div>
            </div>

            {/* ======================= TAB 1: INVENTAIRE ======================= */}
            {activeTab === 'inventory' && (
                <div className="bg-white border border-[#E8E1D5] rounded-2xl shadow-xs overflow-hidden">
                    {/* Search & Filters */}
                    <div className="p-4 border-b border-[#E8E1D5] bg-[#FAF7F2] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                        <div className="relative flex-1 max-w-md">
                            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#857B74]" />
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Rechercher un produit ou une catégorie..."
                                className="w-full pl-10 pr-4 py-2 text-sm bg-white border border-[#E8E1D5] rounded-xl text-[#221E1B] placeholder:text-[#A89E96] focus:outline-none focus:ring-2 focus:ring-[#4A5D28]/20 focus:border-[#4A5D28]"
                            />
                        </div>

                        <div className="flex items-center gap-2 flex-wrap">
                            {(
                                [
                                    { id: 'all', label: 'Tous' },
                                    { id: 'in_stock', label: 'En stock' },
                                    { id: 'low_stock', label: 'Stock faible' },
                                    { id: 'out_of_stock', label: 'Rupture' },
                                    { id: 'unlimited', label: 'Illimité' },
                                ] as Array<{ id: FilterType; label: string }>
                            ).map((f) => (
                                <button
                                    key={f.id}
                                    type="button"
                                    onClick={() => setStatusFilter(f.id)}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                                        statusFilter === f.id
                                            ? 'bg-[#4A5D28] text-white border-[#4A5D28]'
                                            : 'bg-white text-[#5B5550] border-[#E8E1D5] hover:border-[#4A5D28]/40'
                                    }`}
                                >
                                    {f.label}
                                </button>
                            ))}

                            <label className="inline-flex items-center gap-1.5 text-xs text-[#6F665E] ml-2 cursor-pointer select-none">
                                <input
                                    type="checkbox"
                                    checked={showInactive}
                                    onChange={(e) => setShowInactive(e.target.checked)}
                                    className="accent-[#4A5D28] rounded"
                                />
                                <span>Voir inactifs</span>
                            </label>
                        </div>
                    </div>

                    {/* Inventory Table */}
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left">
                            <thead className="bg-[#FAF7F2] text-[#6F665E] font-semibold border-b border-[#E8E1D5] text-xs uppercase tracking-wider">
                                <tr>
                                    <th className="px-5 py-3.5">Produit</th>
                                    <th className="px-5 py-3.5">Prix</th>
                                    <th className="px-5 py-3.5">Niveau de Stock</th>
                                    <th className="px-5 py-3.5 text-center">Statut</th>
                                    <th className="px-5 py-3.5 text-right">Mouvements Rapides</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#E8E1D5]/60 text-[#221E1B]">
                                {filteredProducts.length === 0 ? (
                                    <tr>
                                        <td colSpan={5} className="px-6 py-12 text-center text-[#857B74]">
                                            Aucun article ne correspond aux filtres sélectionnés.
                                        </td>
                                    </tr>
                                ) : (
                                    filteredProducts.map((product) => {
                                        const status = getStockStatus(product);
                                        return (
                                            <tr
                                                key={product.id}
                                                className={`hover:bg-[#FAF7F2]/60 transition-colors ${
                                                    !product.active ? 'opacity-60' : ''
                                                }`}
                                            >
                                                <td className="px-5 py-4">
                                                    <div className="flex items-center gap-3">
                                                        <div className="relative w-11 h-11 rounded-xl overflow-hidden bg-[#FAF7F2] border border-[#E8E1D5] flex-shrink-0">
                                                            {product.image_url ? (
                                                                <Image
                                                                    src={product.image_url}
                                                                    alt={product.name}
                                                                    fill
                                                                    className="object-cover"
                                                                />
                                                            ) : (
                                                                <div className="w-full h-full flex items-center justify-center text-[#998E84] text-[10px]">
                                                                    N/A
                                                                </div>
                                                            )}
                                                        </div>
                                                        <div>
                                                            <div className="font-bold text-[#221E1B] flex items-center gap-2">
                                                                <span>{product.name}</span>
                                                                {!product.active && (
                                                                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-600 border border-zinc-200">
                                                                        Inactif
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <div className="text-xs text-[#6F665E]">
                                                                {product.category || 'Sans catégorie'}
                                                            </div>
                                                        </div>
                                                    </div>
                                                </td>

                                                <td className="px-5 py-4 font-bold text-[#4A5D28]">
                                                    {formatCurrency(product.price)}
                                                </td>

                                                <td className="px-5 py-4">
                                                    {product.track_stock ? (
                                                        <div>
                                                            <div className="font-extrabold text-base text-[#221E1B]">
                                                                {formatStockBadgeText(
                                                                    product.stock_quantity,
                                                                    product.stock_unit
                                                                )}
                                                            </div>
                                                            <div className="text-[11px] text-[#857B74]">
                                                                Seuil d&apos;alerte : {product.min_stock_alert} · Valeur :{' '}
                                                                {formatCurrency(product.price * product.stock_quantity)}
                                                            </div>
                                                        </div>
                                                    ) : (
                                                        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6F665E]">
                                                            <InfinityIcon className="w-4 h-4 text-[#4A5D28]" />
                                                            <span>Stock non suivi (illimité)</span>
                                                        </div>
                                                    )}
                                                </td>

                                                <td className="px-5 py-4 text-center">
                                                    {status === 'in_stock' && (
                                                        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                            En stock
                                                        </span>
                                                    )}
                                                    {status === 'low_stock' && (
                                                        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-300">
                                                            Stock faible
                                                        </span>
                                                    )}
                                                    {status === 'out_of_stock' && (
                                                        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-red-50 text-red-700 border border-red-200">
                                                            Rupture
                                                        </span>
                                                    )}
                                                    {status === 'unlimited' && (
                                                        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-[#EFE7DA] text-[#5B5550] border border-[#D8CEC0]">
                                                            Illimité
                                                        </span>
                                                    )}
                                                </td>

                                                <td className="px-5 py-4">
                                                    <div className="flex items-center justify-end gap-1.5">
                                                        {product.track_stock && (
                                                            <>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => openModal(product, 'restock')}
                                                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition-colors cursor-pointer"
                                                                    title="Ajouter au stock (Production / Entrée)"
                                                                >
                                                                    <Plus className="w-3.5 h-3.5" />
                                                                    <span>Entrée</span>
                                                                </button>

                                                                <button
                                                                    type="button"
                                                                    onClick={() => openModal(product, 'loss')}
                                                                    disabled={product.stock_quantity <= 0}
                                                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-red-50 text-red-700 border border-red-200 hover:bg-red-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                                                                    title="Retirer du stock (Perte / Casse)"
                                                                >
                                                                    <Minus className="w-3.5 h-3.5" />
                                                                    <span>Sortie</span>
                                                                </button>

                                                                <button
                                                                    type="button"
                                                                    onClick={() => openModal(product, 'adjustment')}
                                                                    className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#FAF7F2] text-[#221E1B] border border-[#E8E1D5] hover:border-[#4A5D28]/50 transition-colors cursor-pointer"
                                                                    title="Définir la quantité exacte (Inventaire)"
                                                                >
                                                                    Inventaire
                                                                </button>
                                                            </>
                                                        )}

                                                        <button
                                                            type="button"
                                                            onClick={() => openModal(product, 'settings')}
                                                            className="p-1.5 rounded-lg text-[#6F665E] hover:text-[#4A5D28] hover:bg-[#FAF7F2] border border-transparent hover:border-[#E8E1D5] transition-colors cursor-pointer"
                                                            title="Paramètres de suivi et seuil d'alerte"
                                                        >
                                                            <SlidersHorizontal className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* ======================= TAB 2: HISTORIQUE D'AUDIT ======================= */}
            {activeTab === 'history' && (
                <div className="bg-white border border-[#E8E1D5] rounded-2xl shadow-xs overflow-hidden">
                    <div className="p-4 border-b border-[#E8E1D5] bg-[#FAF7F2] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="relative flex-1 max-w-md">
                            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#857B74]" />
                            <input
                                type="text"
                                value={historySearch}
                                onChange={(e) => setHistorySearch(e.target.value)}
                                placeholder="Filtrer par produit, motif ou n° de commande..."
                                className="w-full pl-10 pr-4 py-2 text-sm bg-white border border-[#E8E1D5] rounded-xl text-[#221E1B] placeholder:text-[#A89E96] focus:outline-none focus:ring-2 focus:ring-[#4A5D28]/20 focus:border-[#4A5D28]"
                            />
                        </div>

                        <select
                            value={historyTypeFilter}
                            onChange={(e) => setHistoryTypeFilter(e.target.value)}
                            className="px-3.5 py-2 text-xs font-semibold bg-white border border-[#E8E1D5] rounded-xl text-[#221E1B] focus:outline-none focus:ring-2 focus:ring-[#4A5D28]/20"
                        >
                            <option value="all">Tous les types de mouvement</option>
                            <option value="order_sale">Vente commande</option>
                            <option value="order_cancel">Retour annulation</option>
                            <option value="restock">Entrée / Production</option>
                            <option value="loss">Sortie / Perte</option>
                            <option value="adjustment">Ajustement inventaire</option>
                            <option value="initial">Stock initial</option>
                        </select>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left">
                            <thead className="bg-[#FAF7F2] text-[#6F665E] font-semibold border-b border-[#E8E1D5] text-xs uppercase tracking-wider">
                                <tr>
                                    <th className="px-5 py-3.5">Date / Heure</th>
                                    <th className="px-5 py-3.5">Produit</th>
                                    <th className="px-5 py-3.5">Type</th>
                                    <th className="px-5 py-3.5 text-center">Variation</th>
                                    <th className="px-5 py-3.5 text-center">Avant → Après</th>
                                    <th className="px-5 py-3.5">Motif / Référence</th>
                                    <th className="px-5 py-3.5">Auteur</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#E8E1D5]/60 text-[#221E1B]">
                                {filteredMovements.length === 0 ? (
                                    <tr>
                                        <td colSpan={7} className="px-6 py-12 text-center text-[#857B74]">
                                            Aucun mouvement de stock enregistré pour ce filtre.
                                        </td>
                                    </tr>
                                ) : (
                                    filteredMovements.map((m) => {
                                        const meta = MOVEMENT_TYPE_META[m.movement_type] || {
                                            label: m.movement_type,
                                            badgeClass: 'bg-zinc-100 text-zinc-700 border-zinc-200',
                                        };
                                        const isPositive = m.quantity_delta > 0;
                                        return (
                                            <tr key={m.id} className="hover:bg-[#FAF7F2]/60 transition-colors">
                                                <td className="px-5 py-3.5 text-xs text-[#6F665E] whitespace-nowrap">
                                                    {new Date(m.created_at).toLocaleString('fr-CH')}
                                                </td>
                                                <td className="px-5 py-3.5 font-semibold text-[#221E1B]">
                                                    {m.product_name || m.product_id.slice(0, 8)}
                                                </td>
                                                <td className="px-5 py-3.5">
                                                    <span
                                                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${meta.badgeClass}`}
                                                    >
                                                        {meta.label}
                                                    </span>
                                                </td>
                                                <td className="px-5 py-3.5 text-center font-mono font-extrabold">
                                                    <span className={isPositive ? 'text-emerald-700' : 'text-red-600'}>
                                                        {isPositive ? `+${m.quantity_delta}` : m.quantity_delta}
                                                    </span>
                                                </td>
                                                <td className="px-5 py-3.5 text-center text-xs font-mono text-[#5B5550]">
                                                    <span>{m.quantity_before}</span>
                                                    <ArrowRight className="w-3 h-3 inline mx-1 text-[#A89E96]" />
                                                    <strong className="text-[#221E1B]">{m.quantity_after}</strong>
                                                </td>
                                                <td className="px-5 py-3.5 text-xs text-[#5B5550] max-w-xs">
                                                    <span>{m.reason || '—'}</span>
                                                    {m.order_id && (
                                                        <span className="ml-1.5 font-mono text-[11px] text-[#4A5D28]">
                                                            (#{m.order_id.slice(0, 8)})
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="px-5 py-3.5 text-xs text-[#857B74] font-mono">
                                                    {m.performed_by}
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* ======================= MODAL D'AJUSTEMENT / PARAMÈTRES ======================= */}
            {selectedProduct && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#221E1B]/50 backdrop-blur-xs">
                    <div className="w-full max-w-md bg-white rounded-2xl border border-[#E8E1D5] shadow-2xl overflow-hidden">
                        <div className="flex items-center justify-between px-5 py-4 bg-[#FAF7F2] border-b border-[#E8E1D5]">
                            <div>
                                <h3 className="font-bold text-base text-[#221E1B] font-serif">
                                    {modalMode === 'restock' && 'Entrée de Stock / Production'}
                                    {modalMode === 'loss' && 'Sortie de Stock / Perte'}
                                    {modalMode === 'adjustment' && "Ajustement d'Inventaire"}
                                    {modalMode === 'settings' && 'Paramètres du Stock'}
                                </h3>
                                <p className="text-xs text-[#6F665E] mt-0.5">{selectedProduct.name}</p>
                            </div>
                            <button
                                type="button"
                                onClick={closeModal}
                                className="p-1.5 text-[#6F665E] hover:text-[#221E1B] rounded-lg hover:bg-white cursor-pointer"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <form onSubmit={handleModalSubmit} className="p-5 space-y-4">
                            {modalMode === 'settings' ? (
                                <>
                                    <label className="flex items-center gap-3 p-3 rounded-xl bg-[#FAF7F2] border border-[#E8E1D5] cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={settingsTrackStock}
                                            onChange={(e) => setSettingsTrackStock(e.target.checked)}
                                            className="w-5 h-5 accent-[#4A5D28] rounded"
                                        />
                                        <div>
                                            <span className="text-sm font-bold text-[#221E1B] block">
                                                Activer le suivi du stock
                                            </span>
                                            <span className="text-xs text-[#6F665E]">
                                                Déduit automatiquement lors des commandes clients
                                            </span>
                                        </div>
                                    </label>

                                    <div className="grid grid-cols-2 gap-3">
                                        <div className="space-y-1.5">
                                            <label className="block text-xs font-semibold uppercase tracking-wider text-[#5B5550]">
                                                Seuil d&apos;alerte
                                            </label>
                                            <input
                                                type="number"
                                                min={0}
                                                required
                                                value={settingsMinAlert}
                                                onChange={(e) => setSettingsMinAlert(e.target.value)}
                                                className="w-full px-3.5 py-2.5 bg-white border border-[#E8E1D5] rounded-xl text-sm text-[#221E1B] focus:outline-none focus:ring-2 focus:ring-[#4A5D28]/20 focus:border-[#4A5D28]"
                                            />
                                        </div>

                                        <div className="space-y-1.5">
                                            <label className="block text-xs font-semibold uppercase tracking-wider text-[#5B5550]">
                                                Unité
                                            </label>
                                            <input
                                                type="text"
                                                required
                                                maxLength={30}
                                                value={settingsUnit}
                                                onChange={(e) => setSettingsUnit(e.target.value)}
                                                placeholder="bocal, pot, pièce..."
                                                className="w-full px-3.5 py-2.5 bg-white border border-[#E8E1D5] rounded-xl text-sm text-[#221E1B] focus:outline-none focus:ring-2 focus:ring-[#4A5D28]/20 focus:border-[#4A5D28]"
                                            />
                                        </div>
                                    </div>
                                </>
                            ) : (
                                <>
                                    {/* Current -> Next Preview */}
                                    <div className="flex items-center justify-between p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E8E1D5]">
                                        <div>
                                            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#857B74] block">
                                                Stock actuel
                                            </span>
                                            <span className="text-lg font-extrabold text-[#221E1B]">
                                                {formatStockBadgeText(
                                                    selectedProduct.stock_quantity,
                                                    selectedProduct.stock_unit
                                                )}
                                            </span>
                                        </div>
                                        <ArrowRight className="w-5 h-5 text-[#A89E96]" />
                                        <div className="text-right">
                                            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#857B74] block">
                                                Nouveau stock
                                            </span>
                                            <span
                                                className={`text-lg font-extrabold ${
                                                    previewNextQty !== null && previewNextQty < 0
                                                        ? 'text-red-600'
                                                        : 'text-[#4A5D28]'
                                                }`}
                                            >
                                                {previewNextQty !== null
                                                    ? formatStockBadgeText(
                                                          previewNextQty,
                                                          selectedProduct.stock_unit
                                                      )
                                                    : '—'}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="space-y-1.5">
                                        <label className="block text-xs font-semibold uppercase tracking-wider text-[#5B5550]">
                                            {modalMode === 'restock' && 'Quantité à ajouter'}
                                            {modalMode === 'loss' && 'Quantité à retirer'}
                                            {modalMode === 'adjustment' && 'Nouvelle quantité exacte'}
                                        </label>
                                        <input
                                            type="number"
                                            min={modalMode === 'adjustment' ? 0 : 1}
                                            max={modalMode === 'loss' ? selectedProduct.stock_quantity : undefined}
                                            required
                                            value={quantityInput}
                                            onChange={(e) => setQuantityInput(e.target.value)}
                                            className="w-full px-4 py-2.5 bg-white border border-[#E8E1D5] rounded-xl text-base font-bold text-[#221E1B] focus:outline-none focus:ring-2 focus:ring-[#4A5D28]/20 focus:border-[#4A5D28]"
                                        />
                                    </div>

                                    <div className="space-y-2">
                                        <label className="block text-xs font-semibold uppercase tracking-wider text-[#5B5550]">
                                            Motif / Référence (Audit)
                                        </label>
                                        <input
                                            type="text"
                                            value={reasonInput}
                                            onChange={(e) => setReasonInput(e.target.value)}
                                            placeholder="Ex: Lot production du jour, casse, inventaire..."
                                            className="w-full px-3.5 py-2.5 bg-white border border-[#E8E1D5] rounded-xl text-sm text-[#221E1B] placeholder:text-[#A89E96] focus:outline-none focus:ring-2 focus:ring-[#4A5D28]/20 focus:border-[#4A5D28]"
                                        />
                                        <div className="flex flex-wrap gap-1.5">
                                            {QUICK_REASONS[modalMode].map((chip) => (
                                                <button
                                                    key={chip}
                                                    type="button"
                                                    onClick={() => setReasonInput(chip)}
                                                    className="px-2.5 py-1 text-[11px] font-medium rounded-full bg-[#FAF7F2] text-[#5B5550] border border-[#E8E1D5] hover:border-[#4A5D28] hover:text-[#4A5D28] transition-colors cursor-pointer"
                                                >
                                                    {chip}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </>
                            )}

                            {modalError && (
                                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
                                    {modalError}
                                </div>
                            )}

                            <div className="flex items-center justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={closeModal}
                                    disabled={submitting}
                                    className="px-4 py-2.5 text-xs font-semibold text-[#5B5550] bg-white border border-[#E8E1D5] rounded-xl hover:bg-[#FAF7F2] cursor-pointer"
                                >
                                    Annuler
                                </button>
                                <button
                                    type="submit"
                                    disabled={
                                        submitting ||
                                        (modalMode !== 'settings' &&
                                            previewNextQty !== null &&
                                            previewNextQty < 0)
                                    }
                                    className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold text-white bg-[#4A5D28] hover:bg-[#3E4F21] rounded-xl shadow-xs disabled:opacity-50 cursor-pointer"
                                >
                                    {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                                    <span>Confirmer</span>
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

