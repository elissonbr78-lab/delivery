import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { CartDrawer } from "@/components/delivery/cart-drawer";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Saveur Légère - Conserves Maison Genève",
  description: "Conserves artisanales et produits gourmands faits maison à Genève. Commandez vos spécialités en ligne en francs suisses (CHF).",
};

async function getOrganizationSettings() {
  try {
    const settingsResult = await db.query(
      `
      SELECT whatsapp, display_name, twint_enabled, twint_phone, twint_qr_url, card_enabled, cash_enabled
      FROM organizations
      WHERE id = $1
      `,
      ['00000000-0000-0000-0000-000000000000']
    );
    return settingsResult.rows[0] || {};
  } catch (error) {
    console.warn('[RootLayout] Falling back to default organization settings:', error instanceof Error ? error.message : error);
    return {};
  }
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const settings = await getOrganizationSettings();
  const whatsapp = settings.whatsapp || '41779661285';

  return (
    <html lang="fr">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-[#FAF7F2] text-[#221E1B]`}
      >
        {children}
        <CartDrawer
          whatsappNumber={whatsapp}
          paymentSettings={{
            twintEnabled: settings.twint_enabled ?? true,
            twintPhone: settings.twint_phone || '+41 77 966 12 85',
            twintQrUrl: settings.twint_qr_url || '',
            cardEnabled: settings.card_enabled ?? true,
            cashEnabled: settings.cash_enabled ?? true,
            businessName: settings.display_name || 'Saveur Légère',
          }}
        />
      </body>
    </html>
  );
}
