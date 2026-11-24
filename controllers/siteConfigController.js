const SiteConfig = require('../models/siteConfig');

const siteConfigController = {

  // GET /dashboard/site — exibe formulário de edição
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
      const campos = [
        'nome_escola', 'slogan', 'descricao_hero',
        'sobre_titulo', 'sobre_citacao', 'sobre_item1', 'sobre_item2', 'sobre_item3',
        'endereco', 'cidade', 'telefone', 'email', 'whatsapp',
        'facebook_url', 'instagram_url', 'linkedin_url',
        'rodape_texto', 'rodape_subtexto'
      ];

      const updates = {};
      campos.forEach(c => {
        if (req.body[c] !== undefined) updates[c] = req.body[c].trim();
      });

      // Tratar uploads de imagem (armazena como Data URL no banco para compatibilidade com Vercel/serverless)
      const toDataUrl = (file) => `data:${file.mimetype};base64,${file.buffer.toString('base64')}`;
      if (req.files) {
        if (req.files.logo && req.files.logo[0]) {
          updates.logo_url = toDataUrl(req.files.logo[0]);
        }
        if (req.files.hero_img && req.files.hero_img[0]) {
          updates.hero_img = toDataUrl(req.files.hero_img[0]);
        }
        if (req.files.sobre_img && req.files.sobre_img[0]) {
          updates.sobre_img = toDataUrl(req.files.sobre_img[0]);
        }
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
