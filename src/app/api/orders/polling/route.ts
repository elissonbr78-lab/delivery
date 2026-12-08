import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getCurrentAdminSession } from '@/app/admin/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
    const session = await getCurrentAdminSession();
    if (!session) {
        return NextResponse.json(
            { success: false, error: 'Non autorisé.', orders: [] },
            {
                status: 401,
                headers: { 'Cache-Control': 'no-store, private, max-age=0' },
            }
        );
    }

    try {
        const result = await db.query(
            `
            SELECT id, total, status, items, created_at, updated_at
            FROM orders
            WHERE organization_id = $1
            ORDER BY created_at DESC
            LIMIT 50
            `,
            [session.organizationId]
        );

        const orders = result.rows;
        const pendingCount = orders.filter(
            (o) => o.status === 'pending' || o.status === 'confirmed' || o.status === 'preparing'
        ).length;
        const readyCount = orders.filter((o) => o.status === 'ready').length;
        const latestOrderId = orders.length > 0 ? orders[0].id : null;
        const latestOrderTime = orders.length > 0 ? orders[0].created_at : null;

        return NextResponse.json(
            {
                success: true,
                orders,
                pendingCount,
                readyCount,
                latestOrderId,
                latestOrderTime,
                timestamp: new Date().toISOString(),
            },
            {
                headers: { 'Cache-Control': 'no-store, private, max-age=0' },
            }
        );
    } catch (error) {
        console.error('[GET /api/orders/polling] Error:', error);
        return NextResponse.json(
            {
                success: false,
                error: 'Impossible de charger les commandes.',
                orders: [],
            },
            {
                status: 500,
                headers: { 'Cache-Control': 'no-store, private, max-age=0' },
            }
        );
    }
}
