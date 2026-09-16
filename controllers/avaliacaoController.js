const Avaliacao = require('../models/avaliacao');
const Turma = require('../models/turma');
const Aluno = require('../models/aluno');
const db = require('../utils/db');

async function professorResponsavelPelaTurma(turmaId, professorId) {
  const turma = await Turma.findByPk(turmaId);
  return turma && Number(turma.professor_id) === Number(professorId);
}

async function alunoMatriculadoNaTurma(alunoId, turmaId) {
  const [rows] = await db.query(
    `SELECT 1 FROM matriculas WHERE aluno_id = $1 AND turma_id = $2 AND status = 'ativa' LIMIT 1`,
    [alunoId, turmaId]
  );
  return rows.length > 0;
}

const avaliacaoController = {

  listar: async (req, res) => {
    try {
      const perfil = req.session.usuario.perfil;

      let turmas;
      if (perfil === 'professor') {
        const [t] = await db.query(
          `SELECT t.*, c.nome as curso_nome FROM turmas t JOIN cursos c ON t.curso_id = c.id WHERE t.professor_id = $1 AND t.status = 'ativa'`,
          [req.session.professor_id]
        );
        turmas = t;
      } else {
        turmas = await Turma.findAll({ where: { status: 'ativa' } });
      }

      const turmaId = req.query.turma_id ? parseInt(req.query.turma_id) : null;
      let alunos = [];
      let alunosComAvaliacoes = [];

      if (turmaId) {
        alunos = await Turma.getAlunos(turmaId);
        // Para cada aluno, busca a última avaliação nessa turma
        alunosComAvaliacoes = await Promise.all(alunos.map(async (a) => {
          const [avs] = await db.query(
            `SELECT av.*, 
                    al.nome as aluno_nome,
                    t.nome as turma_nome,
                    p.nome as professor_nome
             FROM avaliacoes av
             LEFT JOIN alunos al ON av.aluno_id = al.id
             LEFT JOIN turmas t ON av.turma_id = t.id
             LEFT JOIN professores p ON av.professor_id = p.id
             WHERE av.aluno_id = $1 AND av.turma_id = $2
             ORDER BY av.data_avaliacao DESC LIMIT 1`,
            [a.id, turmaId]
          );
          return { ...a, ultimaAvaliacao: avs[0] || null };
        }));
      }

      const hoje = new Date().toISOString().slice(0,10);

      res.render('desempenho/index', {
        title: 'Desempenho dos Alunos', turmas, alunos: alunosComAvaliacoes,
        turmaId, hoje,
        filtros: { turma_id: req.query.turma_id||'' }
      });
    } catch (err) {
      console.error(err);
      req.session.error = 'Erro.'; res.redirect('/dashboard');
    }
  },

  novo: async (req, res) => {
    try {
      const perfil = req.session.usuario.perfil;
      let turmas;
      if (perfil === 'professor') {
        const [t] = await db.query(`SELECT t.*, c.nome as curso_nome FROM turmas t JOIN cursos c ON t.curso_id = c.id WHERE t.professor_id = $1 AND t.status = 'ativa'`, [req.session.professor_id]);
        turmas = t;
      } else {
        turmas = await Turma.findAll({ where: { status: 'ativa' } });
      }
      
      const turmaIdReq = req.query.turma_id ? parseInt(req.query.turma_id) : null;
      const alunoIdReq = req.query.aluno_id ? parseInt(req.query.aluno_id) : null;
      let alunos = [];
      if (turmaIdReq) {
        alunos = await Turma.getAlunos(turmaIdReq);
      }

      const hoje = new Date().toISOString().slice(0,10);
      res.render('desempenho/form', {
        title: 'Nova Avaliação',
        avaliacao: turmaIdReq || alunoIdReq ? { turma_id: turmaIdReq, aluno_id: alunoIdReq } : null,
        turmas,
        alunos,
        hoje
      });
    } catch (err) { req.session.error = 'Erro.'; res.redirect('/desempenho'); }
  },

  criar: async (req, res) => {
    try {
      const perfil = req.session.usuario.perfil;
      const turma = await Turma.findByPk(req.body.turma_id);
      if (!turma) throw new Error('Turma não encontrada.');

      // A avaliação pertence ao professor responsável pela turma, sem depender
      // de um campo enviado pelo navegador.
      const professor_id = turma.professor_id;
      if (perfil === 'professor') {
        if (Number(professor_id) !== Number(req.session.professor_id)) {
          throw new Error('A turma selecionada não pertence a este professor.');
        }
      }
      if (!await alunoMatriculadoNaTurma(req.body.aluno_id, req.body.turma_id)) {
        throw new Error('O aluno selecionado não possui matrícula ativa nesta turma.');
      }
      await Avaliacao.create({ ...req.body, professor_id });
      req.session.success = 'Avaliação registrada!';
      res.redirect('/desempenho');
    } catch (err) {
      req.session.error = 'Erro: ' + err.message;
      res.redirect('/desempenho/nova');
    }
  },

  visualizar: async (req, res) => {
    try {
      const avaliacao = await Avaliacao.findByPk(req.params.id);
      if (!avaliacao) { req.session.error = 'Não encontrada.'; return res.redirect('/desempenho'); }
      if (req.session.usuario.perfil === 'professor' && Number(avaliacao.professor_id) !== Number(req.session.professor_id)) {
        req.session.error = 'Acesso negado.';
        return res.redirect('/desempenho');
      }
      res.render('desempenho/show', { title: 'Avaliação', avaliacao });
    } catch (err) { req.session.error = 'Erro.'; res.redirect('/desempenho'); }
  },

  editar: async (req, res) => {
    try {
      const avaliacao = await Avaliacao.findByPk(req.params.id);
      if (!avaliacao) { req.session.error = 'Não encontrada.'; return res.redirect('/desempenho'); }
      if (req.session.usuario.perfil === 'professor' && Number(avaliacao.professor_id) !== Number(req.session.professor_id)) {
        req.session.error = 'Acesso negado.';
        return res.redirect('/desempenho');
      }
      const turmas = await Turma.findAll({ where: { status: 'ativa' } });
      const [alunos] = await db.query(`
        SELECT a.* FROM alunos a JOIN matriculas m ON a.id = m.aluno_id
        WHERE m.turma_id = $1 AND m.status = 'ativa'
      `, [avaliacao.turma_id]);
      res.render('desempenho/form', { title: 'Editar Avaliação', avaliacao, turmas, alunos, hoje: avaliacao.data_avaliacao });
    } catch (err) { req.session.error = 'Erro.'; res.redirect('/desempenho'); }
  },

  atualizar: async (req, res) => {
    try {
      const avaliacao = await Avaliacao.findByPk(req.params.id);
      if (!avaliacao) throw new Error('Avaliação não encontrada.');
      if (req.session.usuario.perfil === 'professor' && Number(avaliacao.professor_id) !== Number(req.session.professor_id)) {
        req.session.error = 'Acesso negado.';
        return res.redirect('/desempenho');
      }
      await Avaliacao.update(req.body, { where: { id: req.params.id } });
      req.session.success = 'Avaliação atualizada!';
      res.redirect('/desempenho/' + req.params.id);
    } catch (err) {
      req.session.error = 'Erro: ' + err.message;
      res.redirect('/desempenho/' + req.params.id + '/editar');
    }
  },

  // API - alunos de uma turma
  alunosPorTurma: async (req, res) => {
    try {
      if (req.session.usuario.perfil === 'professor' &&
          !await professorResponsavelPelaTurma(req.params.turmaId, req.session.professor_id)) {
        return res.status(403).json({ error: 'Acesso negado.' });
      }
      const alunos = await Turma.getAlunos(req.params.turmaId);
      res.json(alunos);
    } catch (err) { res.status(500).json({ error: err.message }); }
  },

  // Página de histórico de avaliações de um aluno em uma turma
  historicoAlunoPagina: async (req, res) => {
    try {
      const { alunoId, turmaId } = req.params;

      const aluno = await Aluno.findByPk(alunoId);
      if (!aluno) { req.session.error = 'Aluno não encontrado.'; return res.redirect('/desempenho'); }

      const turma = await Turma.findByPk(turmaId);
      if (!turma) { req.session.error = 'Turma não encontrada.'; return res.redirect('/desempenho'); }

      if (req.session.usuario.perfil === 'professor' &&
          Number(turma.professor_id) !== Number(req.session.professor_id)) {
        req.session.error = 'Acesso negado.';
        return res.redirect('/desempenho');
      }

      const [avaliacoes] = await db.query(
        `SELECT * FROM avaliacoes WHERE aluno_id = $1 AND turma_id = $2 ORDER BY data_avaliacao DESC`,
        [alunoId, turmaId]
      );

      res.render('desempenho/historico_aluno', {
        title: 'Avaliações — ' + (aluno.nome_social || aluno.nome),
        aluno,
        turma,
        avaliacoes
      });
    } catch (err) {
      console.error(err);
      req.session.error = 'Erro ao carregar histórico.';
      res.redirect('/desempenho');
    }
  },

  // API - todas as avaliações de um aluno em uma turma (para o histórico no modal)
  historicoAluno: async (req, res) => {
    try {
      const { alunoId, turmaId } = req.params;
      const [rows] = await db.query(
        `SELECT av.* FROM avaliacoes av
         WHERE av.aluno_id = $1 AND av.turma_id = $2
         ORDER BY av.data_avaliacao DESC`,
        [alunoId, turmaId]
      );
      res.json(rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
  }
};

module.exports = avaliacaoController;
