import { db } from '@/lib/db';
import { ProductForm } from '@/components/admin/product-form';
import { notFound } from 'next/navigation';
import { getCategories } from '@/app/admin/actions';

interface EditProductPageProps {
    params: Promise<{
        id: string;
    }>;
}

async function getProduct(id: string) {
    const result = await db.query(
        'SELECT * FROM products WHERE id = $1 AND organization_id = $2',
        [id, '00000000-0000-0000-0000-000000000000']
    );
    return result.rows[0];
}

export default async function EditProductPage({ params }: EditProductPageProps) {
    const { id } = await params;
    const [product, categories] = await Promise.all([
        getProduct(id),
        getCategories()
    ]);

    if (!product) {
        notFound();
    }

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-3xl font-extrabold text-[#221E1B] tracking-tight font-serif">Modifier la Conserve ou le Produit</h1>
                <p className="text-[#6F665E] text-sm mt-1">Mettez à jour les tarifs en CHF, le stock, les ingrédients et la disponibilité</p>
            </div>

            <ProductForm product={product} categories={categories} />
        </div>
    );
}
