'use client';

import { Utensils, Pizza, Beer, IceCream, Star, Coffee, Apple, Flame, Sparkles } from 'lucide-react';
import { Category } from '@/types';

const ICON_MAP: Record<string, any> = {
    'Utensils': Utensils,
    'Pizza': Pizza,
    'Beer': Beer,
    'IceCream': IceCream,
    'Coffee': Coffee,
    'Apple': Apple,
    'Star': Star,
    'Flame': Flame,
    'Sparkles': Sparkles,
};

function cn(...inputs: (string | undefined | null | false)[]) {
    return inputs.filter(Boolean).join(' ');
}

interface CategoryGridProps {
    selectedCategory: string;
    onSelectCategory: (category: string) => void;
    categories: Category[];
}

export function CategoryGrid({ selectedCategory, onSelectCategory, categories }: CategoryGridProps) {
    // Option "Tous" en français
    const allCategories = [{ id: 'all', name: 'Tous', icon: 'Sparkles' }, ...categories];

    return (
        <div className="w-full overflow-x-auto pb-4 pt-2 no-scrollbar">
            <div className="flex gap-3 px-4 min-w-max mx-auto md:justify-center">
                {allCategories.map((cat) => {
                    const Icon = ICON_MAP[cat.icon] || Star;
                    const isSelected = selectedCategory === cat.id;

                    return (
                        <button
                            key={cat.id}
                            onClick={() => onSelectCategory(cat.id)}
                            className={cn(
                                "flex flex-col items-center justify-center gap-2 min-w-[5.2rem] p-3 rounded-2xl transition-all duration-300 cursor-pointer",
                                isSelected
                                    ? "bg-[#4A5D28] text-white font-bold shadow-md shadow-[#4A5D28]/20 scale-105 border border-[#3E4F21]"
                                    : "bg-white text-[#5B5550] hover:text-[#221E1B] hover:bg-[#F3EDE2] border border-[#E8E1D5]"
                            )}
                        >
                            <div className={cn(
                                "p-2 rounded-xl transition-colors",
                                isSelected ? "bg-white/20 text-white" : "bg-[#F3EDE2] text-[#4A5D28]"
                            )}>
                                <Icon size={20} />
                            </div>
                            <span className="text-xs font-medium tracking-wide">{cat.name}</span>
                        </button>
                    );
                })}
            </div>
        </div>
    );
}
