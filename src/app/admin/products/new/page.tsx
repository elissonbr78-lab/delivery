import { redirect } from 'next/navigation';
import { getCurrentAdminSession } from '@/app/admin/auth';
import { ProductForm } from '@/components/admin/product-form';
import { getCategories } from '@/app/admin/actions';

export const dynamic = 'force-dynamic';

export default async function NewProductPage() {
    const session = await getCurrentAdminSession();
    if (!session) {
        redirect('/login');
    }
    if (session.role !== 'admin' && session.role !== 'manager') {
        redirect('/admin');
    }

    const categories = await getCategories();
    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-3xl font-extrabold text-white tracking-tight">Nouveau Plat ou Grillade</h1>
                <p className="text-[#6F665E] text-sm mt-1">Ajoutez un nouvel article à la carte de Saveur Légère Genève</p>
            </div>

            <ProductForm categories={categories} />
        </div>
    );
}
