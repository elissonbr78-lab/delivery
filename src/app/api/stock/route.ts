import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { db } from '@/lib/db';
import { getCurrentAdminSession } from '@/app/admin/auth';
import {
    adjustProductStock,
    DEFAULT_ORGANIZATION_ID,
    StockValidationError,
} from '@/services/stock-service';

export const dynamic = 'force-dynamic';

/**
 * Public read-only live stock snapshot for active storefront products
 * so the client cart can stay synchronized with real database quantities.
 */
export async function GET() {
    try {
        const res = await db.query(
            `
            SELECT id, name, price, track_stock, stock_quantity, min_stock_alert, stock_unit
            FROM products
            WHERE organization_id = $1 AND active = true
            ORDER BY category ASC, name ASC
            `,
            [DEFAULT_ORGANIZATION_ID]
        );

        const products = res.rows.map((row) => ({
            id: row.id,
            name: row.name,
            price: Number(row.price),
            track_stock: Boolean(row.track_stock),
            stock_quantity: Number(row.stock_quantity ?? 0),
            min_stock_alert: Number(row.min_stock_alert ?? 5),
            stock_unit: row.stock_unit || 'bocal',
        }));

        return NextResponse.json(
            {
                success: true,
                products,
                timestamp: new Date().toISOString(),
            },
            {
                headers: {
                    'Cache-Control': 'no-store, max-age=0',
                },
            }
        );
    } catch (error) {
        console.error('[GET /api/stock] Error:', error);
        return NextResponse.json(
            { success: false, error: 'Impossible de charger les stocks.' },
            { status: 500 }
        );
    }
}

/**
 * Admin-only stock adjustment endpoint.
 */
export async function POST(req: NextRequest) {
    try {
        const session = await getCurrentAdminSession();
        if (!session) {
            return NextResponse.json(
                { success: false, error: 'Non autorisé.' },
                { status: 401 }
            );
        }

        const body = await req.json();
        const mode = body?.mode;
        if (!['restock', 'loss', 'adjustment'].includes(mode)) {
            return NextResponse.json(
                { success: false, error: 'Mode de mouvement invalide.' },
                { status: 400 }
            );
        }

        const result = await adjustProductStock({
            organizationId: session.organizationId,
            productId: String(body?.productId || ''),
            mode,
            quantity: Number(body?.quantity),
            reason: body?.reason ? String(body.reason).slice(0, 300) : undefined,
            performedBy: session.email,
        });

        revalidatePath('/');
        revalidatePath('/admin');
        revalidatePath('/admin/stock');
        revalidatePath('/admin/products');

        return NextResponse.json({ success: true, ...result });
    } catch (error: unknown) {
        if (error instanceof StockValidationError) {
            return NextResponse.json(
                { success: false, error: error.message },
                { status: 400 }
            );
        }
        console.error('[POST /api/stock] Error:', error);
        return NextResponse.json(
            { success: false, error: 'Erreur lors de la mise à jour du stock.' },
            { status: 500 }
        );
    }
}

