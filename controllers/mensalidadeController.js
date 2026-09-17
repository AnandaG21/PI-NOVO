const Mensalidade = require('../models/mensalidade');
const Boleto = require('../models/boleto');
const Matricula = require('../models/matricula');
const Aluno = require('../models/aluno');
const db = require('../utils/db');
const Responsavel = require('../models/responsavel');

// ─── Helpers ────────────────────────────────────────────────────────────────

/** Verifica se o usuário atual pode acessar a mensalidade */
async function podAcessar(req, mens) {
  const { perfil, id: userId } = req.session.usuario;
  if (perfil === 'admin') return true;
  if (perfil === 'aluno' && Number(mens.aluno_id) === Number(req.session.aluno_id)) return true;
  if (perfil === 'responsavel') return Responsavel.podeAcessarAluno(userId, mens.aluno_id);
  return false;
}

/** Gera código Pix simulado (chave aleatória para demonstração) */
function gerarCodigoPix(mens) {
  const ts = Date.now().toString(36).toUpperCase();
  return `00020126580014BR.GOV.BCB.PIX0136escola-musical-sem@pix.com.br5204000053039865802BR5920Escola Musical SEM6009SAO PAULO62070503${ts}6304`;
}

// ────────────────────────────────────────────────────────────────────────────

const mensalidadeController = {

  // GET /mensalidades
  listar: async (req, res) => {
    try {
      await Mensalidade.atualizarVencidas();
      const { status, aluno_id, mes, ano, search } = req.query;
      const perfil = req.session.usuario.perfil;

      let sql = `
        SELECT ms.*, a.nome as aluno_nome, a.ra as aluno_ra,
               mt.numero as matricula_numero, t.nome as turma_nome, c.nome as curso_nome
        FROM mensalidades ms
        JOIN alunos a ON ms.aluno_id = a.id
        JOIN matriculas mt ON ms.matricula_id = mt.id
        JOIN turmas t ON mt.turma_id = t.id
        JOIN cursos c ON t.curso_id = c.id
        WHERE 1=1
      `;
      const params = [];

      if (status) { params.push(status); sql += ` AND ms.status = $${params.length}`; }
      if (perfil === 'admin' && aluno_id) { params.push(aluno_id); sql += ` AND ms.aluno_id = $${params.length}`; }
      if (perfil === 'aluno') { params.push(req.session.aluno_id); sql += ` AND ms.aluno_id = $${params.length}`; }
      if (perfil === 'responsavel') {
        params.push(req.session.usuario.id);
        sql += ` AND ms.aluno_id IN (SELECT aluno_id FROM responsavel_alunos WHERE responsavel_id = $${params.length})`;
        if (aluno_id) { params.push(aluno_id); sql += ` AND ms.aluno_id = $${params.length}`; }
      }
      if (mes) { params.push(mes); sql += ` AND ms.mes_referencia = $${params.length}`; }
      if (ano) { params.push(ano); sql += ` AND ms.ano_referencia = $${params.length}`; }
      if (perfil === 'admin' && search) { params.push(`%${search}%`); sql += ` AND a.nome ILIKE $${params.length}`; }

      sql += ' ORDER BY a.nome, ms.matricula_id, ms.vencimento ASC LIMIT 100';
      const [mensalidades] = await db.query(sql, params);

      let resumo;
      if (perfil === 'responsavel') {
        const [rows] = await db.query(`
          SELECT COUNT(*) FILTER (WHERE status = 'pago') as total_pagas,
                 COUNT(*) FILTER (WHERE status = 'pendente') as total_pendentes,
                 COUNT(*) FILTER (WHERE status = 'vencido') as total_vencidas,
                 COALESCE(SUM(valor_pago) FILTER (WHERE status = 'pago'), 0) as receita_recebida,
                 COALESCE(SUM(valor) FILTER (WHERE status IN ('pendente','vencido')), 0) as receita_pendente
          FROM mensalidades ms
          WHERE ms.aluno_id IN (SELECT aluno_id FROM responsavel_alunos WHERE responsavel_id = $1)
        `, [req.session.usuario.id]);
        resumo = rows[0];
      } else {
        resumo = await Mensalidade.resumo({ mes, ano, aluno_id: perfil === 'aluno' ? req.session.aluno_id : null });
      }

      const alunos = perfil === 'admin'
        ? await Aluno.findAll({ where: { status: 'ativo' } })
        : perfil === 'responsavel'
          ? await Responsavel.alunosDoUsuario(req.session.usuario.id)
          : [];

      // Matrículas ativas para o modal de gerar mensalidade (admin)
      let matriculas = [];
      if (perfil === 'admin') {
        const [rows] = await db.query(`
          SELECT mt.id, mt.numero, a.nome as aluno_nome, a.id as aluno_id,
                 t.nome as turma_nome, COALESCE(mt.valor_mensalidade, c.valor) as valor_padrao
          FROM matriculas mt
          JOIN alunos a ON mt.aluno_id = a.id
          JOIN turmas t ON mt.turma_id = t.id
          JOIN cursos c ON t.curso_id = c.id
          WHERE mt.status = 'ativa'
          ORDER BY a.nome
        `);
        matriculas = rows;
      }

      res.render('mensalidades/index', {
        title: 'Mensalidades', mensalidades, resumo, alunos, matriculas,
        filtros: { status: status || '', aluno_id: aluno_id || '', mes: mes || '', ano: ano || new Date().getFullYear(), search: search || '' }
      });
    } catch (err) {
      console.error(err);
      req.session.error = 'Erro ao listar mensalidades.';
      res.redirect('/dashboard');
    }
  },

  // GET /mensalidades/:id
  visualizar: async (req, res) => {
    try {
      const mens = await Mensalidade.findByPk(req.params.id);
      if (!mens) { req.session.error = 'Não encontrada.'; return res.redirect('/mensalidades'); }
      if (!await podAcessar(req, mens)) { req.session.error = 'Acesso negado.'; return res.redirect('/mensalidades'); }
      res.render('mensalidades/show', { title: 'Mensalidade', mens });
    } catch (err) { console.error(err); req.session.error = 'Erro.'; res.redirect('/mensalidades'); }
  },

  // GET /mensalidades/:id/editar
  formEditar: async (req, res) => {
    try {
      const mens = await Mensalidade.findByPk(req.params.id);
      if (!mens) { req.session.error = 'Não encontrada.'; return res.redirect('/mensalidades'); }
      // Apenas admin pode editar (já garantido pelo middleware, mas reforçamos)
      if (req.session.usuario.perfil !== 'admin') { req.session.error = 'Acesso negado.'; return res.redirect('/mensalidades'); }
      res.render('mensalidades/form', { title: 'Editar Mensalidade', mens });
    } catch (err) { console.error(err); req.session.error = 'Erro.'; res.redirect('/mensalidades'); }
  },

  // PUT /mensalidades/:id
  atualizar: async (req, res) => {
    try {
      const { valor, vencimento } = req.body;
      const dataVencimento = vencimento ? new Date(vencimento) : null;
      if (!dataVencimento || isNaN(dataVencimento.getTime())) {
        req.session.error = 'Data de vencimento inválida.';
        return res.redirect('/mensalidades/' + req.params.id + '/editar');
      }
      // Calcula novo status baseado na nova data
      let status = 'pendente';
      const hoje = new Date();
      hoje.setHours(0,0,0,0);
      if (dataVencimento < hoje) {
        status = 'vencido';
      }
      
      const mens = await Mensalidade.findByPk(req.params.id);
      if (mens.status === 'pago') {
        status = 'pago'; // Se já estiver pago, não altera o status
      }

      await Mensalidade.update({ valor, vencimento, status }, { where: { id: req.params.id } });
      req.session.success = 'Mensalidade atualizada com sucesso.';
      res.redirect('/mensalidades');
    } catch (err) {
      console.error(err);
      req.session.error = 'Erro ao atualizar mensalidade.';
      res.redirect('/mensalidades/' + req.params.id + '/editar');
    }
  },

  // ─── FLUXO DIGITAL: Pix / Boleto / Cartão ───────────────────────────────

  // GET /mensalidades/:id/pagar — Tela de escolha de método (aluno/resp/admin)
  formPagar: async (req, res) => {
    try {
      const mens = await Mensalidade.findByPk(req.params.id);
      if (!mens) { req.session.error = 'Não encontrada.'; return res.redirect('/mensalidades'); }
      if (!await podAcessar(req, mens)) { req.session.error = 'Acesso negado.'; return res.redirect('/mensalidades'); }
      if (mens.status === 'pago') {
        req.session.warning = 'Esta mensalidade já está paga.';
        return res.redirect('/mensalidades/' + mens.id);
      }
      res.render('mensalidades/pagar', { title: 'Pagar Mensalidade', mens });
    } catch (err) { console.error(err); req.session.error = 'Erro.'; res.redirect('/mensalidades'); }
  },

  // POST /mensalidades/:id/pix — Gera código Pix simulado
  gerarPix: async (req, res) => {
    try {
      const mens = await Mensalidade.findByPk(req.params.id);
      if (!mens) { req.session.error = 'Não encontrada.'; return res.redirect('/mensalidades'); }
      if (!await podAcessar(req, mens)) { req.session.error = 'Acesso negado.'; return res.redirect('/mensalidades'); }
      if (mens.status === 'pago') {
        req.session.warning = 'Esta mensalidade já está paga.';
        return res.redirect('/mensalidades/' + mens.id);
      }
      const codigoPix = gerarCodigoPix(mens);
      await Mensalidade.update({ gateway_ref: codigoPix, metodo_pagamento: 'pix' }, { where: { id: mens.id } });
      res.render('mensalidades/pix', { title: 'Pagar via Pix', mens, codigoPix });
    } catch (err) { console.error(err); req.session.error = 'Erro ao gerar Pix: ' + err.message; res.redirect('/mensalidades'); }
  },

  // POST /mensalidades/:id/confirmar — Confirma pagamento digital (simula webhook)
  confirmarPagamento: async (req, res) => {
    try {
      const mens = await Mensalidade.findByPk(req.params.id);
      if (!mens) { req.session.error = 'Não encontrada.'; return res.redirect('/mensalidades'); }
      if (!await podAcessar(req, mens)) { req.session.error = 'Acesso negado.'; return res.redirect('/mensalidades'); }
      if (mens.status === 'pago') {
        req.session.warning = 'Esta mensalidade já está paga.';
        return res.redirect('/mensalidades/' + mens.id);
      }

      const metodo = req.body.metodo || mens.metodo_pagamento || 'pix';
      const hoje = new Date().toISOString().slice(0, 10);

      await Mensalidade.update({
        status: 'pago',
        data_pagamento: hoje,
        valor_pago: parseFloat(mens.valor),
        metodo_pagamento: metodo,
        observacoes: `Pagamento ${metodo.toUpperCase()} confirmado automaticamente em ${hoje}`
      }, { where: { id: mens.id } });

      // Atualiza boleto vinculado, se existir
      await db.query(`UPDATE boletos SET status = 'pago' WHERE mensalidade_id = $1`, [mens.id]);

      req.session.success = `✅ Pagamento via ${metodo.toUpperCase()} confirmado com sucesso!`;
      res.redirect('/mensalidades/' + mens.id);
    } catch (err) {
      console.error(err);
      req.session.error = 'Erro ao confirmar pagamento: ' + err.message;
      res.redirect('/mensalidades');
    }
  },

  // ─── FLUXO FÍSICO: Dinheiro → Baixa Manual (somente admin) ─────────────

  // GET /mensalidades/:id/baixa-manual
  formBaixaManual: async (req, res) => {
    try {
      const mens = await Mensalidade.findByPk(req.params.id);
      if (!mens) { req.session.error = 'Não encontrada.'; return res.redirect('/mensalidades'); }
      if (mens.status === 'pago') {
        req.session.warning = 'Esta mensalidade já está paga.';
        return res.redirect('/mensalidades/' + mens.id);
      }
      res.render('mensalidades/receber', { title: 'Baixa Manual — Dinheiro', mens });
    } catch (err) { console.error(err); req.session.error = 'Erro.'; res.redirect('/mensalidades'); }
  },

  // POST /mensalidades/:id/baixa-manual — Registra pagamento em dinheiro
  baixaManual: async (req, res) => {
    try {
      const { data_pagamento, valor_pago, observacoes } = req.body;
      const mens = await Mensalidade.findByPk(req.params.id);
      if (!mens) { req.session.error = 'Não encontrada.'; return res.redirect('/mensalidades'); }
      if (mens.status === 'pago') {
        req.session.warning = 'Esta mensalidade já está paga.';
        return res.redirect('/mensalidades/' + mens.id);
      }

      await Mensalidade.update({
        data_pagamento,
        valor_pago: parseFloat(valor_pago),
        metodo_pagamento: 'dinheiro',
        status: 'pago',
        observacoes: observacoes || `Baixa manual em dinheiro registrada pelo administrador`
      }, { where: { id: req.params.id } });

      // Atualiza boleto vinculado, se existir
      await db.query(`UPDATE boletos SET status = 'pago' WHERE mensalidade_id = $1`, [req.params.id]);

      req.session.success = '✅ Pagamento em dinheiro registrado com sucesso!';
      res.redirect('/mensalidades/' + req.params.id);
    } catch (err) {
      console.error(err);
      req.session.error = 'Erro ao registrar pagamento: ' + err.message;
      res.redirect('/mensalidades/' + req.params.id + '/baixa-manual');
    }
  },

  // ─── GERAR MENSALIDADE MANUAL (admin) ───────────────────────────────────

  // POST /mensalidades/gerar
  gerar: async (req, res) => {
    try {
      const { matricula_id, aluno_id, mes_referencia, ano_referencia, valor, vencimento } = req.body;

      // Validações básicas
      if (!matricula_id || !aluno_id || !mes_referencia || !ano_referencia || !valor || !vencimento) {
        req.session.error = 'Preencha todos os campos obrigatórios.';
        return res.redirect('/mensalidades');
      }

      await Mensalidade.create({
        matricula_id: parseInt(matricula_id),
        aluno_id: parseInt(aluno_id),
        mes_referencia: parseInt(mes_referencia),
        ano_referencia: parseInt(ano_referencia),
        valor: parseFloat(valor),
        vencimento
      });

      req.session.success = '✅ Mensalidade gerada com sucesso!';
      res.redirect('/mensalidades');
    } catch (err) {
      if (err.code === '23505') req.session.error = '⚠️ Já existe mensalidade para este aluno neste mês/ano.';
      else req.session.error = 'Erro ao gerar mensalidade: ' + err.message;
      res.redirect('/mensalidades');
    }
  }
};

module.exports = mensalidadeController;
