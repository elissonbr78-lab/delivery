'use client';

import Image from 'next/image';
import { useCartStore } from '@/lib/store';
import { formatCurrency } from '@/lib/whatsapp';
import { formatStockBadgeText, getStockStatus } from '@/lib/stock';
import { Plus, Check, Ban } from 'lucide-react';
import { Category } from '@/types';
import { useState } from 'react';

export interface StorefrontProduct {
    id: string;
    name: string;
    description: string;
    price: number;
    image_url: string | null;
    category: string;
    track_stock: boolean;
    stock_quantity: number;
    min_stock_alert: number;
    stock_unit: string;
}

interface ProductListProps {
    products: StorefrontProduct[];
    categories: Category[];
    selectedCategory: string;
}

const CATEGORY_EMOJIS: Record<string, string> = {
    'Conserves': '🫙',
    'Légumes': '🫑',
    'Sauces & Condiments': '🥫',
    'Confitures & Douceurs': '🍯',
    'Grillades & Rodizio': '🫙',
    'Burgers Barbacoa': '🫙',
    'Accompagnements': '🥗',
    'Boissons': '🥤',
    'Desserts': '🍨',
};

export function ProductList({ products, categories, selectedCategory }: ProductListProps) {
    const addItem = useCartStore((state) => state.addItem);
    const cartItems = useCartStore((state) => state.items);
    const [justAddedId, setJustAddedId] = useState<string | null>(null);
    const [limitMessage, setLimitMessage] = useState<{ id: string; text: string } | null>(null);

    const getCartQuantity = (productId: string) => {
        const item = cartItems.find((i) => i.id === productId);
        return item ? item.quantity : 0;
    };

    const handleAddToCart = (product: StorefrontProduct) => {
        const stockStatus = getStockStatus(product);
        if (stockStatus === 'out_of_stock') return;

        const result = addItem({
            id: product.id,
            name: product.name,
            price: Number(product.price),
            quantity: 1,
            image_url: product.image_url,
            track_stock: product.track_stock,
            stock_quantity: product.stock_quantity,
            stock_unit: product.stock_unit,
        });

        if (!result.ok) {
            setLimitMessage({
                id: product.id,
                text: result.reason || 'Stock maximum atteint.',
            });
            setTimeout(() => {
                setLimitMessage((curr) => (curr?.id === product.id ? null : curr));
            }, 2500);
            return;
        }

        setJustAddedId(product.id);
        setTimeout(() => {
            setJustAddedId((curr) => (curr === product.id ? null : curr));
        }, 1200);
    };

    if (products.length === 0) {
        return (
            <div className="text-center py-16 text-[#857B74] bg-white rounded-3xl border border-[#E8E1D5] max-w-2xl mx-auto shadow-xs">
                <p className="text-base font-medium">Aucun article trouvé dans cette sélection.</p>
                <p className="text-xs text-[#A89E96] mt-1">Sélectionnez une autre catégorie ci-dessus pour découvrir nos conserves et spécialités.</p>
            </div>
        );
    }

    // Determine category groups
    const groupedCategories: { id: string; name: string; emoji: string; items: StorefrontProduct[] }[] = [];

    if (selectedCategory === 'all') {
        const categoryMap = new Map<string, StorefrontProduct[]>();
        products.forEach((p) => {
            const list = categoryMap.get(p.category) || [];
            list.push(p);
            categoryMap.set(p.category, list);
        });

        categories.forEach((cat) => {
            const items = categoryMap.get(cat.id) || categoryMap.get(cat.name) || [];
            if (items.length > 0) {
                groupedCategories.push({
                    id: cat.id,
                    name: cat.name,
                    emoji: CATEGORY_EMOJIS[cat.id] || CATEGORY_EMOJIS[cat.name] || '🫙',
                    items,
                });
                categoryMap.delete(cat.id);
                categoryMap.delete(cat.name);
            }
        });

        categoryMap.forEach((items, catId) => {
            if (items.length > 0) {
                groupedCategories.push({
                    id: catId,
                    name: catId,
                    emoji: CATEGORY_EMOJIS[catId] || '🫙',
                    items,
                });
            }
        });
    } else {
        const matchedCat = categories.find((c) => c.id === selectedCategory || c.name === selectedCategory);
        const catName = matchedCat ? matchedCat.name : selectedCategory;
        const items = products.filter((p) => p.category === selectedCategory || p.category === catName);

        if (items.length > 0) {
            groupedCategories.push({
                id: selectedCategory,
                name: catName,
                emoji: CATEGORY_EMOJIS[selectedCategory] || CATEGORY_EMOJIS[catName] || '🫙',
                items,
            });
        }
    }

    return (
        <div className="space-y-10 pb-20">
            {groupedCategories.map((group) => (
                <div key={group.id} className="space-y-4">
                    {/* Category Title Header */}
                    <div className="flex items-center gap-2.5 pb-2 border-b border-[#E8E1D5]">
                        <span className="text-2xl" role="img" aria-label={group.name}>
                            {group.emoji}
                        </span>
                        <h2 className="text-xl sm:text-2xl font-extrabold text-[#221E1B] tracking-tight font-serif">
                            {group.name}
                        </h2>
                        <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-[#EFE7DA] text-[#4A5D28] border border-[#E0D5C3]">
                            {group.items.length}
                        </span>
                    </div>

                    {/* 2-Column Responsive Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                        {group.items.map((product) => {
                            const qty = getCartQuantity(product.id);
                            const wasJustAdded = justAddedId === product.id;
                            const stockStatus = getStockStatus(product);
                            const isOutOfStock = stockStatus === 'out_of_stock';
                            const isLowStock = stockStatus === 'low_stock';
                            const isAtMaxInCart =
                                product.track_stock && qty >= product.stock_quantity && !isOutOfStock;

                            return (
                                <div
                                    key={product.id}
                                    onClick={() => {
                                        if (!isOutOfStock) handleAddToCart(product);
                                    }}
                                    aria-disabled={isOutOfStock}
                                    className={`group relative flex justify-between gap-3 p-3.5 sm:p-4 bg-white rounded-2xl border transition-all duration-200 text-left ${
                                        isOutOfStock
                                            ? 'border-[#E8E1D5] opacity-70 cursor-not-allowed'
                                            : 'border-[#E8E1D5] hover:bg-[#FDFBF7] hover:border-[#4A5D28]/40 shadow-xs hover:shadow-md cursor-pointer'
                                    }`}
                                >
                                    {/* Left: Product Info */}
                                    <div className="flex flex-col justify-between flex-1 min-w-0 pr-1">
                                        <div>
                                            <h3
                                                className={`font-bold text-[#221E1B] text-sm sm:text-base leading-snug line-clamp-2 ${
                                                    !isOutOfStock ? 'group-hover:text-[#4A5D28] transition-colors' : ''
                                                }`}
                                            >
                                                {product.name}
                                            </h3>

                                            <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                                                <span className="font-extrabold text-[#4A5D28] text-sm sm:text-base">
                                                    {formatCurrency(Number(product.price))}
                                                </span>

                                                {isOutOfStock && (
                                                    <span className="text-[10px] sm:text-[11px] font-bold px-2 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200">
                                                        Rupture de stock
                                                    </span>
                                                )}

                                                {isLowStock && (
                                                    <span className="text-[10px] sm:text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-300">
                                                        Plus que {formatStockBadgeText(product.stock_quantity, product.stock_unit)}
                                                    </span>
                                                )}

                                                {qty > 0 && (
                                                    <span className="text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#4A5D28]/10 text-[#4A5D28] border border-[#4A5D28]/25">
                                                        {qty} dans le panier
                                                    </span>
                                                )}
                                            </div>

                                            {limitMessage?.id === product.id && (
                                                <p className="text-[11px] font-semibold text-amber-700 mt-1">
                                                    {limitMessage.text}
                                                </p>
                                            )}

                                            {product.description && (
                                                <p className="text-xs text-[#6F665E] line-clamp-2 mt-1.5 leading-relaxed">
                                                    {product.description}
                                                </p>
                                            )}
                                        </div>
                                    </div>

                                    {/* Right: Square/Rounded Image with Bottom-Right Circular Plus Button */}
                                    <div className="relative w-24 h-24 sm:w-28 sm:h-28 flex-shrink-0 rounded-2xl overflow-hidden bg-[#FAF7F2] border border-[#E8E1D5]">
                                        {product.image_url ? (
                                            <Image
                                                src={product.image_url}
                                                alt={product.name}
                                                fill
                                                sizes="(max-width: 640px) 96px, 112px"
                                                className={`object-cover transition-transform duration-300 ${
                                                    isOutOfStock ? 'grayscale' : 'group-hover:scale-105'
                                                }`}
                                            />
                                        ) : (
                                            <div className="w-full h-full flex items-center justify-center text-[#998E84] text-xs font-semibold">
                                                Saveur
                                            </div>
                                        )}

                                        {/* Bottom-right circular button */}
                                        <button
                                            type="button"
                                            disabled={isOutOfStock || isAtMaxInCart}
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                handleAddToCart(product);
                                            }}
                                            aria-label={
                                                isOutOfStock
                                                    ? `${product.name} en rupture de stock`
                                                    : `Ajouter ${product.name}`
                                            }
                                            title={
                                                isOutOfStock
                                                    ? 'Rupture de stock'
                                                    : isAtMaxInCart
                                                      ? 'Stock maximum atteint'
                                                      : `Ajouter ${product.name}`
                                            }
                                            className={`absolute bottom-1.5 right-1.5 w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center shadow-md transition-all duration-200 z-10 ${
                                                isOutOfStock
                                                    ? 'bg-zinc-400 text-white cursor-not-allowed'
                                                    : isAtMaxInCart
                                                      ? 'bg-amber-600 text-white cursor-not-allowed opacity-85'
                                                      : wasJustAdded
                                                        ? 'bg-[#4A5D28] text-white scale-110 cursor-pointer'
                                                        : 'bg-[#4A5D28] hover:bg-[#3E4F21] text-white hover:scale-105 active:scale-90 cursor-pointer'
                                            }`}
                                        >
                                            {isOutOfStock ? (
                                                <Ban className="w-3.5 h-3.5 stroke-[2.5]" />
                                            ) : wasJustAdded ? (
                                                <Check className="w-4 h-4 stroke-[2.5]" />
                                            ) : (
                                                <Plus className="w-4 h-4 stroke-[2.5]" />
                                            )}
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            ))}
        </div>
    );
}
