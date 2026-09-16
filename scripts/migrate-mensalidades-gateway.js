/**
 * Migration: adiciona coluna gateway_ref em mensalidades
 * Execute: node scripts/migrate-mensalidades-gateway.js
 */
require('dotenv').config();
const db = require('../utils/db');

async function migrate() {
  try {
    await db.query(`
      ALTER TABLE mensalidades ADD COLUMN IF NOT EXISTS gateway_ref VARCHAR(100)
    `);
    console.log('✅ Coluna gateway_ref adicionada com sucesso.');
    process.exit(0);
  } catch (err) {
    console.error('❌ Erro na migration:', err.message);
    process.exit(1);
  }
}

migrate();
