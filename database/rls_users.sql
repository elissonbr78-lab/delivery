-- ============================================================================
-- PostgreSQL Row Level Security (RLS) & Hardening — users & user_sessions
-- Princípio: Deny by Default + FORCE ROW LEVEL SECURITY + Segregação de Papéis
-- ============================================================================

-- 1. Função segura de leitura de contexto (resiste a nulos, strings vazias e UUIDs malformados)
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

-- 2. Ativar e FORÇAR RLS em users (impede bypass até mesmo pelo Owner da tabela)
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE users FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS users_tenant_isolation ON users;
CREATE POLICY users_tenant_isolation ON users
    USING (organization_id = app_current_org_id())
    WITH CHECK (organization_id = app_current_org_id());

-- 3. Ativar e FORÇAR RLS em user_sessions
ALTER TABLE user_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_sessions FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS user_sessions_tenant_isolation ON user_sessions;
CREATE POLICY user_sessions_tenant_isolation ON user_sessions
    USING (organization_id = app_current_org_id())
    WITH CHECK (organization_id = app_current_org_id());

-- ============================================================================
-- 4. RECOMENDAÇÃO DE PRODUÇÃO (Segregação de Papéis - Executar como Superuser)
-- Superusuários (ex.: role `postgres`) ignoram RLS por definição do PostgreSQL.
-- Crie um usuário dedicado da aplicação com NOBYPASSRLS e menor privilégio:
-- ============================================================================
/*
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_delivery_user') THEN
        CREATE ROLE app_delivery_user LOGIN PASSWORD 'SUBSTITUA_POR_SENHA_FORTE'
            NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;
    END IF;
END $$;

REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO app_delivery_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
    organizations, users, user_sessions, products, categories, orders, stock_movements, clients, deals
    TO app_delivery_user;
GRANT EXECUTE ON FUNCTION app_current_org_id() TO app_delivery_user;
*/

-- ============================================================================
-- 5. AUDITORIA DE BYPASS (Diagnóstico rápido)
-- Verifique que o usuário da aplicação NÃO tem rolsuper nem rolbypassrls:
-- ============================================================================
-- SELECT rolname, rolsuper, rolbypassrls, rolinherit FROM pg_roles WHERE rolname = current_user;
-- SELECT relname, relrowsecurity, relforcerowsecurity FROM pg_class WHERE relname IN ('users', 'user_sessions');

