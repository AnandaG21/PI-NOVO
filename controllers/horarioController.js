const Horario = require('../models/horario');
const Turma = require('../models/turma');
const Professor = require('../models/professor');

const horarioController = {

  listar: async (req, res) => {
    try {
      const perfil = req.session.usuario.perfil;
      const options = {};
      if (perfil === 'professor') options.where = { professor_id: req.session.professor_id };
      const horarios = await Horario.findAll(options);
      // Agrupa por dia da semana
      const diasOrdem = ['Segunda-feira','Terça-feira','Quarta-feira','Quinta-feira','Sexta-feira','Sábado','Domingo'];
      const grade = {};
      for (const d of diasOrdem) grade[d] = [];
      for (const h of horarios) {
        if (grade[h.dia_semana]) grade[h.dia_semana].push(h);
        else { grade[h.dia_semana] = [h]; }
      }
      res.render('horarios/index', { title: 'Grade de Horários', grade, diasOrdem, horarios });
    } catch (err) {
      req.session.error = 'Erro ao carregar horários.'; res.redirect('/dashboard');
    }
  },

  novo: async (req, res) => {
    const turmas = await Turma.findAll({ where: { status: 'ativa' } });
    const professores = await Professor.findAll({ where: { status: 'ativo' } });
    const dias = ['Segunda-feira','Terça-feira','Quarta-feira','Quinta-feira','Sexta-feira','Sábado','Domingo'];
    res.render('horarios/form', { title: 'Novo Horário', turmas, professores, dias });
  },

  criar: async (req, res) => {
    try {
      const { professor_id, dia_semana, horario_inicio, horario_fim } = req.body;
      // Verifica conflito de professor
      const conflitoProfessor = await Horario.verificarConflitoProfessor(professor_id, dia_semana, horario_inicio, horario_fim);
      if (conflitoProfessor) {
        req.session.error = 'Este professor já tem horário neste dia/horário.';
        return res.redirect('/horarios/novo');
      }
      await Horario.create(req.body);
      req.session.success = 'Horário cadastrado com sucesso!';
      res.redirect('/horarios');
    } catch (err) {
      req.session.error = 'Erro: ' + err.message; res.redirect('/horarios/novo');
    }
  },

  excluir: async (req, res) => {
    try {
      await Horario.destroy({ where: { id: req.params.id } });
      req.session.success = 'Horário removido.';
      res.redirect('/horarios');
    } catch (err) { req.session.error = 'Erro ao remover.'; res.redirect('/horarios'); }
  }
};

module.exports = horarioController;
