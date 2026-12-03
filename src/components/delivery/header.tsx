'use client';

import Link from 'next/link';
import Image from 'next/image';
import { ShoppingBag, ShieldCheck } from 'lucide-react';
import { useCartStore } from '@/lib/store';

export function Header() {
    const items = useCartStore((state) => state.items);
    const toggleCart = useCartStore((state) => state.toggleCart);

    const itemCount = items.reduce((acc, item) => acc + item.quantity, 0);

    return (
        <header className="sticky top-0 z-50 w-full border-b border-[#E8E1D5] bg-[#FAF7F2]/90 backdrop-blur-md">
            <div className="container flex h-16 sm:h-20 items-center justify-between px-3 sm:px-6 mx-auto">
                <Link href="/" className="flex items-center gap-3 group">
                    <div className="relative h-12 w-32 sm:h-14 sm:w-36 overflow-hidden rounded-xl flex items-center justify-center bg-white/70 p-1 border border-[#E8E1D5] shadow-xs">
                        <Image
                            src="/logo.png"
                            alt="Saveur Légère - Conserves Maison"
                            fill
                            className="object-contain p-0.5"
                            priority
                        />
                    </div>
                </Link>

                <div className="flex items-center gap-2 sm:gap-4">
                    <Link 
                        href="/login" 
                        className="flex items-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-full text-xs sm:text-sm font-semibold text-[#4A5D28] hover:text-[#3E4F21] bg-white border border-[#E8E1D5] hover:border-[#4A5D28]/40 transition-all cursor-pointer shadow-xs active:scale-95"
                        title="Espace Administration"
                    >
                        <ShieldCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#4A5D28] flex-shrink-0" />
                        <span className="hidden sm:inline">Espace </span>Admin
                    </Link>

                    <button
                        onClick={toggleCart}
                        aria-label="Voir le panier"
                        className="relative flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white border border-[#E8E1D5] hover:border-[#4A5D28]/50 hover:bg-[#FAF7F2] transition-all text-[#4A5D28] cursor-pointer shadow-xs active:scale-95"
                    >
                        <ShoppingBag className="w-4 h-4 sm:w-5 sm:h-5" />
                        {itemCount > 0 && (
                            <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#4A5D28] text-[10px] font-bold text-white border-2 border-white shadow-md">
                                {itemCount}
                            </span>
                        )}
                    </button>
                </div>
            </div>
        </header>
    );
}
