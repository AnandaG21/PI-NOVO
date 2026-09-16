/**
 * Cria o banco de dados e aplica o schema, sem inserir dados de exemplo.
 * Cadastre usuários e demais dados diretamente no PostgreSQL.
 * Executar: node scripts/seed.js
 */
require('dotenv').config();
const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

async function setup() {
  const dbName = process.env.DB_NAME || 'escolamusical';
  const connectionOptions = {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT, 10) || 5432,
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD,
  };
  const adminPool = new Pool({ ...connectionOptions, database: 'postgres' });

  try {
    const { rows } = await adminPool.query(
      'SELECT 1 FROM pg_database WHERE datname = $1',
      [dbName]
    );

    if (rows.length === 0) {
      await adminPool.query(`CREATE DATABASE "${dbName}" ENCODING 'UTF8'`);
      console.log(`Banco "${dbName}" criado.`);
    } else {
      console.log(`Banco "${dbName}" já existe.`);
    }
  } finally {
    await adminPool.end();
  }

  const appPool = new Pool({ ...connectionOptions, database: dbName });
  try {
    const schemaSQL = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
    await appPool.query(schemaSQL);
    console.log('Schema aplicado sem cadastrar usuários ou dados de exemplo.');
    console.log('Cadastre os usuários diretamente na tabela usuarios via SQL.');
  } finally {
    await appPool.end();
  }
}

setup().catch(error => {
  console.error('Erro durante o setup:', error.message);
  process.exit(1);
});
