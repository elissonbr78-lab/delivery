require('dotenv').config({ path: '.env.local' });
const { Client } = require('pg');

const client = new Client({
    connectionString: process.env.DATABASE_URL,
});

const MOCK_ORG_ID = '00000000-0000-0000-0000-000000000000';

async function migrate() {
    try {
        await client.connect();
        console.log('Migration: Connected to database.');

        // 1. Add Columns if they don't exist
        await client.query(`
            ALTER TABLE organizations 
            ADD COLUMN IF NOT EXISTS whatsapp VARCHAR(50),
            ADD COLUMN IF NOT EXISTS display_name VARCHAR(255);
        `);
        console.log('Migration: Columns added/verified.');

        // 2. Seed Default Settings
        await client.query(`
            UPDATE organizations 
            SET whatsapp = COALESCE(whatsapp, '5511999999999'),
                display_name = COALESCE(display_name, 'Fait Main')
            WHERE id = $1;
        `, [MOCK_ORG_ID]);

        console.log('Migration: Default settings seeded.');

    } catch (err) {
        console.error('Migration Error:', err);
    } finally {
        await client.end();
    }
}

migrate();
