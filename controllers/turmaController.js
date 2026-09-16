const Turma = require('../models/turma');
const Curso = require('../models/curso');
const Professor = require('../models/professor');

const turmaController = {
  listar: async (req, res) => {
    try {
      const { status, curso_id } = req.query;
      const where = {};
      if (status) where.status = status;
      if (curso_id) where.curso_id = parseInt(curso_id);
      const turmas = await Turma.findAll({ where });
      // Adiciona contagem de alunos
      for (const t of turmas) t.total_alunos = await Turma.contarAlunos(t.id);
      const cursos = await Curso.findAll({ where: { status: 'ativo' } });
      res.render('turmas/index', { title: 'Turmas', turmas, cursos, statusFiltro: status||'', cursoFiltro: curso_id||'' });
    } catch (err) {
      console.error(err);
      req.session.error = 'Erro ao listar turmas.';
      res.redirect('/dashboard');
    }
  },

  novo: async (req, res) => {
    const cursos = await Curso.findAll({ where: { status: 'ativo' } });
    const professores = await Professor.findAll({ where: { status: 'ativo' } });
    res.render('turmas/form', { title: 'Nova Turma', turma: null, cursos, professores });
  },

  criar: async (req, res) => {
    try {
      const dados = { ...req.body };
      const curso = await Curso.findByPk(dados.curso_id);
      const cursoNome = curso ? curso.nome : 'Turma';
      dados.nome = dados.nivel ? `${cursoNome} ${dados.nivel}` : cursoNome;
      
      await Turma.create(dados);

      // Garante que o professor tenha vínculo com o curso da turma criada
      if (dados.professor_id && dados.curso_id) {
        const db = require('../utils/db');
        await db.query(
          'INSERT INTO professor_cursos (professor_id, curso_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
          [dados.professor_id, dados.curso_id]
        );
      }

      req.session.success = 'Turma criada com sucesso!';
      res.redirect('/turmas');
    } catch (err) {
      req.session.error = 'Erro ao criar turma: ' + err.message;
      res.redirect('/turmas/nova');
    }
  },

  visualizar: async (req, res) => {
    try {
      const turma = await Turma.findByPk(req.params.id);
      if (!turma) { req.session.error = 'Turma não encontrada.'; return res.redirect('/turmas'); }
      if (req.session.usuario.perfil === 'professor' && Number(turma.professor_id) !== Number(req.session.professor_id)) {
        req.session.error = 'Acesso negado.';
        return res.redirect('/dashboard');
      }
      const alunos = await Turma.getAlunos(turma.id);
      const totalAlunos = alunos.length;
      const vagas = turma.capacidade_maxima - totalAlunos;
      res.render('turmas/show', { title: turma.nome, turma, alunos, totalAlunos, vagas });
    } catch (err) {
      req.session.error = 'Erro ao carregar turma.';
      res.redirect('/turmas');
    }
  },

  editar: async (req, res) => {
    try {
      const turma = await Turma.findByPk(req.params.id);
      if (!turma) { req.session.error = 'Não encontrada.'; return res.redirect('/turmas'); }
      const cursos = await Curso.findAll({ where: { status: 'ativo' } });
      const professores = await Professor.findAll({ where: { status: 'ativo' } });
      res.render('turmas/form', { title: 'Editar Turma', turma, cursos, professores });
    } catch (err) { req.session.error = 'Erro.'; res.redirect('/turmas'); }
  },

  atualizar: async (req, res) => {
    try {
      const dados = { ...req.body };
      if (dados.curso_id) {
        const curso = await Curso.findByPk(dados.curso_id);
        const cursoNome = curso ? curso.nome : 'Turma';
        dados.nome = dados.nivel ? `${cursoNome} ${dados.nivel}` : cursoNome;
      }
      await Turma.update(dados, { where: { id: req.params.id } });

      const turmaAtualizada = await Turma.findByPk(req.params.id);
      if (turmaAtualizada && turmaAtualizada.professor_id && turmaAtualizada.curso_id) {
        const db = require('../utils/db');
        await db.query(
          'INSERT INTO professor_cursos (professor_id, curso_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
          [turmaAtualizada.professor_id, turmaAtualizada.curso_id]
        );
      }

      req.session.success = 'Turma atualizada!';
      res.redirect('/turmas/' + req.params.id);
    } catch (err) {
      req.session.error = 'Erro: ' + err.message;
      res.redirect('/turmas/' + req.params.id + '/editar');
    }
  },

  toggleStatus: async (req, res) => {
    try {
      const turma = await Turma.findByPk(req.params.id);
      const novoStatus = turma.status === 'ativa' ? 'inativa' : 'ativa';
      await Turma.update({ status: novoStatus }, { where: { id: req.params.id } });
      req.session.success = `Turma ${novoStatus === 'ativa' ? 'ativada' : 'inativada'}.`;
      res.redirect('/turmas/' + req.params.id);
    } catch (err) { req.session.error = 'Erro.'; res.redirect('/turmas'); }
  }
};

module.exports = turmaController;
