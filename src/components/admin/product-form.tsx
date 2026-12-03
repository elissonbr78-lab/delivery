'use client';

import { createProduct, updateProduct } from '@/app/admin/actions';
import { useState } from 'react';
import { Loader2, ArrowLeft, Image as ImageIcon, Package } from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { Category } from '@/types';

interface Product {
    id?: string;
    name: string;
    description: string;
    price: number;
    category: string;
    image_url: string | null;
    active: boolean;
    track_stock?: boolean;
    stock_quantity?: number;
    min_stock_alert?: number;
    stock_unit?: string;
}

interface ProductFormProps {
    product?: Product;
    categories: Category[];
}

export function ProductForm({ product, categories }: ProductFormProps) {
    const [loading, setLoading] = useState(false);
    const [imageUrl, setImageUrl] = useState(product?.image_url || '');
    const [trackStock, setTrackStock] = useState<boolean>(product?.track_stock ?? true);

    const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setLoading(true);
        const formData = new FormData(event.currentTarget);

        try {
            if (product?.id) {
                await updateProduct(product.id, formData);
            } else {
                await createProduct(formData);
            }
        } catch (error) {
            // Next.js redirect() throws a special NEXT_REDIRECT error that should propagate cleanly
            if (
                error &&
                typeof error === 'object' &&
                'digest' in error &&
                typeof (error as { digest?: string }).digest === 'string' &&
                (error as { digest: string }).digest.startsWith('NEXT_REDIRECT')
            ) {
                throw error;
            }
            console.error(error);
            alert("Erreur lors de l'enregistrement de l'article");
        } finally {
            setLoading(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-6 max-w-2xl text-[#221E1B]">
            <div className="space-y-4 bg-white border border-[#E8E1D5] p-6 sm:p-8 rounded-2xl shadow-xs">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                        <label htmlFor="name" className="block text-xs font-semibold uppercase tracking-wider text-[#5B5550]">
                            Nom du Produit / Conserve
                        </label>
                        <input
                            type="text"
                            id="name"
                            name="name"
                            required
                            placeholder="Ex: Piments & Légumes Confits"
                            defaultValue={product?.name}
                            className="w-full px-4 py-2.5 bg-white border border-[#E8E1D5] rounded-xl text-sm text-[#221E1B] placeholder:text-[#A89E96] focus:outline-none focus:ring-2 focus:ring-[#4A5D28]/20 focus:border-[#4A5D28] transition-all"
                        />
                    </div>

                    <div className="space-y-1.5">
                        <label htmlFor="price" className="block text-xs font-semibold uppercase tracking-wider text-[#5B5550]">
                            Prix (CHF)
                        </label>
                        <input
                            type="number"
                            id="price"
                            name="price"
                            step="0.05"
                            required
                            placeholder="Ex: 14.50"
                            defaultValue={product?.price}
                            className="w-full px-4 py-2.5 bg-white border border-[#E8E1D5] rounded-xl text-sm text-[#221E1B] placeholder:text-[#A89E96] focus:outline-none focus:ring-2 focus:ring-[#4A5D28]/20 focus:border-[#4A5D28] transition-all"
                        />
                    </div>
                </div>

                <div className="space-y-1.5">
                    <label htmlFor="description" className="block text-xs font-semibold uppercase tracking-wider text-[#5B5550]">
                        Description & Ingrédients
                    </label>
                    <textarea
                        id="description"
                        name="description"
                        rows={3}
                        required
                        placeholder="Description des ingrédients, origine, conservation..."
                        defaultValue={product?.description}
                        className="w-full px-4 py-2.5 bg-white border border-[#E8E1D5] rounded-xl text-sm text-[#221E1B] placeholder:text-[#A89E96] focus:outline-none focus:ring-2 focus:ring-[#4A5D28]/20 focus:border-[#4A5D28] transition-all"
                    />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                    <div className="space-y-1.5">
                        <label htmlFor="category" className="block text-xs font-semibold uppercase tracking-wider text-[#5B5550]">
                            Catégorie
                        </label>
                        <select
                            id="category"
                            name="category"
                            required
                            defaultValue={product?.category || ''}
                            className="w-full px-4 py-2.5 bg-white border border-[#E8E1D5] rounded-xl text-sm text-[#221E1B] focus:outline-none focus:ring-2 focus:ring-[#4A5D28]/20 focus:border-[#4A5D28] transition-all"
                        >
                            <option value="" disabled className="text-[#857B74]">Sélectionner une catégorie...</option>
                            {categories.map(cat => (
                                <option key={cat.id} value={cat.id} className="text-[#221E1B]">{cat.name}</option>
                            ))}
                        </select>
                    </div>

                    <div className="flex items-center space-x-3 pt-6">
                        <input
                            type="checkbox"
                            id="active"
                            name="active"
                            defaultChecked={product?.active ?? true}
                            className="w-5 h-5 accent-[#4A5D28] border-[#E8E1D5] rounded cursor-pointer"
                        />
                        <label htmlFor="active" className="text-sm font-medium text-[#221E1B] select-none cursor-pointer">
                            Article Actif au Catalogue
                        </label>
                    </div>
                </div>
            </div>

            {/* Gestion du Stock */}
            <div className="bg-white border border-[#E8E1D5] p-6 sm:p-8 rounded-2xl shadow-xs space-y-4">
                <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-[#4A5D28] font-semibold text-sm">
                        <Package className="w-4 h-4" />
                        <span>Gestion du Stock</span>
                    </div>

                    <label className="inline-flex items-center gap-2.5 text-sm font-medium text-[#221E1B] cursor-pointer select-none">
                        <input
                            type="checkbox"
                            id="track_stock"
                            name="track_stock"
                            checked={trackStock}
                            onChange={(e) => setTrackStock(e.target.checked)}
                            className="w-4 h-4 accent-[#4A5D28] border-[#E8E1D5] rounded cursor-pointer"
                        />
                        <span>Suivre le stock</span>
                    </label>
                </div>

                {trackStock ? (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
                        <div className="space-y-1.5">
                            <label htmlFor="stock_quantity" className="block text-xs font-semibold uppercase tracking-wider text-[#5B5550]">
                                Quantité en stock
                            </label>
                            <input
                                type="number"
                                id="stock_quantity"
                                name="stock_quantity"
                                min={0}
                                required
                                defaultValue={product?.stock_quantity ?? 20}
                                className="w-full px-4 py-2.5 bg-white border border-[#E8E1D5] rounded-xl text-sm font-bold text-[#221E1B] focus:outline-none focus:ring-2 focus:ring-[#4A5D28]/20 focus:border-[#4A5D28] transition-all"
                            />
                        </div>

                        <div className="space-y-1.5">
                            <label htmlFor="min_stock_alert" className="block text-xs font-semibold uppercase tracking-wider text-[#5B5550]">
                                Seuil d&apos;alerte
                            </label>
                            <input
                                type="number"
                                id="min_stock_alert"
                                name="min_stock_alert"
                                min={0}
                                required
                                defaultValue={product?.min_stock_alert ?? 5}
                                className="w-full px-4 py-2.5 bg-white border border-[#E8E1D5] rounded-xl text-sm text-[#221E1B] focus:outline-none focus:ring-2 focus:ring-[#4A5D28]/20 focus:border-[#4A5D28] transition-all"
                            />
                        </div>

                        <div className="space-y-1.5">
                            <label htmlFor="stock_unit" className="block text-xs font-semibold uppercase tracking-wider text-[#5B5550]">
                                Unité
                            </label>
                            <input
                                type="text"
                                id="stock_unit"
                                name="stock_unit"
                                maxLength={30}
                                required
                                placeholder="bocal, pot, pièce..."
                                defaultValue={product?.stock_unit || 'bocal'}
                                className="w-full px-4 py-2.5 bg-white border border-[#E8E1D5] rounded-xl text-sm text-[#221E1B] placeholder:text-[#A89E96] focus:outline-none focus:ring-2 focus:ring-[#4A5D28]/20 focus:border-[#4A5D28] transition-all"
                            />
                        </div>
                    </div>
                ) : (
                    <>
                        <input type="hidden" name="stock_quantity" value={product?.stock_quantity ?? 0} />
                        <input type="hidden" name="min_stock_alert" value={product?.min_stock_alert ?? 5} />
                        <input type="hidden" name="stock_unit" value={product?.stock_unit || 'bocal'} />
                        <p className="text-xs text-[#6F665E] bg-[#FAF7F2] px-3.5 py-2.5 rounded-xl border border-[#E8E1D5]">
                            Le stock de cet article ne sera pas limité à la commande (disponibilité illimitée tant que l&apos;article est actif).
                        </p>
                    </>
                )}
            </div>

            {/* Photo */}
            <div className="bg-white border border-[#E8E1D5] p-6 sm:p-8 rounded-2xl shadow-xs space-y-4">
                <div className="flex items-center gap-2 text-[#4A5D28] font-semibold text-sm">
                    <ImageIcon className="w-4 h-4" />
                    <span>Photo de présentation</span>
                </div>
                <div className="space-y-1.5">
                    <label htmlFor="image_url" className="block text-xs font-semibold uppercase tracking-wider text-[#5B5550]">
                        URL de l&apos;image
                    </label>
                    <input
                        type="url"
                        id="image_url"
                        name="image_url"
                        placeholder="https://images.unsplash.com/photo-..."
                        defaultValue={product?.image_url || ''}
                        onChange={(e) => setImageUrl(e.target.value)}
                        className="w-full px-4 py-2.5 bg-white border border-[#E8E1D5] rounded-xl text-sm text-[#221E1B] placeholder:text-[#A89E96] focus:outline-none focus:ring-2 focus:ring-[#4A5D28]/20 focus:border-[#4A5D28] transition-all"
                    />
                    <p className="text-xs text-[#857B74]">Collez le lien direct vers une photo de qualité.</p>
                </div>

                {imageUrl && (
                    <div className="relative w-full h-52 bg-[#FAF7F2] rounded-xl overflow-hidden border border-[#E8E1D5]">
                        <Image
                            src={imageUrl}
                            alt="Aperçu"
                            fill
                            className="object-cover"
                            onError={() => setImageUrl('')}
                        />
                    </div>
                )}
            </div>

            <div className="flex items-center gap-4 pt-2">
                <Link
                    href="/admin/products"
                    className="inline-flex items-center px-4 py-2.5 text-sm font-semibold text-[#5B5550] bg-white border border-[#E8E1D5] rounded-xl hover:bg-[#FAF7F2] hover:text-[#221E1B] transition-colors"
                >
                    <ArrowLeft className="w-4 h-4 mr-2" />
                    Annuler
                </Link>
                <button
                    type="submit"
                    disabled={loading}
                    className="inline-flex items-center justify-center px-6 py-2.5 text-sm font-bold text-white bg-[#4A5D28] hover:bg-[#3E4F21] rounded-xl shadow-xs disabled:opacity-50 transition-all cursor-pointer"
                >
                    {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                    {product ? 'Enregistrer les modifications' : "Créer l'article"}
                </button>
            </div>
        </form>
    );
}
