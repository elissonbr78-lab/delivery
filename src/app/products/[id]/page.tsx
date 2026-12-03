import ProductForm from '@/components/products/product-form';
import { productService } from '@/services/product-service';
import { MOCK_ORG_ID } from '@/constants';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';

interface EditProductPageProps {
    params: Promise<{ id: string }>;
}

export default async function EditProductPage({ params }: EditProductPageProps) {
    const { id } = await params;
    const product = await productService.getProductById(id, MOCK_ORG_ID);

    if (!product) {
        notFound();
    }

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
                <h1 className="text-2xl font-bold tracking-tight">Editar Produto</h1>
            </div>
            <ProductForm initialData={product} />
        </div>
    );
}
