import { redirect } from 'next/navigation';
import { getCurrentAdminSession } from '@/app/admin/auth';
import { StockManager } from '@/components/admin/stock-manager';
import {
    getStockMovements,
    getStockOverview,
} from '@/services/stock-service';

export const dynamic = 'force-dynamic';

export default async function AdminStockPage() {
    const session = await getCurrentAdminSession();
    if (!session) {
        redirect('/login');
    }

    const [overview, movements] = await Promise.all([
        getStockOverview(session.organizationId),
        getStockMovements(session.organizationId, { limit: 100 }),
    ]);

    return <StockManager overview={overview} movements={movements} />;
}

