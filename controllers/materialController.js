const Material = require('../models/material');

const materialController = {
  listar: async (req, res) => {
    try {
      const materiais = await Material.findAll();
      res.render('materiais/index', { title: 'Materiais e Instrumentos', materiais });
    } catch (err) { req.session.error = 'Erro.'; res.redirect('/dashboard'); }
  },
  novo: (req, res) => res.render('materiais/form', { title: 'Novo Material', material: null }),
  criar: async (req, res) => {
    try {
      await Material.create(req.body);
      req.session.success = 'Material cadastrado!';
      res.redirect('/materiais');
    } catch (err) { req.session.error = 'Erro: ' + err.message; res.redirect('/materiais/novo'); }
  },
  editar: async (req, res) => {
    try {
      const material = await Material.findByPk(req.params.id);
      if (!material) { req.session.error = 'Não encontrado.'; return res.redirect('/materiais'); }
      res.render('materiais/form', { title: 'Editar Material', material });
    } catch (err) { req.session.error = 'Erro.'; res.redirect('/materiais'); }
  },
  atualizar: async (req, res) => {
    try {
      await Material.update(req.body, { where: { id: req.params.id } });
      req.session.success = 'Material atualizado!';
      res.redirect('/materiais');
    } catch (err) { req.session.error = 'Erro.'; res.redirect('/materiais/' + req.params.id + '/editar'); }
  },
  excluir: async (req, res) => {
    try {
      await Material.destroy({ where: { id: req.params.id } });
      req.session.success = 'Material removido.';
      res.redirect('/materiais');
    } catch (err) { req.session.error = 'Erro.'; res.redirect('/materiais'); }
  }
};
module.exports = materialController;
