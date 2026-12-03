'use client';

import { deleteCategory } from '@/app/admin/actions';
import { Trash2, Loader2 } from 'lucide-react';
import { useState } from 'react';

export function DeleteCategoryButton({ id, name }: { id: string, name: string }) {
    const [loading, setLoading] = useState(false);

    const handleDelete = async () => {
        if (confirm(`Êtes-vous sûr de vouloir supprimer la catégorie "${name}" ?`)) {
            setLoading(true);
            try {
                await deleteCategory(id);
            } catch (error) {
                console.error(error);
                alert('Attention : Cette catégorie contient encore des articles. Veuillez les déplacer ou les supprimer au préalable.');
            } finally {
                setLoading(false);
            }
        }
    };

    return (
        <button
            onClick={handleDelete}
            disabled={loading}
            className="p-2 text-zinc-400 hover:text-red-400 hover:bg-red-950/40 rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
            title="Supprimer la catégorie"
        >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
        </button>
    );
}
