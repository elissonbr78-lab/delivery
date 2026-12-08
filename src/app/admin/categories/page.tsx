import { redirect } from 'next/navigation';
import { getCategories } from '@/app/admin/actions';
import { getCurrentAdminSession } from '@/app/admin/auth';
import { CategoryForm } from '@/components/admin/category-form';
import { DeleteCategoryButton } from '@/components/admin/delete-category-button';

export const dynamic = 'force-dynamic';

export default async function CategoriesPage() {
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
                <h1 className="text-3xl font-extrabold text-[#221E1B] tracking-tight font-serif">Catégories du Menu</h1>
                <p className="text-[#6F665E] text-sm mt-1">Organisez les rubriques de la carte de Saveur Légère Genève</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Formulaire */}
                <div>
                    <CategoryForm />
                </div>

                {/* Liste */}
                <div className="lg:col-span-2">
                    <div className="bg-white border border-[#E8E1D5] rounded-2xl shadow-xs overflow-hidden">
                        <table className="w-full text-sm text-left">
                            <thead className="bg-[#FAF7F2] text-[#6F665E] font-semibold border-b border-[#E8E1D5] text-xs uppercase tracking-wider">
                                <tr>
                                    <th className="px-6 py-3.5">Nom de la catégorie</th>
                                    <th className="px-6 py-3.5">Identifiant Icône</th>
                                    <th className="px-6 py-3.5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#E8E1D5]/60 text-[#221E1B]">
                                {categories.length === 0 ? (
                                    <tr>
                                        <td colSpan={3} className="px-6 py-12 text-center text-[#857B74]">
                                            Aucune catégorie enregistrée.
                                        </td>
                                    </tr>
                                ) : (
                                    categories.map((cat: any) => (
                                        <tr key={cat.id} className="hover:bg-[#FAF7F2]/60 transition-colors">
                                            <td className="px-6 py-4 font-semibold text-[#221E1B]">
                                                {cat.name}
                                            </td>
                                            <td className="px-6 py-4 text-[#4A5D28] font-mono text-xs">
                                                {cat.icon}
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <DeleteCategoryButton id={cat.id} name={cat.name} />
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    );
}
