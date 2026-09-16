const bcrypt = require('bcryptjs');
const Usuario = require('../models/usuario');

const usuarioController = {
  listar: async (req, res) => {
    try {
      const usuarios = await Usuario.findAll();
      res.render('usuarios/index', { title: 'Usuários do Sistema', usuarios });
    } catch (err) { req.session.error = 'Erro.'; res.redirect('/dashboard'); }
  },
  novo: (req, res) => res.render('usuarios/form', { title: 'Novo Usuário', usuario: null }),
  criar: async (req, res) => {
    try {
      const { nome, email, senha, perfil } = req.body;
      if (perfil === 'aluno') {
        req.session.error = 'A conta de aluno é criada automaticamente ao realizar a matrícula.';
        return res.redirect('/usuarios/novo');
      }
      const hash = await bcrypt.hash(senha, 10);
      await Usuario.create({ nome, email: email.toLowerCase(), senha: hash, perfil });
      req.session.success = 'Usuário criado com sucesso!';
      res.redirect('/usuarios');
    } catch (err) {
      if (err.code === '23505') req.session.error = 'E-mail já cadastrado.';
      else req.session.error = 'Erro: ' + err.message;
      res.redirect('/usuarios/novo');
    }
  },
  editar: async (req, res) => {
    try {
      const usuario = await Usuario.findByPk(req.params.id);
      if (!usuario) { req.session.error = 'Não encontrado.'; return res.redirect('/usuarios'); }
      res.render('usuarios/form', { title: 'Editar Usuário', usuario });
    } catch (err) { req.session.error = 'Erro.'; res.redirect('/usuarios'); }
  },
  atualizar: async (req, res) => {
    try {
      const { nome, email, senha, perfil, ativo } = req.body;
      const data = { nome, email: email.toLowerCase(), perfil, ativo: ativo === 'true' };
      if (senha && senha.trim()) data.senha = await bcrypt.hash(senha, 10);
      await Usuario.update(data, { where: { id: req.params.id } });
      req.session.success = 'Usuário atualizado!';
      res.redirect('/usuarios');
    } catch (err) { req.session.error = 'Erro: ' + err.message; res.redirect('/usuarios/' + req.params.id + '/editar'); }
  },
  excluir: async (req, res) => {
    try {
      if (req.params.id == req.session.usuario.id) {
        req.session.error = 'Não é possível excluir o próprio usuário.';
        return res.redirect('/usuarios');
      }
      await Usuario.destroy({ where: { id: req.params.id } });
      req.session.success = 'Usuário removido.';
      res.redirect('/usuarios');
    } catch (err) { req.session.error = 'Erro.'; res.redirect('/usuarios'); }
  }
};
module.exports = usuarioController;
