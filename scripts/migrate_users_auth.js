require('dotenv').config({ path: '.env.local' });
const crypto = require('crypto');
const { Client } = require('pg');

const DEFAULT_ORGANIZATION_ID = '00000000-0000-0000-0000-000000000000';
const DEFAULT_ADMIN_EMAIL = (process.env.DEFAULT_ADMIN_EMAIL || 'admin@faitmain.com').trim().toLowerCase();
const DEFAULT_ADMIN_PASSWORD = (process.env.DEFAULT_ADMIN_PASSWORD || 'admin123').trim();

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LEN = 64;

function hashPassword(password) {
    const salt = crypto.randomBytes(16).toString('hex');
    const derived = crypto
        .scryptSync(password, salt, KEY_LEN, { N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P })
        .toString('hex');
    return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt}$${derived}`;
}

function createClient() {
    return new Client({
        connectionString: process.env.DATABASE_URL,
        ssl:
            process.env.DATABASE_SSL === 'true'
                ? { rejectUnauthorized: process.env.DATABASE_SSL_REJECT_UNAUTHORIZED !== 'false' }
                : undefined,
        connectionTimeoutMillis: 10000,
    });
}

async function migrateUp() {
    const client = createClient();
    try {
        await client.connect();
        console.log('[migrate_users_auth] Connected to PostgreSQL.');

        await client.query('BEGIN');

        // 1. Ensure default organization exists
        await client.query(
            `
            INSERT INTO organizations (id, name, slug)
            VALUES ($1, 'Saveur Légère Genève', 'saveur-legere')
            ON CONFLICT (id) DO NOTHING
            `,
            [DEFAULT_ORGANIZATION_ID]
        );

        // 2. Ensure users table exists and has hardened columns
        await client.query(`
            CREATE TABLE IF NOT EXISTS users (
                id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
                organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
                name VARCHAR(255) NOT NULL,
                email VARCHAR(255) NOT NULL,
                password_hash VARCHAR(255) NOT NULL,
                role VARCHAR(50) NOT NULL DEFAULT 'staff',
                active BOOLEAN NOT NULL DEFAULT TRUE,
                last_login_at TIMESTAMP WITH TIME ZONE,
                created_by UUID REFERENCES users(id) ON DELETE SET NULL,
                created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
            );
        `);

        await client.query(`
            ALTER TABLE users
                ADD COLUMN IF NOT EXISTS active BOOLEAN NOT NULL DEFAULT TRUE,
                ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMP WITH TIME ZONE,
                ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES users(id) ON DELETE SET NULL;
        `);

        // Normalize legacy rows before enforcing constraints
        await client.query(
            `
            UPDATE users
            SET organization_id = $1
            WHERE organization_id IS NULL
            `,
            [DEFAULT_ORGANIZATION_ID]
        );

        await client.query(`
            UPDATE users
            SET email = LOWER(TRIM(email))
            WHERE email <> LOWER(TRIM(email));
        `);

        await client.query(`
            UPDATE users
            SET role = 'staff'
            WHERE role IS NULL OR role NOT IN ('admin', 'manager', 'staff');
        `);

        await client.query(`
            ALTER TABLE users
                ALTER COLUMN organization_id SET NOT NULL,
                ALTER COLUMN role SET DEFAULT 'staff',
                ALTER COLUMN role SET NOT NULL;
        `);

        // 3. Add integrity constraints idempotently
        await client.query(`
            DO $$
            BEGIN
                IF NOT EXISTS (
                    SELECT 1 FROM pg_constraint WHERE conname = 'chk_users_role'
                ) THEN
                    ALTER TABLE users
                        ADD CONSTRAINT chk_users_role
                        CHECK (role IN ('admin', 'manager', 'staff')) NOT VALID;
                    ALTER TABLE users VALIDATE CONSTRAINT chk_users_role;
                END IF;

                IF NOT EXISTS (
                    SELECT 1 FROM pg_constraint WHERE conname = 'chk_users_email_normalized'
                ) THEN
                    ALTER TABLE users
                        ADD CONSTRAINT chk_users_email_normalized
                        CHECK (email = LOWER(TRIM(email)) AND LENGTH(email) >= 3) NOT VALID;
                    ALTER TABLE users VALIDATE CONSTRAINT chk_users_email_normalized;
                END IF;
            END $$;
        `);

        // 4. Create revocable user_sessions table
        await client.query(`
            CREATE TABLE IF NOT EXISTS user_sessions (
                id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
                user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
                token_hash VARCHAR(64) NOT NULL UNIQUE,
                expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
                revoked_at TIMESTAMP WITH TIME ZONE,
                created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
            );
        `);

        // 5. Indexes
        await client.query(`
            CREATE INDEX IF NOT EXISTS idx_users_org ON users(organization_id);
            CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_lower_unique ON users(LOWER(email));
            CREATE INDEX IF NOT EXISTS idx_users_org_active_role ON users(organization_id, active, role);
            CREATE INDEX IF NOT EXISTS idx_user_sessions_user ON user_sessions(user_id) WHERE revoked_at IS NULL;
            CREATE INDEX IF NOT EXISTS idx_user_sessions_org_expires ON user_sessions(organization_id, expires_at);
        `);

        // 6. Install Deny-by-Default RLS function & FORCE policies
        await client.query(`
            CREATE OR REPLACE FUNCTION app_current_org_id() RETURNS UUID
            LANGUAGE plpgsql
            STABLE
            AS $$
            DECLARE
                raw_org TEXT;
            BEGIN
                raw_org := NULLIF(BTRIM(current_setting('app.current_organization_id', true)), '');
                IF raw_org IS NULL THEN
                    RETURN NULL;
                END IF;
                RETURN raw_org::UUID;
            EXCEPTION
                WHEN invalid_text_representation THEN
                    RETURN NULL;
            END;
            $$;

            ALTER TABLE users ENABLE ROW LEVEL SECURITY;
            ALTER TABLE users FORCE ROW LEVEL SECURITY;
            DROP POLICY IF EXISTS users_tenant_isolation ON users;
            CREATE POLICY users_tenant_isolation ON users
                USING (organization_id = app_current_org_id())
                WITH CHECK (organization_id = app_current_org_id());

            ALTER TABLE user_sessions ENABLE ROW LEVEL SECURITY;
            ALTER TABLE user_sessions FORCE ROW LEVEL SECURITY;
            DROP POLICY IF EXISTS user_sessions_tenant_isolation ON user_sessions;
            CREATE POLICY user_sessions_tenant_isolation ON user_sessions
                USING (organization_id = app_current_org_id())
                WITH CHECK (organization_id = app_current_org_id());
        `);

        // 7. Seed default admin user ONLY if no user exists yet in this organization
        await client.query(`SELECT set_config('app.current_organization_id', $1, true)`, [
            DEFAULT_ORGANIZATION_ID,
        ]);

        const countRes = await client.query(
            `SELECT COUNT(*)::int AS total FROM users WHERE organization_id = $1`,
            [DEFAULT_ORGANIZATION_ID]
        );

        let seededDefaultAdmin = false;
        if (countRes.rows[0].total === 0) {
            const passwordHash = hashPassword(DEFAULT_ADMIN_PASSWORD);
            await client.query(
                `
                INSERT INTO users (organization_id, name, email, password_hash, role, active)
                VALUES ($1, $2, $3, $4, 'admin', TRUE)
                `,
                [DEFAULT_ORGANIZATION_ID, 'Administrateur Principal', DEFAULT_ADMIN_EMAIL, passwordHash]
            );
            seededDefaultAdmin = true;
        }

        await client.query('COMMIT');
        console.log(
            `[migrate_users_auth] Migration completed successfully. Default admin seeded: ${seededDefaultAdmin}.`
        );
    } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        console.error('[migrate_users_auth] Migration failed and was rolled back:', err);
        process.exitCode = 1;
    } finally {
        await client.end();
    }
}

async function migrateDown() {
    const client = createClient();
    try {
        await client.connect();
        console.log('[migrate_users_auth] Connected to PostgreSQL for ROLLBACK.');

        await client.query('BEGIN');

        await client.query(`
            DROP POLICY IF EXISTS user_sessions_tenant_isolation ON user_sessions;
            DROP POLICY IF EXISTS users_tenant_isolation ON users;
            ALTER TABLE IF EXISTS user_sessions NO FORCE ROW LEVEL SECURITY;
            ALTER TABLE IF EXISTS user_sessions DISABLE ROW LEVEL SECURITY;
            ALTER TABLE IF EXISTS users NO FORCE ROW LEVEL SECURITY;
            ALTER TABLE IF EXISTS users DISABLE ROW LEVEL SECURITY;
            DROP FUNCTION IF EXISTS app_current_org_id();

            DROP INDEX IF EXISTS idx_user_sessions_org_expires;
            DROP INDEX IF EXISTS idx_user_sessions_user;
            DROP TABLE IF EXISTS user_sessions;

            DROP INDEX IF EXISTS idx_users_org_active_role;
            DROP INDEX IF EXISTS idx_users_email_lower_unique;

            ALTER TABLE users
                DROP CONSTRAINT IF EXISTS chk_users_email_normalized,
                DROP CONSTRAINT IF EXISTS chk_users_role,
                DROP COLUMN IF EXISTS created_by,
                DROP COLUMN IF EXISTS last_login_at,
                DROP COLUMN IF EXISTS active;
        `);

        await client.query('COMMIT');
        console.log('[migrate_users_auth] Rollback completed successfully.');
    } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        console.error('[migrate_users_auth] Rollback failed:', err);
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

