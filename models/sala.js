const db = require('../utils/db');

class Sala {
  static async create(data) {
    const { nome, capacidade, descricao, status = 'ativa' } = data;
    const [rows] = await db.query(
      `INSERT INTO salas (nome, capacidade, descricao, status) VALUES ($1,$2,$3,$4) RETURNING id`,
      [nome, capacidade||null, descricao||null, status]);
    return { ...data, id: rows[0].id };
  }

  static async findAll(options = {}) {
    let sql = 'SELECT * FROM salas';
    const params = [];
    const conditions = [];
    if (options.where) {
      for (const [k, v] of Object.entries(options.where)) {
        params.push(v); conditions.push(`${k} = $${params.length}`);
      }
      if (conditions.length) sql += ' WHERE ' + conditions.join(' AND ');
    }
    sql += ' ORDER BY nome';
    const [rows] = await db.query(sql, params);
    return rows;
  }

  static async findByPk(id) {
    const [rows] = await db.query('SELECT * FROM salas WHERE id = $1', [id]);
    return rows[0] || null;
  }

  static async update(data, options) {
    const allowed = ['nome','capacidade','descricao','status'];
    const fields = []; const params = [];
    for (const k of allowed) {
      if (data[k] !== undefined) { params.push(data[k]); fields.push(`${k} = $${params.length}`); }
    }
    if (!fields.length) return [0];
    params.push(options.where.id);
    const [, meta] = await db.query(`UPDATE salas SET ${fields.join(', ')} WHERE id = $${params.length}`, params);
    return [meta.rowCount];
  }

  static async destroy(options) {
    const [, meta] = await db.query('DELETE FROM salas WHERE id = $1', [options.where.id]);
    return meta.rowCount > 0;
  }
}

Sala.modelName = 'Sala';
module.exports = Sala;
