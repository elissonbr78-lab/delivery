import Link from 'next/link';
import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { Plus, Pencil, Search, Package } from 'lucide-react';
import Image from 'next/image';
import { DeleteProductButton } from '@/components/admin/delete-product-button';
import { getCurrentAdminSession } from '@/app/admin/auth';
import { formatCurrency } from '@/lib/whatsapp';
import { formatStockBadgeText, getStockStatus } from '@/lib/stock';

export const dynamic = 'force-dynamic';

async function getProducts(organizationId: string) {
    const result = await db.query(
        `
        SELECT * FROM products
        WHERE organization_id = $1
        ORDER BY active DESC, category ASC, name ASC
        `,
        [organizationId]
    );
    return result.rows;
}

export default async function ProductsPage() {
    const session = await getCurrentAdminSession();
    if (!session) {
        redirect('/login');
    }
    if (session.role !== 'admin' && session.role !== 'manager') {
        redirect('/admin');
    }

    const products = await getProducts(session.organizationId);

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-extrabold text-[#221E1B] tracking-tight font-serif">Conserves & Produits</h1>
                    <p className="text-[#6F665E] text-sm mt-1">Gérez le catalogue, les stocks et les tarifs en francs suisses (CHF) de Saveur Légère Genève</p>
                </div>
                <div className="flex items-center gap-2.5 flex-wrap">
                    <Link
                        href="/admin/stock"
                        className="inline-flex items-center gap-2 bg-white hover:bg-[#FAF7F2] text-[#4A5D28] font-bold px-4 py-2.5 rounded-xl border border-[#4A5D28]/30 shadow-xs transition-all cursor-pointer text-sm"
                    >
                        <Package className="w-4 h-4" />
                        Gérer les Stocks
                    </Link>
                    <Link
                        href="/admin/products/new"
                        className="inline-flex items-center gap-2 bg-[#4A5D28] hover:bg-[#3E4F21] text-white font-bold px-4 py-2.5 rounded-xl shadow-xs transition-all cursor-pointer text-sm"
                    >
                        <Plus className="w-4 h-4" />
                        Nouveau Produit / Conserve
                    </Link>
                </div>
            </div>

            <div className="bg-white border border-[#E8E1D5] rounded-2xl shadow-xs overflow-hidden">
                {/* Recherche */}
                <div className="p-4 border-b border-[#E8E1D5] bg-[#FAF7F2]">
                    <div className="relative max-w-md">
                        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#857B74]" />
                        <input
                            type="text"
                            placeholder="Rechercher une conserve ou un produit..."
                            className="w-full pl-10 pr-4 py-2 text-sm bg-white border border-[#E8E1D5] rounded-xl text-[#221E1B] placeholder:text-[#A89E96] focus:outline-none focus:ring-2 focus:ring-[#4A5D28]/20 focus:border-[#4A5D28] transition-all"
                        />
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                        <thead className="bg-[#FAF7F2] text-[#6F665E] font-semibold border-b border-[#E8E1D5] text-xs uppercase tracking-wider">
                            <tr>
                                <th className="px-6 py-3.5 w-20">Photo</th>
                                <th className="px-6 py-3.5">Nom / Description</th>
                                <th className="px-6 py-3.5">Catégorie</th>
                                <th className="px-6 py-3.5">Prix (CHF)</th>
                                <th className="px-6 py-3.5 text-center">Stock</th>
                                <th className="px-6 py-3.5 text-center">Statut</th>
                                <th className="px-6 py-3.5 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E8E1D5]/60 text-[#221E1B]">
                            {products.length === 0 ? (
                                <tr>
                                    <td colSpan={7} className="px-6 py-12 text-center text-[#857B74]">
                                        Aucun article enregistré pour le moment.
                                    </td>
                                </tr>
                            ) : (
                                products.map((product) => {
                                    const stockStatus = getStockStatus({
                                        track_stock: Boolean(product.track_stock),
                                        stock_quantity: Number(product.stock_quantity ?? 0),
                                        min_stock_alert: Number(product.min_stock_alert ?? 5),
                                    });

                                    return (
                                        <tr key={product.id} className="hover:bg-[#FAF7F2]/60 transition-colors">
                                            <td className="px-6 py-4">
                                                <div className="relative w-12 h-12 rounded-xl overflow-hidden bg-[#FAF7F2] border border-[#E8E1D5]">
                                                    {product.image_url ? (
                                                        <Image
                                                            src={product.image_url}
                                                            alt={product.name}
                                                            fill
                                                            className="object-cover"
                                                        />
                                                    ) : (
                                                        <div className="w-full h-full flex items-center justify-center text-[#857B74] text-[10px]">
                                                            Sans photo
                                                        </div>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 font-semibold text-[#221E1B]">
                                                {product.name}
                                                <div className="text-xs text-[#6F665E] font-normal line-clamp-1 mt-0.5">
                                                    {product.description}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 text-[#5B5550]">
                                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#EFE7DA] text-[#4A5D28] border border-[#E0D5C3]">
                                                    {product.category}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 font-extrabold text-[#4A5D28]">
                                                {formatCurrency(Number(product.price))}
                                            </td>
                                            <td className="px-6 py-4 text-center">
                                                {stockStatus === 'unlimited' ? (
                                                    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-[#EFE7DA] text-[#5B5550] border border-[#D8CEC0]">
                                                        Illimité
                                                    </span>
                                                ) : stockStatus === 'out_of_stock' ? (
                                                    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-red-50 text-red-700 border border-red-200">
                                                        Rupture (0)
                                                    </span>
                                                ) : stockStatus === 'low_stock' ? (
                                                    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-300">
                                                        {formatStockBadgeText(
                                                            Number(product.stock_quantity),
                                                            product.stock_unit || 'bocal'
                                                        )}
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                        {formatStockBadgeText(
                                                            Number(product.stock_quantity),
                                                            product.stock_unit || 'bocal'
                                                        )}
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-6 py-4 text-center">
                                                {product.active ? (
                                                    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                        Disponible
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-red-50 text-red-600 border border-red-200">
                                                        Indisponible
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <div className="flex items-center justify-end gap-2">
                                                    <Link
                                                        href={`/admin/products/${product.id}`}
                                                        className="p-2 text-[#6F665E] hover:text-[#4A5D28] hover:bg-[#FAF7F2] rounded-lg transition-colors cursor-pointer"
                                                        title="Modifier le produit"
                                                    >
                                                        <Pencil className="w-4 h-4" />
                                                    </Link>
                                                    <DeleteProductButton id={product.id} name={product.name} />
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
        </div>
    );
}
