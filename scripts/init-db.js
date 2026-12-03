require('dotenv').config({ path: '.env.local' });
const { Client } = require('pg');
const fs = require('fs');
const path = require('path');

const client = new Client({
    connectionString: process.env.DATABASE_URL,
});

async function initDb() {
    try {
        await client.connect();
        console.log('Conectado ao banco de dados.');

        const schemaPath = path.join(__dirname, '../database/schema.sql');
        const schemaSql = fs.readFileSync(schemaPath, 'utf8');

        console.log('Aplicando schema...');
        await client.query(schemaSql);
        console.log('Schema aplicado com sucesso!');

    } catch (err) {
        console.error('Erro ao aplicar schema:', err);
    } finally {
        await client.end();
    }
}

initDb();
