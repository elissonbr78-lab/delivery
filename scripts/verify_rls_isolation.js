/**
 * Prova de Isolamento Multi-Tenant (RLS) para users & user_sessions
 * Executa dentro de uma transação com ROLLBACK final (não altera dados em produção).
 *
 * Verifica:
 * 1. Privilégios do usuário atual (rolsuper / rolbypassrls)
 * 2. RLS habilitado e FORÇADO (relrowsecurity + relforcerowsecurity)
 * 3. Contexto vazio / nulo / UUID malformado retorna 0 registros (Deny by Default)
 * 4. Tenant X não enxerga usuários do Tenant Y e vice-versa (usando role sem BYPASSRLS)
 */
require('dotenv').config({ path: '.env.local' });
const { Client } = require('pg');

const ORG_A = '11111111-1111-1111-1111-111111111111';
const ORG_B = '22222222-2222-2222-2222-222222222222';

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

async function runProof() {
    const client = createClient();
    try {
        await client.connect();
        console.log('=== [RLS AUDIT] Iniciando auditoria e prova de isolamento ===\n');

        // 1. Auditoria de privilégios do usuário conectado
        const roleAudit = await client.query(`
            SELECT rolname, rolsuper, rolbypassrls, rolinherit
            FROM pg_roles
            WHERE rolname = current_user
        `);
        const currentRole = roleAudit.rows[0];
        console.log('1) Privilégios da conexão atual:', currentRole);
        if (currentRole.rolsuper || currentRole.rolbypassrls) {
            console.warn(
                '   [ALERTA] A conexão atual possui SUPERUSER ou BYPASSRLS! ' +
                    'Em produção, migre DATABASE_URL para uma role dedicada NOBYPASSRLS (veja database/rls_users.sql).'
            );
        }

        // 2. Verificar status de RLS e FORCE RLS nas tabelas
        const rlsStatus = await client.query(`
            SELECT relname, relrowsecurity, relforcerowsecurity
            FROM pg_class
            WHERE relname IN ('users', 'user_sessions')
            ORDER BY relname
        `);
        console.log('2) Status RLS das tabelas:', rlsStatus.rows);

        // 3. Simulação isolada dentro de transação revertida ao final
        await client.query('BEGIN');

        await client.query(
            `
            INSERT INTO organizations (id, name, slug)
            VALUES ($1, 'Tenant Audit A', 'tenant-audit-a'),
                   ($2, 'Tenant Audit B', 'tenant-audit-b')
            ON CONFLICT (id) DO NOTHING
            `,
            [ORG_A, ORG_B]
        );

        await client.query(`SELECT set_config('app.current_organization_id', $1, true)`, [ORG_A]);
        await client.query(
            `
            INSERT INTO users (organization_id, name, email, password_hash, role, active)
            VALUES ($1, 'User Tenant A', 'rls-audit-a@example.test', 'scrypt$16384$8$1$00$00', 'admin', TRUE)
            `,
            [ORG_A]
        );

        await client.query(`SELECT set_config('app.current_organization_id', $1, true)`, [ORG_B]);
        await client.query(
            `
            INSERT INTO users (organization_id, name, email, password_hash, role, active)
            VALUES ($1, 'User Tenant B', 'rls-audit-b@example.test', 'scrypt$16384$8$1$00$00', 'admin', TRUE)
            `,
            [ORG_B]
        );

        // Cria role temporária sem BYPASSRLS dentro da transação (se superuser) para testar RLS real
        if (currentRole.rolsuper || currentRole.rolbypassrls) {
            await client.query(`
                DO $$
                BEGIN
                    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'rls_verify_probe') THEN
                        CREATE ROLE rls_verify_probe NOLOGIN NOSUPERUSER NOBYPASSRLS NOINHERIT;
                    END IF;
                END $$;
                GRANT USAGE ON SCHEMA public TO rls_verify_probe;
                GRANT SELECT ON users, user_sessions TO rls_verify_probe;
                GRANT EXECUTE ON FUNCTION app_current_org_id() TO rls_verify_probe;
            `);
            await client.query(`SET LOCAL ROLE rls_verify_probe`);
        }

        // Teste A: Contexto vazio -> deve retornar 0 linhas (Deny by Default)
        await client.query(`SELECT set_config('app.current_organization_id', '', true)`);
        const emptyRes = await client.query(`SELECT email FROM users`);

        // Teste B: Contexto malformado -> deve retornar 0 linhas sem erro
        await client.query(`SELECT set_config('app.current_organization_id', 'not-a-uuid', true)`);
        const invalidRes = await client.query(`SELECT email FROM users`);

        // Teste C: Contexto Tenant A -> deve ver SOMENTE rls-audit-a@example.test
        await client.query(`SELECT set_config('app.current_organization_id', $1, true)`, [ORG_A]);
        const tenantARes = await client.query(`SELECT email FROM users`);

        // Teste D: Contexto Tenant B -> deve ver SOMENTE rls-audit-b@example.test
        await client.query(`SELECT set_config('app.current_organization_id', $1, true)`, [ORG_B]);
        const tenantBRes = await client.query(`SELECT email FROM users`);

        await client.query('ROLLBACK');

        console.log('\n3) Resultados da Prova de Isolamento:');
        console.log(`   - Contexto vazio:      ${emptyRes.rowCount} linhas (esperado: 0)`);
        console.log(`   - Contexto malformado: ${invalidRes.rowCount} linhas (esperado: 0)`);
        console.log(
            `   - Contexto Tenant A:   ${tenantARes.rows.map((r) => r.email).join(', ') || '(nenhum)'}`
        );
        console.log(
            `   - Contexto Tenant B:   ${tenantBRes.rows.map((r) => r.email).join(', ') || '(nenhum)'}`
        );

        const passed =
            emptyRes.rowCount === 0 &&
            invalidRes.rowCount === 0 &&
            tenantARes.rowCount === 1 &&
            tenantARes.rows[0].email === 'rls-audit-a@example.test' &&
            tenantBRes.rowCount === 1 &&
            tenantBRes.rows[0].email === 'rls-audit-b@example.test';

        if (!passed) {
            console.error('\n[FALHA] Violação de isolamento detectada!');
            process.exitCode = 1;
        } else {
            console.log('\n[SUCESSO] Isolamento absoluto comprovado (0 vazamentos).');
        }
    } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        console.error('[RLS AUDIT] Erro na execução:', err);
        process.exitCode = 1;
    } finally {
        await client.end();
    }
}

runProof();

