const db = require('../utils/db');

class Material {
  static async create(data) {
    const { nome, tipo, descricao, quantidade = 0, quantidade_minima = 1, valor_unitario, status = 'ativo' } = data;
    const sql = `
      INSERT INTO materiais (nome, tipo, descricao, quantidade, quantidade_minima, valor_unitario, status)
      VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id
    `;
    const [rows] = await db.query(sql, [nome, tipo||null, descricao||null,
      quantidade, quantidade_minima, valor_unitario||null, status]);
    return { ...data, id: rows[0].id };
  }

  static async findAll(options = {}) {
    let sql = 'SELECT * FROM materiais';
    const params = [];
    const conds = [];
    if (options.where) {
      for (const [k, v] of Object.entries(options.where)) {
        params.push(v); conds.push(`${k} = $${params.length}`);
      }
      if (conds.length) sql += ' WHERE ' + conds.join(' AND ');
    }
    sql += ' ORDER BY nome';
    const [rows] = await db.query(sql, params);
    return rows;
  }

  static async findByPk(id) {
    const [rows] = await db.query('SELECT * FROM materiais WHERE id = $1', [id]);
    return rows[0] || null;
  }

  static async update(data, options) {
    const allowed = ['nome','tipo','descricao','quantidade','quantidade_minima','valor_unitario','status'];
    const fields = []; const params = [];
    for (const k of allowed) {
      if (data[k] !== undefined) { params.push(data[k]); fields.push(`${k} = $${params.length}`); }
    }
    if (!fields.length) return [0];
    params.push(options.where.id);
    const [, meta] = await db.query(
      `UPDATE materiais SET ${fields.join(', ')}, updated_at = NOW() WHERE id = $${params.length}`, params);
    return [meta.rowCount];
  }

  static async destroy(options) {
    const [, meta] = await db.query('DELETE FROM materiais WHERE id = $1', [options.where.id]);
    return meta.rowCount > 0;
  }
}

Material.modelName = 'Material';
module.exports = Material;
