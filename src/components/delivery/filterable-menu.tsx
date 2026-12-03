'use client';

import { useEffect, useState } from 'react';
import { CategoryGrid } from './category-grid';
import { ProductList, type StorefrontProduct } from './product-list';
import { Category } from '@/types';
import { useCartStore } from '@/lib/store';

interface FilterableMenuProps {
    products: StorefrontProduct[];
    categories: Category[];
}

export default function FilterableMenu({ products, categories }: FilterableMenuProps) {
    const [selectedCategory, setSelectedCategory] = useState('all');
    const syncWithLiveProducts = useCartStore((state) => state.syncWithLiveProducts);

    useEffect(() => {
        syncWithLiveProducts(
            products.map((p) => ({
                id: p.id,
                name: p.name,
                price: Number(p.price),
                track_stock: Boolean(p.track_stock),
                stock_quantity: Number(p.stock_quantity ?? 0),
            }))
        );
    }, [products, syncWithLiveProducts]);

    return (
        <>
            <section className="mb-8 sticky top-16 sm:top-20 z-40 bg-[#FAF7F2]/95 backdrop-blur-sm py-2 -mx-4 px-4 md:static md:bg-transparent md:p-0">
                <CategoryGrid
                    selectedCategory={selectedCategory}
                    onSelectCategory={setSelectedCategory}
                    categories={categories}
                />
            </section>

            <section>
                <ProductList
                    products={products}
                    categories={categories}
                    selectedCategory={selectedCategory}
                />
            </section>
        </>
    );
}
