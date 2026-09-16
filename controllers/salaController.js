const Sala = require('../models/sala');
const salaController = {
  listar: async (req, res) => {
    try {
      const salas = await Sala.findAll();
      res.render('salas/index', { title: 'Salas', salas });
    } catch (err) { req.session.error = 'Erro ao listar salas.'; res.redirect('/dashboard'); }
  },
  novo: (req, res) => res.render('salas/form', { title: 'Nova Sala', sala: null }),
  criar: async (req, res) => {
    try {
      await Sala.create(req.body);
      req.session.success = 'Sala cadastrada!';
      res.redirect('/salas');
    } catch (err) { req.session.error = 'Erro: ' + err.message; res.redirect('/salas/novo'); }
  },
  editar: async (req, res) => {
    try {
      const sala = await Sala.findByPk(req.params.id);
      if (!sala) { req.session.error = 'Não encontrada.'; return res.redirect('/salas'); }
      res.render('salas/form', { title: 'Editar Sala', sala });
    } catch (err) { req.session.error = 'Erro.'; res.redirect('/salas'); }
  },
  atualizar: async (req, res) => {
    try {
      await Sala.update(req.body, { where: { id: req.params.id } });
      req.session.success = 'Sala atualizada!';
      res.redirect('/salas');
    } catch (err) { req.session.error = 'Erro: ' + err.message; res.redirect('/salas/' + req.params.id + '/editar'); }
  },
  toggleStatus: async (req, res) => {
    try {
      const sala = await Sala.findByPk(req.params.id);
      await Sala.update({ status: sala.status === 'ativa' ? 'inativa' : 'ativa' }, { where: { id: req.params.id } });
      req.session.success = 'Status alterado.';
      res.redirect('/salas');
    } catch (err) { req.session.error = 'Erro.'; res.redirect('/salas'); }
  }
};
module.exports = salaController;
