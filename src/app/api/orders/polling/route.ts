import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';

const ORGANIZATION_ID = '00000000-0000-0000-0000-000000000000';

export async function GET() {
    try {
        const result = await db.query(`
            SELECT id, total, status, items, created_at, updated_at
            FROM orders
            WHERE organization_id = $1
            ORDER BY created_at DESC
            LIMIT 50
        `, [ORGANIZATION_ID]);

        const orders = result.rows;
        const pendingCount = orders.filter(o => o.status === 'pending' || o.status === 'preparing').length;
        const readyCount = orders.filter(o => o.status === 'ready').length;
        const latestOrderId = orders.length > 0 ? orders[0].id : null;
        const latestOrderTime = orders.length > 0 ? orders[0].created_at : null;

        return NextResponse.json({
            success: true,
            orders,
            pendingCount,
            readyCount,
            latestOrderId,
            latestOrderTime,
            timestamp: new Date().toISOString()
        });
    } catch (error: any) {
        return NextResponse.json({
            success: false,
            error: error.message,
            orders: []
        }, { status: 500 });
    }
}

