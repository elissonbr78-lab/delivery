require('dotenv').config({ path: '.env.local' });
const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const ORG_ID = '00000000-0000-0000-0000-000000000000';

async function run() {
  try {
    // Update Organization for Geneva
    await pool.query(`
      UPDATE organizations 
      SET name = $1, display_name = $2, slug = $3, whatsapp = $4
      WHERE id = $5
    `, ["Barbacoa Genève", "Barbacoa Genève", "barbacoa-geneve", "41779661285", ORG_ID]);

    // Categories in French
    const categories = [
      { id: "Grillades & Rodizio", name: "Grillades & Rodízio", icon: "Flame" },
      { id: "Burgers Barbacoa", name: "Burgers Barbacoa", icon: "Utensils" },
      { id: "Accompagnements", name: "Accompagnements", icon: "Apple" },
      { id: "Boissons", name: "Boissons", icon: "Beer" },
      { id: "Desserts", name: "Desserts", icon: "IceCream" }
    ];

    for (const c of categories) {
      await pool.query(`
        INSERT INTO categories (id, organization_id, name, icon)
        VALUES ($1, $2, $3, $4)
        ON CONFLICT (id) DO UPDATE SET name = $3, icon = $4;
      `, [c.id, ORG_ID, c.name, c.icon]);
    }

    // Authentic Geneva items in CHF
    const menuItems = [
      // Grillades
      {
        name: "Assiette Picanha Nobre",
        description: "Aiguillette de rumsteck brésilienne grillée à la perfection, servie avec riz, haricots noirs (feijão), farofa et frites fraîches.",
        price: 36.00,
        category: "Grillades & Rodizio",
        image_url: "https://images.unsplash.com/photo-1558030006-450675393462?w=800&q=80",
        active: true
      },
      {
        name: "Picanha à l'Ail Spéciale",
        description: "Picanha grillée parfumée à l'ail doré et beurre doux, tendre et juteuse, avec accompagnements traditionnels.",
        price: 38.00,
        category: "Grillades & Rodizio",
        image_url: "https://images.unsplash.com/photo-1544025162-d76694265947?w=800&q=80",
        active: true
      },
      {
        name: "Mix-Grill Barbacoa",
        description: "Sélection du chef : Picanha, saucisse brésilienne, travers de porc et filet de dinde enrobé de bacon, avec buffet garni.",
        price: 42.00,
        category: "Grillades & Rodizio",
        image_url: "https://images.unsplash.com/photo-1529193591184-b1d58069ecdd?w=800&q=80",
        active: true
      },
      {
        name: "Maminha Gratinée au Fromage",
        description: "Aiguillette baronne fondante et dorée avec fromage affiné, cuite lentement au grill.",
        price: 34.00,
        category: "Grillades & Rodizio",
        image_url: "https://images.unsplash.com/photo-1544025162-d76694265947?w=800&q=80",
        active: true
      },

      // Burgers
      {
        name: "Honey Barbacoa Burger",
        description: "Steak de bœuf 180g, sauce miel & moutarde à l'ancienne maison, cheddar fondu, bacon fumé croustillant et oignons caramélisés.",
        price: 24.50,
        category: "Burgers Barbacoa",
        image_url: "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=800&q=80",
        active: true
      },
      {
        name: "Show Brésil Burger",
        description: "Le burger signature brésilien : steak de bœuf 180g, œuf au plat, tranches de bacon, maïs doux, mozzarella et mayonnaise verte aux herbes.",
        price: 25.00,
        category: "Burgers Barbacoa",
        image_url: "https://images.unsplash.com/photo-1550547660-d9450f859349?w=800&q=80",
        active: true
      },
      {
        name: "Gorgon Burger",
        description: "Steak de bœuf sélectionné, généreuse crème de gorgonzola AOP, roquette fraîche et confit d'oignons rouges.",
        price: 26.00,
        category: "Burgers Barbacoa",
        image_url: "https://images.unsplash.com/photo-1586190848861-99aa4a171e90?w=800&q=80",
        active: true
      },

      // Accompagnements
      {
        name: "Manioc Frit Croustillant (Mandioca)",
        description: "Morceaux de racine de manioc froids et croustillants dorés minute, servis avec mayonnaise maison.",
        price: 8.50,
        category: "Accompagnements",
        image_url: "https://images.unsplash.com/photo-1505253716362-afaea1d3d1af?w=800&q=80",
        active: true
      },
      {
        name: "Feijoada Portion Individuelle",
        description: "Mijoté traditionnel d'haricots noirs aux viandes fumées, farofa dorée et tranches d'orange.",
        price: 14.00,
        category: "Accompagnements",
        image_url: "https://images.unsplash.com/photo-1547592180-85f173990554?w=800&q=80",
        active: true
      },

      // Boissons
      {
        name: "Guaraná Antarctica (33cl)",
        description: "La boisson pétillante emblématique du Brésil aux baies d'Amazonie.",
        price: 5.00,
        category: "Boissons",
        image_url: "https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=800&q=80",
        active: true
      },
      {
        name: "Caipirinha Maison au Citron Vert",
        description: "Cachaça brésilienne artisanale, citrons verts frais écrasés et sucre de canne.",
        price: 14.00,
        category: "Boissons",
        image_url: "https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?w=800&q=80",
        active: true
      },

      // Desserts
      {
        name: "Pudim de Leite Condensado",
        description: "Le flan caramélisé onctueux brésilien traditionnel au lait concentré.",
        price: 9.50,
        category: "Desserts",
        image_url: "https://images.unsplash.com/photo-1593160914972-2dbe7646da49?w=800&q=80",
        active: true
      },
      {
        name: "Mousse de Maracujá",
        description: "Mousse légère et aérienne au fruit de la passion frais, touche acidulée.",
        price: 9.50,
        category: "Desserts",
        image_url: "https://images.unsplash.com/photo-1551024709-8f23befc6f87?w=800&q=80",
        active: true
      }
    ];

    for (const item of menuItems) {
      const existing = await pool.query("SELECT id FROM products WHERE name = $1", [item.name]);
      if (existing.rows.length === 0) {
        await pool.query(`
          INSERT INTO products (organization_id, name, description, price, category, image_url, active)
          VALUES ($1, $2, $3, $4, $5, $6, $7)
        `, [ORG_ID, item.name, item.description, item.price, item.category, item.image_url, item.active]);
        console.log("Added Geneva item:", item.name);
      } else {
        await pool.query(`
          UPDATE products 
          SET description = $2, price = $3, category = $4, image_url = $5, active = $6
          WHERE id = $1
        `, [existing.rows[0].id, item.description, item.price, item.category, item.image_url, item.active]);
        console.log("Updated Geneva item:", item.name);
      }
    }

    // Set other old items to inactive
    await pool.query(`
      UPDATE products 
      SET active = false 
      WHERE category NOT IN ('Grillades & Rodizio', 'Burgers Barbacoa', 'Accompagnements', 'Boissons', 'Desserts')
    `);

    console.log("Barbacoa Genève configuration successfully applied!");
  } catch (err) {
    console.error("Migration error:", err);
  } finally {
    await pool.end();
  }
}

run();

