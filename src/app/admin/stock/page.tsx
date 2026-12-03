import { StockManager } from '@/components/admin/stock-manager';
import {
    DEFAULT_ORGANIZATION_ID,
    getStockMovements,
    getStockOverview,
} from '@/services/stock-service';

export const dynamic = 'force-dynamic';

export default async function AdminStockPage() {
    const [overview, movements] = await Promise.all([
        getStockOverview(DEFAULT_ORGANIZATION_ID),
        getStockMovements(DEFAULT_ORGANIZATION_ID, { limit: 100 }),
    ]);

    return <StockManager overview={overview} movements={movements} />;
}

