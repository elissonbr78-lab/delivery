'use client';

import { deleteProduct } from '@/app/admin/actions';
import { Trash2, Loader2 } from 'lucide-react';
import { useState } from 'react';

export function DeleteProductButton({ id, name }: { id: string, name: string }) {
    const [loading, setLoading] = useState(false);

    const handleDelete = async () => {
        if (confirm(`Êtes-vous sûr de vouloir supprimer l'article "${name}" ?`)) {
            setLoading(true);
            try {
                await deleteProduct(id);
            } catch (error) {
                console.error(error);
                alert("Erreur lors de la suppression de l'article");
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
            title="Supprimer l'article"
        >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
        </button>
    );
}
