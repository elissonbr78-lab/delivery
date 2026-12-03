import { Pool } from 'pg';

const globalForDb = global as unknown as { db: Pool };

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
