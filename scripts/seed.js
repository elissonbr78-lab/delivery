require('dotenv').config({ path: '.env.local' });
const { Client } = require('pg');

const client = new Client({
    connectionString: process.env.DATABASE_URL,
});

const MOCK_ORG_ID = '00000000-0000-0000-0000-000000000000';

const PRODUCTS = [
    // Sandwichs
    {
        name: 'Burger Fait Main',
        description: 'Pain brioché, steak de 180g, cheddar, bacon croustillant et mayonnaise maison.',
        price: 32.90,
        category: 'Sandwichs',
        image_url: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=800&q=80',
        active: true
    },
    {
        name: 'Cheeseburger Classique',
        description: 'Pain traditionnel, viande 150g et beaucoup de fromage.',
        price: 25.00,
        category: 'Sandwichs',
        image_url: 'https://images.unsplash.com/photo-1550547660-d9450f859349?w=800&q=80',
        active: true
    },
    // Pizzas
    {
        name: 'Pizza Margherita',
        description: 'Sauce tomate, mozzarella de bufflonne et basilic frais.',
        price: 45.00,
        category: 'Pizzas',
        image_url: 'https://images.unsplash.com/photo-1574071318500-bfc17637841c?w=800&q=80',
        active: true
    },
    {
        name: 'Pizza Calabresa',
        description: 'Mozzarella, saucisse calabresa en tranches et oignons rouges.',
        price: 42.00,
        category: 'Pizzas',
        image_url: 'https://images.unsplash.com/photo-1628840042765-356cda07504e?w=800&q=80',
        active: true
    },
    // Boissons
    {
        name: 'Coca-Cola Canette',
        description: '350ml',
        price: 6.00,
        category: 'Boissons',
        image_url: 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=800&q=80',
        active: true
    },
    {
        name: 'Jus d\'Orange',
        description: 'Naturel, 500ml',
        price: 12.00,
        category: 'Boissons',
        image_url: 'https://images.unsplash.com/photo-1613478223719-2ab802602423?w=800&q=80',
        active: true
    },
    // Desserts
    {
        name: 'Flan au Caramel',
        description: 'Traditionnel, texture lisse.',
        price: 15.00,
        category: 'Desserts',
        image_url: 'https://images.unsplash.com/photo-1593160914972-2dbe7646da49?w=800&q=80',
        active: true
    },
    {
        name: 'Brownie avec Glace',
        description: 'Brownie au chocolat mi-amer avec boule de glace vanille.',
        price: 22.00,
        category: 'Desserts',
        image_url: 'https://images.unsplash.com/photo-1564355808539-22fda35bed7e?w=800&q=80',
        active: true
    }
];

async function seed() {
    try {
        await client.connect();
        console.log('Seed: Conectado ao banco de dados.');

        // Upsert organization
        const upsertOrg = `
            INSERT INTO organizations (id, name, slug)
            VALUES ($1, 'Fait Main Delivery', 'fait-main')
            ON CONFLICT (id) DO UPDATE SET name = 'Fait Main Delivery', slug = 'fait-main';
        `;
        await client.query(upsertOrg, [MOCK_ORG_ID]);
        console.log('Seed: Organização Fait Main verificada.');

        // Clear existing products for this org to ensure clean state (optional, but safer for dev)
        // await client.query('DELETE FROM products WHERE organization_id = $1', [MOCK_ORG_ID]);

        // Insert Products
        for (const p of PRODUCTS) {
            const insertProduct = `
                INSERT INTO products (organization_id, name, description, price, category, image_url, active)
                VALUES ($1, $2, $3, $4, $5, $6, $7)
                ON CONFLICT (id) DO NOTHING; -- In a real scenario we might want to update
            `;
            // Using a simple check to avoid duplicates based on name if we don't have IDs
            const check = await client.query('SELECT id FROM products WHERE organization_id = $1 AND name = $2', [MOCK_ORG_ID, p.name]);

            if (check.rows.length === 0) {
                await client.query(insertProduct, [MOCK_ORG_ID, p.name, p.description, p.price, p.category, p.image_url, p.active]);
                console.log(`Seed: Produto inserido - ${p.name}`);
            } else {
                // Update existing
                await client.query(`
                    UPDATE products SET 
                        description = $3, price = $4, category = $5, image_url = $6, active = $7
                    WHERE organization_id = $1 AND name = $2
                 `, [MOCK_ORG_ID, p.name, p.description, p.price, p.category, p.image_url, p.active]);
                console.log(`Seed: Produto atualizado - ${p.name}`);
            }
        }

        console.log('Seed: Data Fait Main concluída com sucesso.');

    } catch (err) {
        console.error('Erro no seed:', err);
    } finally {
        await client.end();
    }
}

seed();
