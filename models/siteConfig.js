const db = require('../utils/db');

let initPromise = null;

class SiteConfig {
  /**
   * Garante que a tabela site_config exista e insere valores padrão (executa apenas uma vez por instância).
   */
  static async init() {
    if (!initPromise) {
      initPromise = SiteConfig._runInit().catch((err) => {
        initPromise = null;
        console.error('SiteConfig.init erro (não-fatal):', err.message);
      });
    }
    return initPromise;
  }

  static async _runInit() {
      await db.pool.query(`
        CREATE TABLE IF NOT EXISTS site_config (
          chave VARCHAR(100) PRIMARY KEY,
          valor TEXT NOT NULL DEFAULT '',
          updated_at TIMESTAMPTZ DEFAULT NOW()
        )
      `);

      // Valores padrão (só insere se não existir)
      const defaults = {
        nome_escola:        'SEM — Escola de Música',
        slogan:             'Sua música começa aqui',
        descricao_hero:     'Aprenda, pratique e descubra o seu talento com professores apaixonados por música.',
        logo_url:           '/assets/img/Escola Musical.png',
        hero_img:           '/assets/img/pexels-elii-6333886.jpg',
        sobre_titulo:       'Despertando talentos, transformando vidas.',
        sobre_citacao:      '"A música desenvolve técnica, criatividade, disciplina e confiança para a vida."',
        sobre_item1:        'Cursos para todas as idades e níveis.',
        sobre_item2:        'Professores experientes e acompanhamento próximo.',
        sobre_item3:        'Um ambiente acolhedor para aprender e criar.',
        sobre_img:          '/assets/img/fotomeio.png',
        endereco:           'Avenida da Saudade, 572',
        cidade:             'Presidente Prudente, SP',
        telefone:           '(18) 3272-2754',
        email:              '',
        whatsapp:           '',
        facebook_url:       '',
        instagram_url:      '',
        linkedin_url:       '',
        rodape_texto:       'Aprenda música do seu jeito.',
        rodape_subtexto:    'Agende uma aula experimental.',
      };

      for (const [chave, valor] of Object.entries(defaults)) {
        await db.pool.query(
          `INSERT INTO site_config (chave, valor) VALUES ($1, $2) ON CONFLICT (chave) DO NOTHING`,
          [chave, valor]
        );
      }
  }

  /**
   * Retorna todas as configurações como um objeto { chave: valor }.
   */
  static async getAll() {
    try {
      await SiteConfig.init();
      const [rows] = await db.query('SELECT chave, valor FROM site_config ORDER BY chave');
      const config = {};
      rows.forEach(r => config[r.chave] = r.valor);
      return config;
    } catch (err) {
      console.error('SiteConfig.getAll erro:', err.message);
      return {};
    }
  }

  /**
   * Atualiza uma configuração.
   */
  static async set(chave, valor) {
    await db.query(
      `INSERT INTO site_config (chave, valor, updated_at) VALUES ($1, $2, NOW())
       ON CONFLICT (chave) DO UPDATE SET valor = $2, updated_at = NOW()`,
      [chave, valor]
    );
  }

  /**
   * Atualiza várias configurações de uma vez.
   */
  static async setMany(obj) {
    await SiteConfig.init();
    for (const [chave, valor] of Object.entries(obj)) {
      if (valor !== undefined && valor !== null) {
        await SiteConfig.set(chave, valor);
      }
    }
  }
}

module.exports = SiteConfig;
