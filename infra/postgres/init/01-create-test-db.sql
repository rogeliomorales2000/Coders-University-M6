-- Banco isolado para os testes e2e (DATABASE_URL_E2E).
-- Idempotente para permitir reexecução manual do script de init.
SELECT 'CREATE DATABASE agents_test'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'agents_test')\gexec
