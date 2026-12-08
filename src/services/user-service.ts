import crypto from 'crypto';
import { db, withTenantContext } from '@/lib/db';
import {
    hashPassword,
    normalizeEmail,
    validateEmail,
    validatePasswordStrength,
    verifyPassword,
} from '@/lib/password';
import {
    hashSessionToken,
    SESSION_DURATION_SECONDS,
    signSessionToken,
    verifySignedSessionToken,
} from '@/lib/session-token';
import { DEFAULT_ORGANIZATION_ID } from '@/services/stock-service';
import type { AdminUser, AuthSession, UserRole } from '@/types';

const VALID_ROLES: readonly UserRole[] = ['admin', 'manager', 'staff'];
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Precomputed dummy scrypt hash to normalize timing when email does not exist
const DUMMY_PASSWORD_HASH =
    'scrypt$16384$8$1$0123456789abcdef0123456789abcdef$' + '0'.repeat(128);

export class UserServiceError extends Error {
    public readonly code: string;

    constructor(message: string, code = 'USER_VALIDATION_ERROR') {
        super(message);
        this.name = 'UserServiceError';
        this.code = code;
    }
}

function isValidRole(role: string): role is UserRole {
    return (VALID_ROLES as readonly string[]).includes(role);
}

function mapUserRow(row: Record<string, unknown>): AdminUser {
    return {
        id: String(row.id),
        organization_id: String(row.organization_id),
        name: String(row.name),
        email: String(row.email),
        role: isValidRole(String(row.role)) ? (String(row.role) as UserRole) : 'staff',
        active: Boolean(row.active),
        last_login_at: row.last_login_at ? new Date(String(row.last_login_at)).toISOString() : null,
        created_at: new Date(String(row.created_at)).toISOString(),
        updated_at: new Date(String(row.updated_at)).toISOString(),
    };
}

let initPromise: Promise<void> | null = null;

/**
 * Ensures the hardened auth schema (users columns, user_sessions, RLS policies)
 * and the initial default administrator exist (ONLY when users table is empty).
 * Safe for both first-boot EasyPanel deployments and least-privilege DB roles.
 */
export async function ensureAuthInitialized(
    organizationId: string = DEFAULT_ORGANIZATION_ID
): Promise<void> {
    if (!initPromise) {
        initPromise = (async () => {
            try {
                // Check whether schema migration was already applied (avoids DDL on least-privilege roles)
                const checkRes = await db.query(
                    `
                    SELECT
                        EXISTS (
                            SELECT 1 FROM information_schema.tables
                            WHERE table_schema = 'public' AND table_name = 'user_sessions'
                        ) AS has_sessions,
                        EXISTS (
                            SELECT 1 FROM information_schema.columns
                            WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'active'
                        ) AS has_active
                    `
                );

                const { has_sessions, has_active } = checkRes.rows[0] || {};

                if (!has_sessions || !has_active) {
                    const client = await db.connect();
                    try {
                        await client.query('BEGIN');

                        await client.query(
                            `
                            INSERT INTO organizations (id, name, slug)
                            VALUES ($1, 'Saveur Légère Genève', 'saveur-legere')
                            ON CONFLICT (id) DO NOTHING
                            `,
                            [organizationId]
                        );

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

                            ALTER TABLE users
                                ADD COLUMN IF NOT EXISTS active BOOLEAN NOT NULL DEFAULT TRUE,
                                ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMP WITH TIME ZONE,
                                ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES users(id) ON DELETE SET NULL;
                        `);

                        await client.query(
                            `UPDATE users SET organization_id = $1 WHERE organization_id IS NULL`,
                            [organizationId]
                        );
                        await client.query(
                            `UPDATE users SET email = LOWER(TRIM(email)) WHERE email <> LOWER(TRIM(email))`
                        );
                        await client.query(
                            `UPDATE users SET role = 'staff' WHERE role IS NULL OR role NOT IN ('admin', 'manager', 'staff')`
                        );

                        await client.query(`
                            ALTER TABLE users
                                ALTER COLUMN organization_id SET NOT NULL,
                                ALTER COLUMN role SET DEFAULT 'staff',
                                ALTER COLUMN role SET NOT NULL;

                            CREATE TABLE IF NOT EXISTS user_sessions (
                                id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
                                user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                                organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
                                token_hash VARCHAR(64) NOT NULL UNIQUE,
                                expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
                                revoked_at TIMESTAMP WITH TIME ZONE,
                                created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
                            );

                            CREATE INDEX IF NOT EXISTS idx_users_org ON users(organization_id);
                            CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_lower_unique ON users(LOWER(email));
                            CREATE INDEX IF NOT EXISTS idx_users_org_active_role ON users(organization_id, active, role);
                            CREATE INDEX IF NOT EXISTS idx_user_sessions_user ON user_sessions(user_id) WHERE revoked_at IS NULL;
                            CREATE INDEX IF NOT EXISTS idx_user_sessions_org_expires ON user_sessions(organization_id, expires_at);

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

                        await client.query('COMMIT');
                    } catch (ddlError) {
                        await client.query('ROLLBACK').catch(() => {});
                        console.error('[user-service] Schema bootstrap warning:', ddlError);
                        throw ddlError;
                    } finally {
                        client.release();
                    }
                }

                // Seed the default admin ONLY if no users exist yet in this organization
                await withTenantContext(organizationId, async (client) => {
                    const countRes = await client.query(
                        `SELECT COUNT(*)::int AS total FROM users WHERE organization_id = $1`,
                        [organizationId]
                    );
                    if (Number(countRes.rows[0]?.total ?? 0) === 0) {
                        const defaultEmail = normalizeEmail(
                            process.env.DEFAULT_ADMIN_EMAIL || 'admin@faitmain.com'
                        );
                        const configuredPassword = process.env.DEFAULT_ADMIN_PASSWORD?.trim();
                        if (process.env.NODE_ENV === 'production') {
                            const pwdError = configuredPassword
                                ? validatePasswordStrength(configuredPassword)
                                : 'Mot de passe requis.';
                            if (!configuredPassword || pwdError) {
                                throw new Error(
                                    '[SECURITY] DEFAULT_ADMIN_PASSWORD (min 8 chars, letters + digits) must be set in production to bootstrap the first admin user.'
                                );
                            }
                        }
                        const defaultPassword = configuredPassword || 'admin123';
                        const passwordHash = hashPassword(defaultPassword);

                        await client.query(
                            `
                            INSERT INTO users (organization_id, name, email, password_hash, role, active)
                            VALUES ($1, $2, $3, $4, 'admin', TRUE)
                            ON CONFLICT DO NOTHING
                            `,
                            [
                                organizationId,
                                'Administrateur Principal',
                                defaultEmail,
                                passwordHash,
                            ]
                        );
                    }
                });
            } catch (error) {
                initPromise = null;
                throw error;
            }
        })();
    }

    return initPromise;
}

export async function authenticateUser(
    rawEmail: string,
    rawPassword: string,
    organizationId: string = DEFAULT_ORGANIZATION_ID
): Promise<{ token: string; session: AuthSession } | { error: string }> {
    await ensureAuthInitialized(organizationId);

    const email = normalizeEmail(rawEmail);
    const password = rawPassword;

    if (!email || !password) {
        return { error: 'Veuillez renseigner votre adresse e-mail et votre mot de passe.' };
    }

    return withTenantContext(organizationId, async (client) => {
        const userRes = await client.query(
            `
            SELECT id, organization_id, name, email, password_hash, role, active
            FROM users
            WHERE organization_id = $1 AND LOWER(email) = $2
            LIMIT 1
            `,
            [organizationId, email]
        );

        const user = userRes.rows[0];
        if (!user) {
            // Constant-time mitigation against account enumeration
            verifyPassword(password, DUMMY_PASSWORD_HASH);
            return { error: 'Adresse e-mail ou mot de passe incorrect.' };
        }

        const validPassword = verifyPassword(password, String(user.password_hash));
        if (!validPassword) {
            return { error: 'Adresse e-mail ou mot de passe incorrect.' };
        }

        if (!user.active) {
            return {
                error: "Ce compte a été désactivé. Contactez un administrateur pour rétablir l'accès.",
            };
        }

        const role: UserRole = isValidRole(String(user.role))
            ? (String(user.role) as UserRole)
            : 'staff';
        const sessionId = crypto.randomUUID();
        const expiresAtMs = Date.now() + SESSION_DURATION_SECONDS * 1000;

        const token = await signSessionToken({
            sid: sessionId,
            uid: String(user.id),
            orgId: String(user.organization_id),
            role,
            exp: expiresAtMs,
        });
        const tokenHash = await hashSessionToken(token);

        await client.query(
            `
            INSERT INTO user_sessions (id, user_id, organization_id, token_hash, expires_at)
            VALUES ($1, $2, $3, $4, to_timestamp($5 / 1000.0))
            `,
            [sessionId, user.id, user.organization_id, tokenHash, expiresAtMs]
        );

        await client.query(
            `
            UPDATE users
            SET last_login_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
            WHERE id = $1 AND organization_id = $2
            `,
            [user.id, user.organization_id]
        );

        // Opportunistic cleanup of expired sessions for this user
        await client.query(
            `
            DELETE FROM user_sessions
            WHERE user_id = $1
              AND organization_id = $2
              AND (expires_at < CURRENT_TIMESTAMP OR revoked_at < CURRENT_TIMESTAMP - INTERVAL '30 days')
            `,
            [user.id, user.organization_id]
        );

        return {
            token,
            session: {
                sessionId,
                userId: String(user.id),
                organizationId: String(user.organization_id),
                name: String(user.name),
                email: String(user.email),
                role,
            },
        };
    });
}

export async function verifySessionFromToken(
    token: string | undefined
): Promise<AuthSession | null> {
    const payload = await verifySignedSessionToken(token);
    if (!payload || !token) return null;

    if (!UUID_REGEX.test(payload.sid) || !UUID_REGEX.test(payload.uid) || !UUID_REGEX.test(payload.orgId)) {
        return null;
    }

    try {
        await ensureAuthInitialized(payload.orgId);
        const tokenHash = await hashSessionToken(token);

        return await withTenantContext(payload.orgId, async (client) => {
            const res = await client.query(
                `
                SELECT
                    s.id AS session_id,
                    u.id AS user_id,
                    u.organization_id,
                    u.name,
                    u.email,
                    u.role
                FROM user_sessions s
                INNER JOIN users u
                    ON u.id = s.user_id
                   AND u.organization_id = s.organization_id
                WHERE s.id = $1
                  AND s.user_id = $2
                  AND s.organization_id = $3
                  AND s.token_hash = $4
                  AND s.revoked_at IS NULL
                  AND s.expires_at > CURRENT_TIMESTAMP
                  AND u.active = TRUE
                LIMIT 1
                `,
                [payload.sid, payload.uid, payload.orgId, tokenHash]
            );

            const row = res.rows[0];
            if (!row) return null;

            const role: UserRole = isValidRole(String(row.role))
                ? (String(row.role) as UserRole)
                : 'staff';

            return {
                sessionId: String(row.session_id),
                userId: String(row.user_id),
                organizationId: String(row.organization_id),
                name: String(row.name),
                email: String(row.email),
                role,
            };
        });
    } catch (error) {
        console.error('[user-service] Session verification error:', error);
        return null;
    }
}

export async function revokeSessionByToken(token: string | undefined): Promise<void> {
    const payload = await verifySignedSessionToken(token);
    if (!payload || !token) return;

    try {
        const tokenHash = await hashSessionToken(token);
        await withTenantContext(payload.orgId, async (client) => {
            await client.query(
                `
                UPDATE user_sessions
                SET revoked_at = CURRENT_TIMESTAMP
                WHERE id = $1
                  AND organization_id = $2
                  AND token_hash = $3
                  AND revoked_at IS NULL
                `,
                [payload.sid, payload.orgId, tokenHash]
            );
        });
    } catch (error) {
        console.error('[user-service] Revoke session error:', error);
    }
}

export async function listUsers(
    organizationId: string = DEFAULT_ORGANIZATION_ID
): Promise<AdminUser[]> {
    await ensureAuthInitialized(organizationId);

    return withTenantContext(organizationId, async (client) => {
        const res = await client.query(
            `
            SELECT id, organization_id, name, email, role, active, last_login_at, created_at, updated_at
            FROM users
            WHERE organization_id = $1
            ORDER BY
                CASE role WHEN 'admin' THEN 1 WHEN 'manager' THEN 2 ELSE 3 END ASC,
                created_at ASC
            `,
            [organizationId]
        );

        return res.rows.map(mapUserRow);
    });
}

export async function createUser(input: {
    organizationId?: string;
    name: string;
    email: string;
    password: string;
    role: string;
    createdBy: string;
}): Promise<AdminUser> {
    const organizationId = input.organizationId || DEFAULT_ORGANIZATION_ID;
    await ensureAuthInitialized(organizationId);

    const name = input.name.trim();
    if (name.length < 2 || name.length > 120) {
        throw new UserServiceError('Le nom complet doit contenir entre 2 et 120 caractères.');
    }

    const emailError = validateEmail(input.email);
    if (emailError) {
        throw new UserServiceError(emailError);
    }
    const email = normalizeEmail(input.email);

    const passwordError = validatePasswordStrength(input.password);
    if (passwordError) {
        throw new UserServiceError(passwordError);
    }

    if (!isValidRole(input.role)) {
        throw new UserServiceError('Rôle utilisateur invalide.');
    }

    const passwordHash = hashPassword(input.password);

    return withTenantContext(organizationId, async (client) => {
        try {
            const res = await client.query(
                `
                INSERT INTO users (organization_id, name, email, password_hash, role, active, created_by)
                VALUES ($1, $2, $3, $4, $5, TRUE, $6)
                RETURNING id, organization_id, name, email, role, active, last_login_at, created_at, updated_at
                `,
                [organizationId, name, email, passwordHash, input.role, input.createdBy]
            );
            return mapUserRow(res.rows[0]);
        } catch (err: unknown) {
            const pgErr = err as { code?: string };
            if (pgErr?.code === '23505') {
                throw new UserServiceError('Cette adresse e-mail est déjà utilisée.', 'DUPLICATE_EMAIL');
            }
            throw err;
        }
    });
}

export async function updateUserAccess(input: {
    organizationId?: string;
    targetUserId: string;
    actorUserId: string;
    role?: string;
    active?: boolean;
}): Promise<AdminUser> {
    const organizationId = input.organizationId || DEFAULT_ORGANIZATION_ID;
    if (!UUID_REGEX.test(input.targetUserId)) {
        throw new UserServiceError('Identifiant utilisateur invalide.');
    }
    if (input.role !== undefined && !isValidRole(input.role)) {
        throw new UserServiceError('Rôle utilisateur invalide.');
    }

    await ensureAuthInitialized(organizationId);

    return withTenantContext(organizationId, async (client) => {
        const targetRes = await client.query(
            `
            SELECT id, role, active
            FROM users
            WHERE id = $1 AND organization_id = $2
            FOR UPDATE
            `,
            [input.targetUserId, organizationId]
        );

        const target = targetRes.rows[0];
        if (!target) {
            throw new UserServiceError('Utilisateur introuvable.', 'NOT_FOUND');
        }

        const nextRole: UserRole = (input.role as UserRole | undefined) ?? target.role;
        const nextActive: boolean = input.active !== undefined ? Boolean(input.active) : Boolean(target.active);

        if (input.targetUserId === input.actorUserId) {
            if (!nextActive) {
                throw new UserServiceError('Vous ne pouvez pas désactiver votre propre compte.');
            }
            if (target.role === 'admin' && nextRole !== 'admin') {
                throw new UserServiceError('Vous ne pouvez pas retirer vos propres droits administrateur.');
            }
        }

        const losingAdminPower =
            target.role === 'admin' &&
            Boolean(target.active) &&
            (nextRole !== 'admin' || !nextActive);

        if (losingAdminPower) {
            const activeAdminsRes = await client.query(
                `
                SELECT COUNT(*)::int AS total
                FROM users
                WHERE organization_id = $1 AND role = 'admin' AND active = TRUE
                `,
                [organizationId]
            );
            if (Number(activeAdminsRes.rows[0]?.total ?? 0) <= 1) {
                throw new UserServiceError(
                    'Impossible de modifier ce compte : au moins un administrateur actif est requis.'
                );
            }
        }

        const updateRes = await client.query(
            `
            UPDATE users
            SET role = $1,
                active = $2,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = $3 AND organization_id = $4
            RETURNING id, organization_id, name, email, role, active, last_login_at, created_at, updated_at
            `,
            [nextRole, nextActive, input.targetUserId, organizationId]
        );

        // Immediately revoke active sessions if user was deactivated or role downgraded
        if (!nextActive || nextRole !== target.role) {
            await client.query(
                `
                UPDATE user_sessions
                SET revoked_at = CURRENT_TIMESTAMP
                WHERE user_id = $1 AND organization_id = $2 AND revoked_at IS NULL
                `,
                [input.targetUserId, organizationId]
            );
        }

        return mapUserRow(updateRes.rows[0]);
    });
}

export async function resetUserPassword(input: {
    organizationId?: string;
    targetUserId: string;
    newPassword: string;
}): Promise<void> {
    const organizationId = input.organizationId || DEFAULT_ORGANIZATION_ID;
    if (!UUID_REGEX.test(input.targetUserId)) {
        throw new UserServiceError('Identifiant utilisateur invalide.');
    }

    const passwordError = validatePasswordStrength(input.newPassword);
    if (passwordError) {
        throw new UserServiceError(passwordError);
    }

    await ensureAuthInitialized(organizationId);
    const passwordHash = hashPassword(input.newPassword);

    await withTenantContext(organizationId, async (client) => {
        const res = await client.query(
            `
            UPDATE users
            SET password_hash = $1, updated_at = CURRENT_TIMESTAMP
            WHERE id = $2 AND organization_id = $3
            RETURNING id
            `,
            [passwordHash, input.targetUserId, organizationId]
        );

        if (res.rowCount === 0) {
            throw new UserServiceError('Utilisateur introuvable.', 'NOT_FOUND');
        }

        // Revoke all existing sessions for security after password reset
        await client.query(
            `
            UPDATE user_sessions
            SET revoked_at = CURRENT_TIMESTAMP
            WHERE user_id = $1 AND organization_id = $2 AND revoked_at IS NULL
            `,
            [input.targetUserId, organizationId]
        );
    });
}

export async function deleteUser(input: {
    organizationId?: string;
    targetUserId: string;
    actorUserId: string;
}): Promise<void> {
    const organizationId = input.organizationId || DEFAULT_ORGANIZATION_ID;
    if (!UUID_REGEX.test(input.targetUserId)) {
        throw new UserServiceError('Identifiant utilisateur invalide.');
    }
    if (input.targetUserId === input.actorUserId) {
        throw new UserServiceError('Vous ne pouvez pas supprimer votre propre compte.');
    }

    await ensureAuthInitialized(organizationId);

    await withTenantContext(organizationId, async (client) => {
        const targetRes = await client.query(
            `
            SELECT id, role, active
            FROM users
            WHERE id = $1 AND organization_id = $2
            FOR UPDATE
            `,
            [input.targetUserId, organizationId]
        );

        const target = targetRes.rows[0];
        if (!target) {
            throw new UserServiceError('Utilisateur introuvable.', 'NOT_FOUND');
        }

        if (target.role === 'admin' && Boolean(target.active)) {
            const activeAdminsRes = await client.query(
                `
                SELECT COUNT(*)::int AS total
                FROM users
                WHERE organization_id = $1 AND role = 'admin' AND active = TRUE
                `,
                [organizationId]
            );
            if (Number(activeAdminsRes.rows[0]?.total ?? 0) <= 1) {
                throw new UserServiceError(
                    'Impossible de supprimer le dernier administrateur actif du système.'
                );
            }
        }

        await client.query(
            `DELETE FROM users WHERE id = $1 AND organization_id = $2`,
            [input.targetUserId, organizationId]
        );
    });
}

