'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { XCircle, Loader2 } from 'lucide-react';
import { cancelOrder } from '@/app/admin/actions';

interface CancelOrderButtonProps {
    orderId: string;
    compact?: boolean;
    onCancelled?: () => void;
}

export function CancelOrderButton({ orderId, compact = false, onCancelled }: CancelOrderButtonProps) {
    const router = useRouter();
    const [loading, setLoading] = useState(false);

    const handleCancel = async () => {
        const confirmed = window.confirm(
            `Confirmer l'annulation de la commande #${orderId.slice(0, 8)} ?\nLe stock déduit sera automatiquement restitué.`
        );
        if (!confirmed) return;

        setLoading(true);
        try {
            const res = await cancelOrder(orderId, 'Annulation depuis le panneau admin');
            if (!res.success) {
                alert(res.error || "Impossible d'annuler la commande.");
                return;
            }
            if (onCancelled) {
                onCancelled();
            } else {
                router.refresh();
            }
        } catch (err) {
            console.error(err);
            alert("Erreur lors de l'annulation de la commande.");
        } finally {
            setLoading(false);
        }
    };

    if (compact) {
        return (
            <button
                type="button"
                disabled={loading}
                onClick={handleCancel}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 disabled:opacity-50 transition-colors cursor-pointer"
                title="Annuler et restituer le stock"
            >
                {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <XCircle className="w-3.5 h-3.5" />}
                <span>Annuler</span>
            </button>
        );
    }

    return (
        <button
            type="button"
            disabled={loading}
            onClick={handleCancel}
            className="w-full py-2 px-3 rounded-xl text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 flex items-center justify-center gap-1.5 disabled:opacity-50 transition-colors cursor-pointer"
        >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <XCircle className="w-3.5 h-3.5" />}
            <span>Annuler &amp; restituer le stock</span>
        </button>
    );
}

