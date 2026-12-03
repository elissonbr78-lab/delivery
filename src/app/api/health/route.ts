import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
    const timestamp = new Date().toISOString();
    try {
        await db.query('SELECT 1');
        return NextResponse.json(
            {
                status: 'ok',
                service: 'saveur-legere-delivery',
                database: 'up',
                timestamp,
            },
            {
                status: 200,
                headers: { 'Cache-Control': 'no-store, max-age=0' },
            }
        );
    } catch (error) {
        console.error('[GET /api/health] Database check failed:', error);
        return NextResponse.json(
            {
                status: 'degraded',
                service: 'saveur-legere-delivery',
                database: 'down',
                timestamp,
            },
            {
                status: 503,
                headers: { 'Cache-Control': 'no-store, max-age=0' },
            }
        );
    }
}
