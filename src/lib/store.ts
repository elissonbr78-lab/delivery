import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { canAddQuantityToCart, reconcileCartWithLiveProducts } from '@/lib/stock';
import type { StockConflictItem } from '@/types';

export interface CartItem {
    id: string;
    name: string;
    price: number;
    quantity: number;
    image_url: string | null;
    track_stock?: boolean;
    stock_quantity?: number;
    stock_unit?: string;
}

interface LiveStockProduct {
    id: string;
    name: string;
    price: number;
    track_stock: boolean;
    stock_quantity: number;
}

interface CartActionResult {
    ok: boolean;
    reason?: string;
}

interface CartStore {
    items: CartItem[];
    isCartOpen: boolean;
    total: number;
    stockWarnings: string[];

    addItem: (item: CartItem) => CartActionResult;
    removeItem: (id: string) => void;
    updateQuantity: (id: string, quantity: number) => CartActionResult;
    syncWithLiveProducts: (liveProducts: LiveStockProduct[]) => string[];
    applyStockConflicts: (conflicts: StockConflictItem[]) => string[];
    clearStockWarnings: () => void;
    clearCart: () => void;
    toggleCart: () => void;
    setCartOpen: (isOpen: boolean) => void;
}

function calcTotal(items: CartItem[]): number {
    return Math.round(items.reduce((acc, item) => acc + item.price * item.quantity, 0) * 100) / 100;
}

export const useCartStore = create<CartStore>()(
    persist(
        (set, get) => ({
            items: [],
            isCartOpen: false,
            total: 0,
            stockWarnings: [],

            addItem: (newItem) => {
                const { items } = get();
                const existingItem = items.find((item) => item.id === newItem.id);
                const currentQty = existingItem ? existingItem.quantity : 0;

                const trackStock = newItem.track_stock ?? existingItem?.track_stock ?? false;
                const stockQty = newItem.stock_quantity ?? existingItem?.stock_quantity ?? 0;

                if (trackStock) {
                    const check = canAddQuantityToCart(
                        { track_stock: trackStock, stock_quantity: stockQty },
                        currentQty,
                        1
                    );
                    if (!check.allowed) {
                        return { ok: false, reason: check.reason };
                    }
                }

                let newItems: CartItem[];
                if (existingItem) {
                    newItems = items.map((item) =>
                        item.id === newItem.id
                            ? {
                                  ...item,
                                  price: newItem.price,
                                  track_stock: trackStock,
                                  stock_quantity: stockQty,
                                  stock_unit: newItem.stock_unit ?? item.stock_unit,
                                  quantity: item.quantity + 1,
                              }
                            : item
                    );
                } else {
                    newItems = [
                        ...items,
                        {
                            ...newItem,
                            track_stock: trackStock,
                            stock_quantity: stockQty,
                            quantity: 1,
                        },
                    ];
                }

                set({ items: newItems, total: calcTotal(newItems), isCartOpen: true });
                return { ok: true };
            },

            removeItem: (id) => {
                const { items } = get();
                const newItems = items.filter((item) => item.id !== id);
                set({ items: newItems, total: calcTotal(newItems) });
            },

            updateQuantity: (id, quantity) => {
                const { items } = get();
                if (quantity <= 0) {
                    get().removeItem(id);
                    return { ok: true };
                }

                const existing = items.find((item) => item.id === id);
                if (!existing) return { ok: false, reason: 'Article introuvable dans le panier.' };

                if (existing.track_stock && existing.stock_quantity !== undefined) {
                    const maxAvailable = Math.max(0, Math.floor(existing.stock_quantity));
                    if (quantity > maxAvailable) {
                        return {
                            ok: false,
                            reason: `Stock maximum atteint (${maxAvailable} disponible${maxAvailable > 1 ? 's' : ''}).`,
                        };
                    }
                }

                const newItems = items.map((item) =>
                    item.id === id ? { ...item, quantity } : item
                );
                set({ items: newItems, total: calcTotal(newItems) });
                return { ok: true };
            },

            syncWithLiveProducts: (liveProducts) => {
                const { items } = get();
                if (items.length === 0) return [];

                const reconciled = reconcileCartWithLiveProducts(items, liveProducts);
                if (reconciled.changed) {
                    set({
                        items: reconciled.items,
                        total: calcTotal(reconciled.items),
                        stockWarnings: reconciled.warnings,
                    });
                }
                return reconciled.warnings;
            },

            applyStockConflicts: (conflicts) => {
                const { items } = get();
                const conflictMap = new Map(conflicts.map((c) => [c.id, c]));
                const warnings: string[] = [];
                const updatedItems: CartItem[] = [];

                for (const item of items) {
                    const conflict = conflictMap.get(item.id);
                    if (!conflict) {
                        updatedItems.push(item);
                        continue;
                    }

                    if (!conflict.active || conflict.available <= 0) {
                        warnings.push(
                            `"${conflict.name}" n'est plus en stock et a été retiré de votre panier.`
                        );
                        continue;
                    }

                    warnings.push(
                        `"${conflict.name}" : quantité ajustée à ${conflict.available} (stock disponible).`
                    );
                    updatedItems.push({
                        ...item,
                        quantity: conflict.available,
                        stock_quantity: conflict.available,
                        track_stock: true,
                    });
                }

                set({
                    items: updatedItems,
                    total: calcTotal(updatedItems),
                    stockWarnings: warnings,
                });
                return warnings;
            },

            clearStockWarnings: () => set({ stockWarnings: [] }),

            clearCart: () => set({ items: [], total: 0, stockWarnings: [] }),

            toggleCart: () => set((state) => ({ isCartOpen: !state.isCartOpen })),
            setCartOpen: (isOpen) => set({ isCartOpen: isOpen }),
        }),
        {
            name: 'fait-main-cart',
            partialize: (state) => ({
                items: state.items,
                total: state.total,
            }),
        }
    )
);
