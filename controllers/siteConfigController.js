const SiteConfig = require('../models/siteConfig');

const FILE_FIELD_MAP = {
  logo: 'logo_url',
  logo_sistema: 'logo_sistema_url',
  hero_img: 'hero_img',
  sobre_img: 'sobre_img',
  curso1_img: 'curso1_img',
  curso2_img: 'curso2_img',
  curso3_img: 'curso3_img',
  prof1_img: 'prof1_img',
  prof2_img: 'prof2_img',
  prof3_img: 'prof3_img',
  evento1_img: 'evento1_img',
  evento2_img: 'evento2_img',
  evento3_img: 'evento3_img',
  evento4_img: 'evento4_img',
};

const siteConfigController = {

  // GET /dashboard/site — exibe formulário visual de edição
  edit: async (req, res, next) => {
    try {
      const config = await SiteConfig.getAll();
      res.render('dashboard/site-config', {
        title: 'Personalizar Site — SEM',
        config
      });
    } catch (err) {
      next(err);
    }
  },

  // POST /dashboard/site — salva alterações
  save: async (req, res, next) => {
    try {
      const updates = {};

      // Aceita qualquer campo de texto definido no modelo
      for (const chave of Object.keys(SiteConfig.DEFAULTS)) {
        if (req.body[chave] !== undefined) {
          updates[chave] = String(req.body[chave]).trim();
        }
      }

      // Tratar uploads de imagem (armazena como Data URL no banco para compatibilidade com Vercel/serverless)
      const toDataUrl = (file) => `data:${file.mimetype};base64,${file.buffer.toString('base64')}`;
      if (Array.isArray(req.files)) {
        req.files.forEach((file) => {
          const targetKey = FILE_FIELD_MAP[file.fieldname];
          if (targetKey) {
            updates[targetKey] = toDataUrl(file);
          }
        });
      }

      await SiteConfig.setMany(updates);

      req.session.success = 'Configurações do site atualizadas com sucesso!';
      res.redirect('/dashboard/site');
    } catch (err) {
      next(err);
    }
  }
};

module.exports = siteConfigController;
