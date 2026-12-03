require('dotenv').config({ path: '.env.local' });
const { Client } = require('pg');

const client = new Client({
    connectionString: process.env.DATABASE_URL,
});

const MOCK_ORG_ID = '00000000-0000-0000-0000-000000000000';

async function migrate() {
    try {
        await client.connect();
        console.log('Connected to database.');

        await client.query(`
            ALTER TABLE organizations 
            ADD COLUMN IF NOT EXISTS twint_enabled BOOLEAN DEFAULT true,
            ADD COLUMN IF NOT EXISTS twint_phone VARCHAR(50) DEFAULT '+41 77 966 12 85',
            ADD COLUMN IF NOT EXISTS twint_qr_url TEXT DEFAULT '',
            ADD COLUMN IF NOT EXISTS card_enabled BOOLEAN DEFAULT true,
            ADD COLUMN IF NOT EXISTS cash_enabled BOOLEAN DEFAULT true;
        `);
        console.log('Payment columns added successfully.');

        await client.query(`
            UPDATE organizations 
            SET twint_enabled = COALESCE(twint_enabled, true),
                twint_phone = COALESCE(twint_phone, '+41 77 966 12 85'),
                card_enabled = COALESCE(card_enabled, true),
                cash_enabled = COALESCE(cash_enabled, true)
            WHERE id = $1;
        `, [MOCK_ORG_ID]);

        console.log('Payment defaults initialized.');
    } catch (err) {
        console.error('Migration Error:', err);
    } finally {
        await client.end();
    }
}

migrate();

