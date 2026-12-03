'use client';

import { loginAdmin } from '@/app/admin/auth';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Mail, Lock, Eye, EyeOff, ArrowLeft } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';

export default function LoginPage() {
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [showPassword, setShowPassword] = useState(false);

    const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setLoading(true);
        setError('');

        try {
            const formData = new FormData(event.currentTarget);
            const result = await loginAdmin(formData);

            if (result?.success) {
                // Força o redirecionamento e atualização do roteador do Next.js
                window.location.href = '/admin';
                return;
            }

            if (result?.error) {
                setError(result.error);
                setLoading(false);
            }
        } catch (err: any) {
            console.error('Erreur login:', err);
            setError('Une erreur est survenue lors de la connexion.');
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-[#FAF7F2] px-4 py-12 selection:bg-[#4A5D28]/30">
            <div className="w-full max-w-md bg-white rounded-3xl shadow-xl border border-[#E8E1D5] p-8 space-y-6 relative overflow-hidden">
                {/* Glow suave */}
                <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-72 h-36 bg-[#4A5D28]/5 rounded-full blur-3xl pointer-events-none" />

                {/* Logo et Titre */}
                <div className="text-center space-y-3 relative">
                    <div className="relative mx-auto w-48 h-32 mb-1">
                        <Image
                            src="/logo.png"
                            alt="Saveur Légère Genève"
                            fill
                            className="object-contain"
                            priority
                        />
                    </div>
                    <span className="inline-block px-3 py-1 text-xs font-semibold tracking-wider text-[#4A5D28] uppercase bg-[#4A5D28]/10 border border-[#4A5D28]/20 rounded-full">
                        Panneau d'administration
                    </span>
                    <h1 className="text-2xl font-extrabold text-[#221E1B] tracking-tight font-serif">
                        Espace Gestionnaire
                    </h1>
                    <p className="text-[#6F665E] text-xs sm:text-sm">
                        Connectez-vous pour gérer les conserves, les prix en CHF et les commandes.
                    </p>
                </div>

                {/* Formulaire */}
                <form onSubmit={handleSubmit} className="space-y-4 relative">
                    {/* Email */}
                    <div className="space-y-1.5">
                        <label htmlFor="email" className="block text-xs font-semibold uppercase tracking-wider text-[#5B5550]">
                            Adresse e-mail
                        </label>
                        <div className="relative">
                            <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#857B74]" />
                            <input
                                type="text"
                                id="email"
                                name="email"
                                required
                                autoFocus
                                defaultValue="admin@faitmain.com"
                                className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#FAF7F2] border border-[#E8E1D5] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4A5D28]/30 focus:border-[#4A5D28] transition-all text-[#221E1B] placeholder:text-[#A89E96]"
                                placeholder="admin@faitmain.com"
                            />
                        </div>
                    </div>

                    {/* Mot de passe */}
                    <div className="space-y-1.5">
                        <label htmlFor="password" className="block text-xs font-semibold uppercase tracking-wider text-[#5B5550]">
                            Mot de passe
                        </label>
                        <div className="relative">
                            <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#857B74]" />
                            <input
                                type={showPassword ? 'text' : 'password'}
                                id="password"
                                name="password"
                                required
                                defaultValue="admin123"
                                className="w-full pl-10 pr-10 py-2.5 text-sm bg-[#FAF7F2] border border-[#E8E1D5] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4A5D28]/30 focus:border-[#4A5D28] transition-all text-[#221E1B] placeholder:text-[#A89E96]"
                                placeholder="••••••••"
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#857B74] hover:text-[#221E1B] focus:outline-none cursor-pointer"
                                tabIndex={-1}
                            >
                                {showPassword ? (
                                    <EyeOff className="w-4 h-4" />
                                ) : (
                                    <Eye className="w-4 h-4" />
                                )}
                            </button>
                        </div>
                    </div>

                    {/* Message d'erreur */}
                    {error && (
                        <div className="p-3 bg-red-50 border border-red-200 text-red-600 text-xs sm:text-sm rounded-xl">
                            {error}
                        </div>
                    )}

                    {/* Bouton de connexion */}
                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full py-3 bg-[#4A5D28] hover:bg-[#3E4F21] text-white font-bold rounded-xl shadow-md shadow-[#4A5D28]/20 transition-all transform active:scale-[0.98] flex items-center justify-center disabled:opacity-70 cursor-pointer text-sm"
                    >
                        {loading ? (
                            <>
                                <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                                Connexion en cours...
                            </>
                        ) : (
                            'Se connecter au Dashboard'
                        )}
                    </button>
                </form>

                {/* Identifiants de test */}
                <div className="p-3.5 bg-[#FAF7F2] border border-[#E8E1D5] rounded-2xl text-xs text-[#6F665E] space-y-1">
                    <p className="font-semibold text-[#4A5D28] flex items-center gap-1.5">
                        <span>🔑</span> Identifiants de connexion :
                    </p>
                    <p className="text-[#6F665E]">
                        E-mail : <strong className="text-[#221E1B] font-mono">admin@faitmain.com</strong>
                    </p>
                    <p className="text-[#6F665E]">
                        Mot de passe : <strong className="text-[#221E1B] font-mono">admin123</strong>
                    </p>
                </div>

                {/* Lien Retour */}
                <div className="text-center pt-1">
                    <Link
                        href="/"
                        className="inline-flex items-center text-xs sm:text-sm font-medium text-[#6F665E] hover:text-[#4A5D28] transition-colors"
                    >
                        <ArrowLeft className="w-4 h-4 mr-2" />
                        Retour à la boutique
                    </Link>
                </div>
            </div>
        </div>
    );
}
