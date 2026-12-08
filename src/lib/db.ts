import { Pool, PoolClient } from 'pg';

const globalForDb = global as unknown as { db: Pool };

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const sslConfig =
    process.env.DATABASE_SSL === 'true'
        ? {
              rejectUnauthorized:
                  process.env.DATABASE_SSL_REJECT_UNAUTHORIZED !== 'false',
          }
        : undefined;

export const db =
    globalForDb.db ||
    new Pool({
        connectionString: process.env.DATABASE_URL,
        ssl: sslConfig,
        max: Number(process.env.DATABASE_POOL_MAX || 10),
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 10000,
        statement_timeout: 15000,
    });

if (process.env.NODE_ENV !== 'production') globalForDb.db = db;

/**
 * Executes a callback inside a PostgreSQL transaction with the tenant RLS
 * session variable (`app.current_organization_id`) scoped via `SET LOCAL`.
 * Guarantees Deny-by-Default tenant isolation on RLS-protected tables.
 */
export async function withTenantContext<T>(
    organizationId: string,
    fn: (client: PoolClient) => Promise<T>
): Promise<T> {
    if (!UUID_REGEX.test(organizationId)) {
        throw new Error('Identifiant organisation invalide pour le contexte de sécurité.');
    }

    const client = await db.connect();
    try {
        await client.query('BEGIN');
        await client.query(`SELECT set_config('app.current_organization_id', $1, true)`, [
            organizationId,
        ]);
        const result = await fn(client);
        await client.query('COMMIT');
        return result;
    } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        throw error;
    } finally {
        client.release();
    }
}
