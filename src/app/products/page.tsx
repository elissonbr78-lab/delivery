import Link from 'next/link';
import { productService } from '@/services/product-service';
import { MOCK_ORG_ID } from '@/constants';
import { Plus } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function ProductsPage() {
    const products = await productService.getProducts(MOCK_ORG_ID);

    return (
        <div className="p-8 max-w-7xl mx-auto">
            <div className="flex justify-between items-center mb-8">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">Produtos</h1>
                    <p className="text-muted-foreground mt-2">
                        Gerencie o catálogo de produtos/serviços da sua organização.
                    </p>
                </div>
                <Link
                    href="/products/new"
                    className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-md flex items-center gap-2 transition-colors"
                >
                    <Plus size={20} />
                    Novo Produto
                </Link>
            </div>

            <div className="border rounded-lg shadow-sm overflow-hidden bg-white dark:bg-zinc-900">
                <table className="w-full text-sm text-left">
                    <thead className="bg-zinc-50 dark:bg-zinc-800 border-b">
                        <tr>
                            <th className="px-6 py-4 font-medium text-zinc-900 dark:text-zinc-100">Nome</th>
                            <th className="px-6 py-4 font-medium text-zinc-900 dark:text-zinc-100">Preço</th>
                            <th className="px-6 py-4 font-medium text-zinc-900 dark:text-zinc-100">SKU</th>
                            <th className="px-6 py-4 font-medium text-zinc-900 dark:text-zinc-100">Status</th>
                            <th className="px-6 py-4 font-medium text-right text-zinc-900 dark:text-zinc-100">Ações</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y">
                        {products.map((product) => (
                            <tr key={product.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors">
                                <td className="px-6 py-4 font-medium">{product.name}</td>
                                <td className="px-6 py-4">
                                    {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(product.price))}
                                </td>
                                <td className="px-6 py-4 text-zinc-500">{product.sku || '-'}</td>
                                <td className="px-6 py-4">
                                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${product.active
                                            ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                                            : 'bg-zinc-100 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-400'
                                        }`}>
                                        {product.active ? 'Ativo' : 'Inativo'}
                                    </span>
                                </td>
                                <td className="px-6 py-4 text-right">
                                    <Link
                                        href={`/products/${product.id}`}
                                        className="text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300 font-medium"
                                    >
                                        Editar
                                    </Link>
                                </td>
                            </tr>
                        ))}
                        {products.length === 0 && (
                            <tr>
                                <td colSpan={5} className="px-6 py-12 text-center text-zinc-500">
                                    Nenhum produto encontrado. Clique em "Novo Produto" para começar.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
