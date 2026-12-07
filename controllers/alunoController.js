const Aluno = require('../models/aluno');
const Mensalidade = require('../models/mensalidade');
const db = require('../utils/db');

const alunoController = {

  // GET /alunos
  listar: async (req, res) => {
    try {
      const { search, status } = req.query;
      const options = {};
      if (status) options.where = { status };
      if (search) options.search = search;
      const alunos = await Aluno.findAll(options);
      res.render('alunos/index', { title: 'Alunos', alunos, search: search||'', statusFiltro: status||'' });
    } catch (err) {
      console.error(err);
      req.session.error = 'Erro ao listar alunos.';
      res.redirect('/dashboard');
    }
  },

  // GET /alunos/novo
  novo: async (req, res) => {
    const ra = await Aluno.gerarRA();
    res.render('alunos/form', { title: 'Novo Aluno', aluno: null, ra });
  },

  // POST /alunos
  criar: async (req, res) => {
    try {
      const ra = await Aluno.gerarRA();
      await Aluno.create({ ...req.body, ra });
      req.session.success = 'Aluno cadastrado com sucesso!';
      res.redirect('/alunos');
    } catch (err) {
      console.error(err);
      if (err.message?.includes('unique') || err.code === '23505') {
        req.session.error = 'CPF ou e-mail já cadastrado.';
      } else {
        req.session.error = 'Erro ao cadastrar aluno: ' + err.message;
      }
      res.redirect('/alunos/novo');
    }
  },

  // GET /alunos/:id
  visualizar: async (req, res) => {
    try {
      await Mensalidade.atualizarVencidas();
      const aluno = await Aluno.findByPk(req.params.id);
      if (!aluno) { req.session.error = 'Aluno não encontrado.'; return res.redirect('/alunos'); }

      // Busca matrículas
      const [matriculas] = await db.query(`
        SELECT m.*, t.nome as turma_nome, t.dia_semana, t.horario_inicio, t.horario_fim,
               c.nome as curso_nome, p.nome as professor_nome
        FROM matriculas m
        JOIN turmas t ON m.turma_id = t.id
        JOIN cursos c ON t.curso_id = c.id
        JOIN professores p ON t.professor_id = p.id
        WHERE m.aluno_id = $1
        ORDER BY m.created_at DESC
      `, [aluno.id]);

      // Busca mensalidades recentes
      const [mensalidades] = await db.query(`
        SELECT ms.*, t.nome as turma_nome
        FROM mensalidades ms
        JOIN matriculas mt ON ms.matricula_id = mt.id
        JOIN turmas t ON mt.turma_id = t.id
        WHERE ms.aluno_id = $1
        ORDER BY ms.vencimento ASC LIMIT 12
      `, [aluno.id]);

      mensalidades.forEach(m => Object.assign(m, Mensalidade.calcularEncargos(m)));

      // Frequência
      const [frequencia] = await db.query(`
        SELECT
          COUNT(*) as total_aulas,
          COUNT(*) FILTER (WHERE pr.situacao = 'presente') as presencas,
          COUNT(*) FILTER (WHERE pr.situacao = 'ausente') as faltas
        FROM presencas pr
        WHERE pr.aluno_id = $1
      `, [aluno.id]);

      res.render('alunos/show', { title: aluno.nome, aluno, matriculas, mensalidades, frequencia: frequencia[0] });
    } catch (err) {
      console.error(err);
      req.session.error = 'Erro ao carregar aluno.';
      res.redirect('/alunos');
    }
  },

  // GET /alunos/:id/editar
  editar: async (req, res) => {
    try {
      const aluno = await Aluno.findByPk(req.params.id);
      if (!aluno) { req.session.error = 'Aluno não encontrado.'; return res.redirect('/alunos'); }
      res.render('alunos/form', { title: 'Editar Aluno', aluno, ra: aluno.ra });
    } catch (err) {
      req.session.error = 'Erro ao carregar formulário.';
      res.redirect('/alunos');
    }
  },

  // PUT /alunos/:id
  atualizar: async (req, res) => {
    try {
      const data = { ...req.body };
      if (req.file) data.foto_url = `/uploads/alunos/${req.file.filename}`;
      await Aluno.update(data, { where: { id: req.params.id } });
      req.session.success = 'Aluno atualizado com sucesso!';
      res.redirect('/alunos/' + req.params.id);
    } catch (err) {
      console.error(err);
      req.session.error = 'Erro ao atualizar aluno: ' + err.message;
      res.redirect('/alunos/' + req.params.id + '/editar');
    }
  },

  // PUT /alunos/:id/status — Toggle ativo/inativo
  toggleStatus: async (req, res) => {
    try {
      const aluno = await Aluno.findByPk(req.params.id);
      if (!aluno) { req.session.error = 'Aluno não encontrado.'; return res.redirect('/alunos'); }
      const novoStatus = aluno.status === 'ativo' ? 'inativo' : 'ativo';
      await Aluno.update({ status: novoStatus }, { where: { id: req.params.id } });
      req.session.success = `Aluno ${novoStatus === 'ativo' ? 'ativado' : 'desativado'} com sucesso.`;
      res.redirect('/alunos/' + req.params.id);
    } catch (err) {
      req.session.error = 'Erro ao alterar status.';
      res.redirect('/alunos');
    }
  }
};

module.exports = alunoController;
