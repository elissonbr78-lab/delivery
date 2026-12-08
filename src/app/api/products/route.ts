import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { productService } from '@/services/product-service';
import { getCurrentAdminSession } from '@/app/admin/auth';
import { DEFAULT_ORGANIZATION_ID } from '@/services/stock-service';

export const dynamic = 'force-dynamic';

/**
 * Public read-only storefront catalog: returns ONLY active products and public columns.
 */
export async function GET() {
    try {
        const res = await db.query(
            `
            SELECT id, name, description, price, category, image_url,
                   track_stock, stock_quantity, min_stock_alert, stock_unit
            FROM products
            WHERE organization_id = $1 AND active = true
            ORDER BY category ASC, name ASC
            `,
            [DEFAULT_ORGANIZATION_ID]
        );
        return NextResponse.json(res.rows, {
            headers: { 'Cache-Control': 'no-store, max-age=0' },
        });
    } catch (error) {
        console.error('Error fetching products:', error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}

export async function POST(req: NextRequest) {
    try {
        const session = await getCurrentAdminSession();
        if (!session) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }
        if (session.role !== 'admin' && session.role !== 'manager') {
            return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        }

        const body = await req.json();

        const name = String(body?.name || '').trim().slice(0, 255);
        const price = Number(body?.price);
        if (!name || !Number.isFinite(price) || price < 0) {
            return NextResponse.json(
                { error: 'Valid name and non-negative price are required' },
                { status: 400 }
            );
        }

        const newProduct = await productService.createProduct({
            organization_id: session.organizationId,
            name,
            description: body?.description ? String(body.description).trim().slice(0, 2000) : undefined,
            price,
            sku: body?.sku ? String(body.sku).trim().slice(0, 100) : undefined,
            active: body?.active !== undefined ? Boolean(body.active) : true,
        });

        return NextResponse.json(newProduct, { status: 201 });
    } catch (error) {
        console.error('Error creating product:', error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}
