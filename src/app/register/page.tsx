import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export default function RegisterPage() {
    return (
        <div className="min-h-screen flex items-center justify-center bg-zinc-50 p-4">
            <div className="bg-white p-8 rounded-2xl shadow-sm text-center max-w-sm w-full space-y-4">
                <h1 className="text-2xl font-bold text-zinc-900">Inscription</h1>
                <p className="text-zinc-500">Fonctionnalité d'inscription client en construction.</p>
                <Link href="/" className="inline-flex items-center text-orange-700 font-medium hover:underline">
                    <ArrowLeft className="w-4 h-4 mr-2" />
                    Retour au menu
                </Link>
            </div>
        </div>
    );
}
