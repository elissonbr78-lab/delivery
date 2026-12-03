require('dotenv').config({ path: '.env.local' });
const { Client } = require('pg');

const client = new Client({
    connectionString: process.env.DATABASE_URL,
});

const DEFAULT_CATEGORIES = [
    { id: 'Sandwichs', name: 'Sandwichs', icon: 'Utensils' },
    { id: 'Pizzas', name: 'Pizzas', icon: 'Pizza' },
    { id: 'Boissons', name: 'Boissons', icon: 'Beer' },
    { id: 'Desserts', name: 'Desserts', icon: 'IceCream' }
];

const MOCK_ORG_ID = '00000000-0000-0000-0000-000000000000';

async function migrate() {
    try {
        await client.connect();
        console.log('Migration: Connected to database.');

        // 1. Create Table
        await client.query(`
            CREATE TABLE IF NOT EXISTS categories (
                id VARCHAR(100) PRIMARY KEY, -- Using String ID to match current logic (e.g. 'Sandwichs')
                organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
                name VARCHAR(255) NOT NULL,
                icon VARCHAR(50) NOT NULL, -- Logical name of the icon (e.g. 'Utensils')
                created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
            );
        `);
        console.log('Migration: Table "categories" created/verified.');

        // 2. Make products.category a Foreign Key (Optional, but good for integrity)
        // Note: We won't enforce FK strictly yet to avoid breaking existing data immediately if mismatch,
        // but we will seed the categories that match existing products.

        // 3. Seed Default Categories
        for (const cat of DEFAULT_CATEGORIES) {
            await client.query(`
                INSERT INTO categories (id, organization_id, name, icon)
                VALUES ($1, $2, $3, $4)
                ON CONFLICT (id) DO UPDATE SET name = $3, icon = $4;
            `, [cat.id, MOCK_ORG_ID, cat.name, cat.icon]);
            console.log(`Migration: Category upserted - ${cat.name}`);
        }

        console.log('Migration: Categories migration completed.');

    } catch (err) {
        console.error('Migration Error:', err);
    } finally {
        await client.end();
    }
}

migrate();
