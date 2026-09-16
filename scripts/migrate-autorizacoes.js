/** Adiciona as autorizações da matrícula sem apagar dados existentes. */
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
    await pool.query(fs.readFileSync(path.join(__dirname, 'migrate-autorizacoes.sql'), 'utf8'));
    console.log('Migração de autorizações aplicada com sucesso.');
  } finally {
    await pool.end();
  }
}

migrate().catch(error => {
  console.error('Erro ao migrar autorizações:', error.message);
  process.exit(1);
});
