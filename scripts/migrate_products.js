require('dotenv').config({ path: '.env.local' });
const { Client } = require('pg');

const client = new Client({
    connectionString: process.env.DATABASE_URL,
});

async function migrate() {
    try {
        await client.connect();
        console.log('Conectado ao banco de dados para migração.');

        // Add image_url column if it doesn't exist
        await client.query(`
            DO $$
            BEGIN
                IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'products' AND column_name = 'image_url') THEN
                    ALTER TABLE products ADD COLUMN image_url VARCHAR(500);
                    RAISE NOTICE 'Added image_url column';
                END IF;
            END $$;
        `);

        // Add category column if it doesn't exist
        await client.query(`
            DO $$
            BEGIN
                IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'products' AND column_name = 'category') THEN
                    ALTER TABLE products ADD COLUMN category VARCHAR(50);
                    RAISE NOTICE 'Added category column';
                END IF;
            END $$;
        `);

        console.log('Migração concluída com sucesso.');

    } catch (err) {
        console.error('Erro na migração:', err);
    } finally {
        await client.end();
    }
}

migrate();
