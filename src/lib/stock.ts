import type { StockMovementType, StockStatus } from '@/types';

export interface StockableProduct {
    id: string;
    name: string;
    active?: boolean;
    track_stock: boolean;
    stock_quantity: number;
    min_stock_alert?: number;
    stock_unit?: string;
}

/**
 * Pure function to compute the display status of a product's stock.
 */
export function getStockStatus(product: Pick<StockableProduct, 'track_stock' | 'stock_quantity' | 'min_stock_alert'>): StockStatus {
    if (!product.track_stock) {
        return 'unlimited';
    }
    const qty = Number(product.stock_quantity ?? 0);
    const minAlert = Number(product.min_stock_alert ?? 5);

    if (qty <= 0) {
        return 'out_of_stock';
    }
    if (qty <= minAlert) {
        return 'low_stock';
    }
    return 'in_stock';
}

/**
 * Pure function to validate if a customer can add `delta` units of a product to the cart.
 */
export function canAddQuantityToCart(
    product: Pick<StockableProduct, 'track_stock' | 'stock_quantity'>,
    currentQtyInCart: number,
    delta = 1
): { allowed: boolean; maxAllowed: number | null; reason?: string } {
    if (!product.track_stock) {
        return { allowed: true, maxAllowed: null };
    }

    const available = Math.max(0, Math.floor(Number(product.stock_quantity ?? 0)));
    if (available <= 0) {
        return {
            allowed: false,
            maxAllowed: 0,
            reason: 'Ce produit est actuellement en rupture de stock.',
        };
    }

    const nextQty = currentQtyInCart + delta;
    if (nextQty > available) {
        return {
            allowed: false,
            maxAllowed: available,
            reason: `Stock maximum atteint (${available} disponible${available > 1 ? 's' : ''}).`,
        };
    }

    return { allowed: true, maxAllowed: available };
}

/**
 * Pure helper to format unit labels in French (e.g., "1 bocal", "12 bocaux").
 */
export function formatStockUnit(quantity: number, unit = 'bocal'): string {
    const cleanUnit = (unit || 'bocal').trim();
    const absQty = Math.abs(quantity);

    if (absQty <= 1) {
        return cleanUnit;
    }

    const lower = cleanUnit.toLowerCase();
    if (lower === 'bocal') return 'bocaux';
    if (lower.endsWith('s') || lower.endsWith('x')) return cleanUnit;
    return `${cleanUnit}s`;
}

export function formatStockBadgeText(quantity: number, unit = 'bocal'): string {
    return `${quantity} ${formatStockUnit(quantity, unit)}`;
}

/**
 * Pure helper to reconcile persisted cart items (localStorage) against live stock from DB.
 */
export function reconcileCartWithLiveProducts<
    T extends { id: string; name: string; price: number; quantity: number; stock_quantity?: number; track_stock?: boolean }
>(
    cartItems: T[],
    liveProducts: Array<{ id: string; name: string; price: number; track_stock: boolean; stock_quantity: number }>
): { items: T[]; warnings: string[]; changed: boolean } {
    const liveMap = new Map(liveProducts.map((p) => [p.id, p]));
    const warnings: string[] = [];
    let changed = false;
    const updatedItems: T[] = [];

    for (const item of cartItems) {
        const live = liveMap.get(item.id);
        if (!live) {
            warnings.push(`"${item.name}" n'est plus disponible et a été retiré du panier.`);
            changed = true;
            continue;
        }

        const nextPrice = Number(live.price);
        if (nextPrice !== item.price || item.stock_quantity !== live.stock_quantity || item.track_stock !== live.track_stock) {
            changed = true;
        }

        if (live.track_stock) {
            if (live.stock_quantity <= 0) {
                warnings.push(`"${live.name}" est en rupture de stock et a été retiré du panier.`);
                changed = true;
                continue;
            }
            if (item.quantity > live.stock_quantity) {
                warnings.push(
                    `Quantité ajustée pour "${live.name}" : ${live.stock_quantity} disponible(s) au lieu de ${item.quantity}.`
                );
                changed = true;
                updatedItems.push({
                    ...item,
                    name: live.name,
                    price: nextPrice,
                    quantity: live.stock_quantity,
                    track_stock: live.track_stock,
                    stock_quantity: live.stock_quantity,
                });
                continue;
            }
        }

        updatedItems.push({
            ...item,
            name: live.name,
            price: nextPrice,
            track_stock: live.track_stock,
            stock_quantity: live.stock_quantity,
        });
    }

    return { items: updatedItems, warnings, changed };
}

export const MOVEMENT_TYPE_META: Record<
    StockMovementType,
    { label: string; badgeClass: string }
> = {
    initial: {
        label: 'Stock initial',
        badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    },
    restock: {
        label: 'Entrée / Production',
        badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    },
    order_sale: {
        label: 'Vente commande',
        badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
    },
    order_cancel: {
        label: 'Retour annulation',
        badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    },
    adjustment: {
        label: 'Ajustement inventaire',
        badgeClass: 'bg-[#EFE7DA] text-[#4A5D28] border-[#D8CEC0]',
    },
    loss: {
        label: 'Sortie / Perte',
        badgeClass: 'bg-red-50 text-red-700 border-red-200',
    },
};

