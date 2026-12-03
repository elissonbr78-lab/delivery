'use client';

import { createCategory } from '@/app/admin/actions';
import { useState } from 'react';
import { Loader2, Sparkles, Utensils, Beer, IceCream, Coffee, Apple, Star } from 'lucide-react';

const ICONS = [
    { value: 'Sparkles', label: 'Conserves & Délices', icon: Sparkles },
    { value: 'Apple', label: 'Légumes & Condiments', icon: Apple },
    { value: 'Utensils', label: 'Bocaux & Recettes Maison', icon: Utensils },
    { value: 'Star', label: 'Sélection du Chef', icon: Star },
    { value: 'Coffee', label: 'Cafés & Infusions', icon: Coffee },
    { value: 'Beer', label: 'Boissons & Jus', icon: Beer },
    { value: 'IceCream', label: 'Douceurs & Desserts', icon: IceCream },
];

export function CategoryForm() {
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setLoading(true);
        const formData = new FormData(event.currentTarget);

        try {
            await createCategory(formData);
            (event.target as HTMLFormElement).reset();
        } catch (error) {
            console.error(error);
            alert('Erreur lors de la création de la catégorie');
        } finally {
            setLoading(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-4 bg-white border border-[#E8E1D5] p-6 rounded-2xl shadow-xs text-[#221E1B]">
            <h3 className="font-bold text-[#221E1B] text-base font-serif">Nouvelle Catégorie</h3>
            <div className="space-y-3">
                <div className="space-y-1.5">
                    <label htmlFor="name" className="block text-xs font-semibold uppercase tracking-wider text-[#5B5550]">
                        Nom de la Catégorie
                    </label>
                    <input
                        type="text"
                        name="name"
                        id="name"
                        required
                        placeholder="Ex: Légumes Marinés"
                        className="w-full px-4 py-2.5 bg-white border border-[#E8E1D5] rounded-xl text-sm text-[#221E1B] placeholder:text-[#A89E96] focus:outline-none focus:ring-2 focus:ring-[#4A5D28]/20 focus:border-[#4A5D28] transition-all"
                    />
                </div>
                <div className="space-y-1.5">
                    <label htmlFor="icon" className="block text-xs font-semibold uppercase tracking-wider text-[#5B5550]">
                        Icône
                    </label>
                    <select
                        name="icon"
                        id="icon"
                        required
                        className="w-full px-4 py-2.5 bg-white border border-[#E8E1D5] rounded-xl text-sm text-[#221E1B] focus:outline-none focus:ring-2 focus:ring-[#4A5D28]/20 focus:border-[#4A5D28] transition-all"
                    >
                        {ICONS.map((item) => (
                            <option key={item.value} value={item.value} className="bg-white text-[#221E1B]">
                                {item.label}
                            </option>
                        ))}
                    </select>
                </div>
            </div>
            <button
                type="submit"
                disabled={loading}
                className="w-full mt-2 flex items-center justify-center px-4 py-2.5 text-sm font-bold text-white bg-[#4A5D28] hover:bg-[#3E4F21] rounded-xl shadow-xs disabled:opacity-50 transition-all cursor-pointer"
            >
                {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : 'Ajouter la Catégorie'}
            </button>
        </form>
    );
}
