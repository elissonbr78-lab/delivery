require('dotenv').config({ path: '.env.local' });
const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const ORG_ID = '00000000-0000-0000-0000-000000000000';

const sampleOrders = [
  {
    total: 84.00,
    status: 'pending',
    items: {
      items: [
        { id: '1', name: 'Assiette Picanha Nobre', price: 36.00, quantity: 2 },
        { id: '4', name: 'Guaraná Antarctica', price: 6.00, quantity: 2 }
      ],
      customer: {
        name: 'Marc Fontana',
        phone: '+41 79 342 18 20',
        deliveryType: 'delivery',
        address: 'Rue du Rhône 42, 1204 Genève',
        paymentMethod: 'TWINT',
        notes: 'Cuisson saignante svp, sonner à Fontana 3ème étage'
      }
    }
  },
  {
    total: 58.00,
    status: 'pending',
    items: {
      items: [
        { id: '2', name: 'Burger Barbacoa Smash Double', price: 24.00, quantity: 2 },
        { id: '3', name: 'Frites Fraîches Maison', price: 8.00, quantity: 1 },
        { id: '5', name: 'Bière Stella Artois 33cl', price: 6.00, quantity: 1 }
      ],
      customer: {
        name: 'Sophie Müller',
        phone: '+41 78 812 45 90',
        deliveryType: 'pickup',
        address: '',
        paymentMethod: 'Carte bancaire (à la livraison)',
        notes: 'Sans sauce piquante sur les frites'
      }
    }
  },
  {
    total: 42.00,
    status: 'ready',
    items: {
      items: [
        { id: '6', name: 'Mix-Grill Barbacoa', price: 42.00, quantity: 1 }
      ],
      customer: {
        name: 'Alexandre Rochat',
        phone: '+41 77 654 11 09',
        deliveryType: 'delivery',
        address: 'Route de Malagnou 18, 1208 Genève',
        paymentMethod: 'TWINT',
        notes: 'Bien grillé avec supplément farofa'
      }
    }
  },
  {
    total: 110.00,
    status: 'completed',
    items: {
      items: [
        { id: '7', name: 'Picanha à l\'Ail Spéciale', price: 38.00, quantity: 2 },
        { id: '8', name: 'Manioc Frit Croustillant (Mandioca)', price: 14.00, quantity: 1 },
        { id: '9', name: 'Pudim de Leite Brésilien', price: 10.00, quantity: 2 }
      ],
      customer: {
        name: 'Laurent Dubois',
        phone: '+41 76 502 98 33',
        deliveryType: 'delivery',
        address: 'Avenue de Champel 25, 1206 Genève',
        paymentMethod: 'TWINT',
        notes: 'Commande corporate'
      }
    }
  }
];

async function seed() {
  try {
    for (const order of sampleOrders) {
      await pool.query(`
        INSERT INTO orders (organization_id, items, total, status, created_at, updated_at)
        VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      `, [ORG_ID, JSON.stringify(order.items), order.total, order.status]);
    }
    console.log('Demo orders seeded successfully!');
  } catch (err) {
    console.error('Seed error:', err);
  } finally {
    pool.end();
  }
}

seed();

