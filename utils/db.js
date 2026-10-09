const { Pool } = require('pg');
require('dotenv').config();

const poolConfig = process.env.DATABASE_URL 
  ? { 
      connectionString: process.env.DATABASE_URL,
      ssl: { rejectUnauthorized: false }
    }
  : {
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT) || 5432,
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME || 'escolamusical',
    };

const pool = new Pool({
  ...poolConfig,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

pool.on('error', (err) => {
  console.error('Erro inesperado no pool de conexões PostgreSQL', err);
});

const db = {
  /**
   * Executa uma query SQL.
   * Retorna [rows, { rowCount }] para manter compatibilidade com o padrão do projeto.
   */
  query: async (sql, params = []) => {
    try {
      const result = await pool.query(sql, params);
      return [result.rows, { rowCount: result.rowCount }];
    } catch (error) {
      console.error('Erro na query SQL:', error.message);
      console.error('SQL:', sql);
      console.error('Params:', params);
      throw error;
    }
  },

  pool,

  // Testa a conexão com o banco e garante colunas necessárias
  testConnection: async () => {
    try {
      const [rows] = await db.query('SELECT NOW() as now');
      console.log('✅ Conexão com PostgreSQL estabelecida:', rows[0].now);

      // Garante colunas de integração financeira na tabela mensalidades
      try {
        await pool.query(`
          ALTER TABLE mensalidades ADD COLUMN IF NOT EXISTS gateway_ref VARCHAR(255);
          ALTER TABLE mensalidades ADD COLUMN IF NOT EXISTS payment_url TEXT;
          ALTER TABLE mensalidades ADD COLUMN IF NOT EXISTS pix_copia_cola TEXT;
          ALTER TABLE mensalidades ADD COLUMN IF NOT EXISTS pix_qrcode_base64 TEXT;
        `);
      } catch (colErr) {
        // Silencioso se não tiver permissão de ALTER TABLE
      }

      // Garante colunas de reset de senha na tabela usuarios
      try {
        await pool.query(`
          ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS reset_token VARCHAR(255);
          ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS reset_token_expira TIMESTAMPTZ;
        `);
      } catch (colErr) {
        // Silencioso se não tiver permissão de ALTER TABLE
      }

      return true;
    } catch (error) {
      console.error('❌ Falha ao conectar ao PostgreSQL:', error.message);
      return false;
    }
  }
};

module.exports = db;
