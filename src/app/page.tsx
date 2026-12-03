import { db } from '@/lib/db';
import { Header } from '@/components/delivery/header';
import FilterableMenu from '@/components/delivery/filterable-menu';
import Image from 'next/image';
import { DEFAULT_ORGANIZATION_ID } from '@/services/stock-service';

export const dynamic = 'force-dynamic';

async function getData() {
  const orgId = DEFAULT_ORGANIZATION_ID;

  const productsResult = await db.query(
    `
    SELECT id, name, description, price, category, image_url,
           track_stock, stock_quantity, min_stock_alert, stock_unit
    FROM products
    WHERE organization_id = $1 AND active = true
    ORDER BY category, name
    `,
    [orgId]
  );

  const categoriesResult = await db.query(
    `
    SELECT c.* FROM categories c
    WHERE c.organization_id = $1
    AND EXISTS (
      SELECT 1 FROM products p
      WHERE p.category = c.id AND p.active = true AND p.organization_id = $1
    )
    ORDER BY c.created_at ASC
    `,
    [orgId]
  );

  const settingsResult = await db.query(
    `
    SELECT whatsapp, display_name FROM organizations WHERE id = $1
    `,
    [orgId]
  );

  return {
    products: productsResult.rows.map((row) => ({
      ...row,
      price: Number(row.price),
      track_stock: Boolean(row.track_stock),
      stock_quantity: Number(row.stock_quantity ?? 0),
      min_stock_alert: Number(row.min_stock_alert ?? 5),
      stock_unit: row.stock_unit || 'bocal',
    })),
    categories: categoriesResult.rows,
    settings: settingsResult.rows[0],
  };
}

export default async function Home() {
  const { products, categories } = await getData();

  return (
    <main className="min-h-screen bg-[#FAF7F2] font-sans text-[#221E1B] selection:bg-[#4A5D28]/20">
      <Header />

      <div className="container mx-auto max-w-4xl pt-8 pb-16 px-4">
        {/* Hero Section com Logo e Identidade Saveur Légère */}
        <div className="relative mb-10 text-center rounded-3xl p-8 sm:p-10 bg-white border border-[#E8E1D5] shadow-sm overflow-hidden">
          {/* Suave glow artesanal em tom oliva / sálvia */}
          <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-96 h-48 bg-[#4A5D28]/5 rounded-full blur-3xl pointer-events-none" />

          {/* Logo Central */}
          <div className="relative mx-auto w-52 h-44 sm:w-64 sm:h-52 mb-3">
            <Image
              src="/logo.png"
              alt="Saveur Légère - Conserves Maison Genève"
              fill
              className="object-contain"
              priority
            />
          </div>

          <div className="inline-flex items-center gap-2 px-3.5 py-1 mb-3 text-xs font-semibold tracking-widest text-[#4A5D28] uppercase bg-[#4A5D28]/10 border border-[#4A5D28]/20 rounded-full">
            <span className="w-1.5 h-1.5 rounded-full bg-[#4A5D28] animate-pulse" />
            Genève • Conserves Maison
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight text-[#221E1B] sm:text-4xl md:text-5xl mt-2 font-serif">
            Saveur Légère &amp; <br className="hidden sm:inline" />
            <span className="text-[#4A5D28]">
              Conserves Maison
            </span>
          </h1>

          <p className="mt-3 text-sm sm:text-base text-[#5B5550] max-w-xl mx-auto leading-relaxed">
            Conserves artisanales, légumes marinés et recettes authentiques préparées avec passion à Genève. Commandez directement en ligne en francs suisses (CHF).
          </p>
        </div>

        {/* Client Component for filtering logic */}
        <FilterableMenu products={products} categories={categories} />
      </div>
    </main>
  );
}
