require('dotenv').config({ path: '.env.local' });
const { Client } = require('pg');

const DEFAULT_INITIAL_STOCK = 20;
const DEFAULT_MIN_ALERT = 5;
const DEFAULT_UNIT = 'bocal';

function createClient() {
    return new Client({
        connectionString: process.env.DATABASE_URL,
        ssl: process.env.DATABASE_SSL === 'true'
            ? { rejectUnauthorized: process.env.DATABASE_SSL_REJECT_UNAUTHORIZED !== 'false' }
            : undefined,
        connectionTimeoutMillis: 10000,
    });
}

async function migrateUp() {
    const client = createClient();
    try {
        await client.connect();
        console.log('[migrate_stock] Connected to PostgreSQL.');

        await client.query('BEGIN');

        // 1. Add stock columns to products (metadata-only instant operation on PG 11+)
        await client.query(`
            ALTER TABLE products
                ADD COLUMN IF NOT EXISTS track_stock BOOLEAN NOT NULL DEFAULT true,
                ADD COLUMN IF NOT EXISTS stock_quantity INTEGER NOT NULL DEFAULT ${DEFAULT_INITIAL_STOCK},
                ADD COLUMN IF NOT EXISTS min_stock_alert INTEGER NOT NULL DEFAULT ${DEFAULT_MIN_ALERT},
                ADD COLUMN IF NOT EXISTS stock_unit VARCHAR(30) NOT NULL DEFAULT '${DEFAULT_UNIT}';
        `);

        // Keep DEFAULT 0 for newly inserted rows that don't specify stock_quantity explicitly
        await client.query(`
            ALTER TABLE products
                ALTER COLUMN stock_quantity SET DEFAULT 0;
        `);

        // 2. Add integrity CHECK constraints idempotently
        await client.query(`
            DO $$
            BEGIN
                IF NOT EXISTS (
                    SELECT 1 FROM pg_constraint WHERE conname = 'chk_products_stock_non_negative'
                ) THEN
                    ALTER TABLE products
                        ADD CONSTRAINT chk_products_stock_non_negative
                        CHECK (stock_quantity >= 0) NOT VALID;
                    ALTER TABLE products
                        VALIDATE CONSTRAINT chk_products_stock_non_negative;
                END IF;

                IF NOT EXISTS (
                    SELECT 1 FROM pg_constraint WHERE conname = 'chk_products_min_alert_non_negative'
                ) THEN
                    ALTER TABLE products
                        ADD CONSTRAINT chk_products_min_alert_non_negative
                        CHECK (min_stock_alert >= 0) NOT VALID;
                    ALTER TABLE products
                        VALIDATE CONSTRAINT chk_products_min_alert_non_negative;
                END IF;
            END $$;
        `);

        // 3. Add idempotency columns on orders for stock deduction/restoration
        await client.query(`
            ALTER TABLE orders
                ADD COLUMN IF NOT EXISTS stock_deducted BOOLEAN NOT NULL DEFAULT false,
                ADD COLUMN IF NOT EXISTS stock_restored BOOLEAN NOT NULL DEFAULT false;
        `);

        // 4. Create immutable audit trail table for stock movements
        await client.query(`
            CREATE TABLE IF NOT EXISTS stock_movements (
                id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
                organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
                product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
                order_id UUID REFERENCES orders(id) ON DELETE SET NULL,
                movement_type VARCHAR(30) NOT NULL,
                quantity_delta INTEGER NOT NULL,
                quantity_before INTEGER NOT NULL,
                quantity_after INTEGER NOT NULL,
                reason TEXT,
                performed_by VARCHAR(100) NOT NULL DEFAULT 'system',
                created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
                CONSTRAINT chk_stock_movements_type CHECK (
                    movement_type IN ('initial', 'restock', 'order_sale', 'order_cancel', 'adjustment', 'loss')
                ),
                CONSTRAINT chk_stock_movements_delta_nonzero CHECK (quantity_delta <> 0),
                CONSTRAINT chk_stock_movements_before_nonneg CHECK (quantity_before >= 0),
                CONSTRAINT chk_stock_movements_after_nonneg CHECK (quantity_after >= 0),
                CONSTRAINT chk_stock_movements_math CHECK (quantity_after = quantity_before + quantity_delta)
            );
        `);

        // 5. Create targeted indexes for inventory dashboards and audit queries
        await client.query(`
            CREATE INDEX IF NOT EXISTS idx_stock_movements_org_created
                ON stock_movements (organization_id, created_at DESC);
            CREATE INDEX IF NOT EXISTS idx_stock_movements_product
                ON stock_movements (product_id, created_at DESC);
            CREATE INDEX IF NOT EXISTS idx_stock_movements_order
                ON stock_movements (order_id) WHERE order_id IS NOT NULL;
            CREATE INDEX IF NOT EXISTS idx_products_low_stock
                ON products (organization_id, stock_quantity)
                WHERE active = true AND track_stock = true;
        `);

        // 6. Record initial audit entry for existing products that don't have one yet
        const seeded = await client.query(`
            INSERT INTO stock_movements (
                organization_id,
                product_id,
                movement_type,
                quantity_delta,
                quantity_before,
                quantity_after,
                reason,
                performed_by
            )
            SELECT
                p.organization_id,
                p.id,
                'initial',
                p.stock_quantity,
                0,
                p.stock_quantity,
                'Stock initial lors de la migration du contrôle de stock',
                'migration'
            FROM products p
            WHERE p.stock_quantity > 0
              AND p.organization_id IS NOT NULL
              AND NOT EXISTS (
                  SELECT 1 FROM stock_movements sm WHERE sm.product_id = p.id
              )
            RETURNING id;
        `);

        await client.query('COMMIT');
        console.log(`[migrate_stock] Migration completed successfully. Initial movements created: ${seeded.rowCount}.`);
    } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        console.error('[migrate_stock] Migration failed and was rolled back:', err);
        process.exitCode = 1;
    } finally {
        await client.end();
    }
}

async function migrateDown() {
    const client = createClient();
    try {
        await client.connect();
        console.log('[migrate_stock] Connected to PostgreSQL for ROLLBACK.');

        await client.query('BEGIN');

        await client.query(`
            DROP INDEX IF EXISTS idx_products_low_stock;
            DROP INDEX IF EXISTS idx_stock_movements_order;
            DROP INDEX IF EXISTS idx_stock_movements_product;
            DROP INDEX IF EXISTS idx_stock_movements_org_created;
            DROP TABLE IF EXISTS stock_movements;

            ALTER TABLE orders
                DROP COLUMN IF EXISTS stock_restored,
                DROP COLUMN IF EXISTS stock_deducted;

            ALTER TABLE products
                DROP CONSTRAINT IF EXISTS chk_products_min_alert_non_negative,
                DROP CONSTRAINT IF EXISTS chk_products_stock_non_negative,
                DROP COLUMN IF EXISTS stock_unit,
                DROP COLUMN IF EXISTS min_stock_alert,
                DROP COLUMN IF EXISTS stock_quantity,
                DROP COLUMN IF EXISTS track_stock;
        `);

        await client.query('COMMIT');
        console.log('[migrate_stock] Rollback completed successfully.');
    } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        console.error('[migrate_stock] Rollback failed:', err);
        process.exitCode = 1;
    } finally {
        await client.end();
    }
}

if (process.argv.includes('--rollback')) {
    migrateDown();
} else {
    migrateUp();
}

