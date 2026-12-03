import ProductForm from '@/components/products/product-form';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';

export default function NewProductPage() {
    return (
        <div className="p-8 max-w-3xl mx-auto">
            <div className="mb-6">
                <Link
                    href="/products"
                    className="text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-300 flex items-center gap-1 mb-2 text-sm transition-colors"
                >
                    <ArrowLeft size={16} />
                    Voltar para lista
                </Link>
                <h1 className="text-2xl font-bold tracking-tight">Novo Produto</h1>
            </div>
            <ProductForm />
        </div>
    );
}
