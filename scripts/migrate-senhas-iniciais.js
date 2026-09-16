/** Adiciona a marca de troca obrigatória de senha sem apagar dados. */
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
    const sql = fs.readFileSync(path.join(__dirname, 'migrate-senhas-iniciais.sql'), 'utf8');
    await pool.query(sql);
    console.log('Migração de senhas iniciais aplicada com sucesso.');
  } finally {
    await pool.end();
  }
}

migrate().catch(error => {
  console.error('Erro ao migrar senhas iniciais:', error.message);
  process.exit(1);
});
