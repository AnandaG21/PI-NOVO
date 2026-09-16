/** Aplica a estrutura de contas e vínculos de responsáveis sem apagar dados. */
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

async function migrate() {
  const pool = new Pool({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT, 10) || 5432,
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || 'escolamusical'
  });

  try {
    const sql = fs.readFileSync(path.join(__dirname, 'migrate-responsaveis.sql'), 'utf8');
    await pool.query(sql);
    console.log('Migração de responsáveis aplicada com sucesso.');
  } finally {
    await pool.end();
  }
}

migrate().catch((error) => {
  console.error('Erro ao aplicar migração de responsáveis:', error.message);
  process.exit(1);
});
