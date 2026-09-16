const bcrypt = require('bcryptjs');
const Professor = require('../models/professor');
const Curso = require('../models/curso');
const Usuario = require('../models/usuario');
const db = require('../utils/db');

const professorController = {

  listar: async (req, res) => {
    try {
      const { search, status } = req.query;
      const options = {};
      if (status) options.where = { status };
      if (search) options.search = search;
      const professores = await Professor.findAll(options);
      res.render('professores/index', { title: 'Professores', professores, search: search||'', statusFiltro: status||'' });
    } catch (err) {
      req.session.error = 'Erro ao listar professores.';
      res.redirect('/dashboard');
    }
  },

  novo: async (req, res) => {
    const codigo = await Professor.gerarCodigo();
    const cursos = await Curso.findAll({ where: { status: 'ativo' } });
    res.render('professores/form', { title: 'Novo Professor', professor: null, codigo, cursos, cursosSelecionados: [] });
  },

  criar: async (req, res) => {
    try {
      const codigo = await Professor.gerarCodigo();
      const { nome, email, cpf } = req.body;

      let usuarioId = null;

      // Se informou e-mail, cria automaticamente a conta de usuário para o professor
      if (email && email.trim()) {
        const emailNormalizado = email.toLowerCase().trim();
        const usuarioExistente = await Usuario.findOne({ where: { email: emailNormalizado } });

        if (usuarioExistente) {
          usuarioId = usuarioExistente.id;
        } else {
          // Senha inicial é o CPF (apenas números) ou 'prof123' caso não tenha CPF
          const cpfDigitos = (cpf || '').replace(/\D/g, '');
          const senhaInicial = cpfDigitos.length >= 6 ? cpfDigitos : 'prof123';
          const senhaHash = await bcrypt.hash(senhaInicial, 10);

          const novoUsuario = await Usuario.create({
            nome: nome.trim(),
            email: emailNormalizado,
            senha: senhaHash,
            perfil: 'professor',
            ativo: true,
            trocar_senha: true
          });
          usuarioId = novoUsuario.id;
        }
      }

      const prof = await Professor.create({ ...req.body, codigo, usuario_id: usuarioId });

      // Vincula cursos
      const cursoIds = [].concat(req.body.curso_ids || []).filter(Boolean).map(Number);
      if (cursoIds.length) await Professor.setCursos(prof.id, cursoIds);

      req.session.success = 'Professor cadastrado com sucesso! Acesso criado automaticamente.';
      res.redirect('/professores');
    } catch (err) {
      console.error(err);
      req.session.error = 'Erro ao cadastrar professor: ' + err.message;
      res.redirect('/professores/novo');
    }
  },

  visualizar: async (req, res) => {
    try {
      const professor = await Professor.findByPk(req.params.id);
      if (!professor) { req.session.error = 'Professor não encontrado.'; return res.redirect('/professores'); }
      const cursosProf = await Professor.getCursos(professor.id);
      const [turmas] = await db.query(`
        SELECT t.*, c.nome as curso_nome,
               COUNT(m.id) as total_alunos
        FROM turmas t
        JOIN cursos c ON t.curso_id = c.id
        LEFT JOIN matriculas m ON t.id = m.turma_id AND m.status = 'ativa'
        WHERE t.professor_id = $1
        GROUP BY t.id, c.nome
        ORDER BY t.status DESC, t.nome
      `, [professor.id]);
      res.render('professores/show', { title: professor.nome, professor, cursosProf, turmas });
    } catch (err) {
      req.session.error = 'Erro ao carregar professor.';
      res.redirect('/professores');
    }
  },

  editar: async (req, res) => {
    try {
      const professor = await Professor.findByPk(req.params.id);
      if (!professor) { req.session.error = 'Professor não encontrado.'; return res.redirect('/professores'); }
      const cursos = await Curso.findAll({ where: { status: 'ativo' } });
      const cursosProf = await Professor.getCursos(professor.id);
      const cursosSelecionados = cursosProf.map(c => c.id);
      res.render('professores/form', { title: 'Editar Professor', professor, codigo: professor.codigo, cursos, cursosSelecionados });
    } catch (err) {
      req.session.error = 'Erro ao carregar formulário.';
      res.redirect('/professores');
    }
  },

  atualizar: async (req, res) => {
    try {
      await Professor.update(req.body, { where: { id: req.params.id } });
      const cursoIds = [].concat(req.body.curso_ids || []).filter(Boolean).map(Number);
      await Professor.setCursos(parseInt(req.params.id), cursoIds);
      req.session.success = 'Professor atualizado com sucesso!';
      res.redirect('/professores/' + req.params.id);
    } catch (err) {
      req.session.error = 'Erro ao atualizar professor: ' + err.message;
      res.redirect('/professores/' + req.params.id + '/editar');
    }
  },

  toggleStatus: async (req, res) => {
    try {
      const prof = await Professor.findByPk(req.params.id);
      if (!prof) { req.session.error = 'Professor não encontrado.'; return res.redirect('/professores'); }
      const novoStatus = prof.status === 'ativo' ? 'inativo' : 'ativo';
      await Professor.update({ status: novoStatus }, { where: { id: req.params.id } });
      req.session.success = `Professor ${novoStatus === 'ativo' ? 'ativado' : 'desativado'}.`;
      res.redirect('/professores/' + req.params.id);
    } catch (err) {
      req.session.error = 'Erro ao alterar status.';
      res.redirect('/professores');
    }
  }
};

module.exports = professorController;
