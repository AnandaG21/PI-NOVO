const Mensalidade = require('../models/mensalidade');
const Boleto = require('../models/boleto');
const Matricula = require('../models/matricula');
const Aluno = require('../models/aluno');
const Curso = require('../models/curso');
const db = require('../utils/db');
const Responsavel = require('../models/responsavel');
const mercadoPagoService = require('../services/mercadoPagoService');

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
      const { status, aluno_id, mes, ano, search, curso_id } = req.query;
      const perfil = req.session.usuario.perfil;

      let sql = `
        SELECT ms.*, a.nome as aluno_nome, a.ra as aluno_ra, a.foto_url as aluno_foto,
               mt.numero as matricula_numero, t.nome as turma_nome, c.nome as curso_nome, c.id as curso_id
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
      if (curso_id) { params.push(curso_id); sql += ` AND c.id = $${params.length}`; }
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

      mensalidades.forEach(m => {
        const encargos = Mensalidade.calcularEncargos(m);
        Object.assign(m, encargos);
      });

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

      const cursos = await Curso.findAll({ where: { status: 'ativo' } });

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
        title: 'Mensalidades', mensalidades, resumo, alunos, matriculas, cursos,
        filtros: { status: status || '', aluno_id: aluno_id || '', curso_id: curso_id || '', mes: mes || '', ano: ano || new Date().getFullYear(), search: search || '' }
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
      const encargos = Mensalidade.calcularEncargos(mens);
      Object.assign(mens, encargos);
      res.render('mensalidades/show', { title: 'Mensalidade', mens, encargos });
    } catch (err) { console.error(err); req.session.error = 'Erro.'; res.redirect('/mensalidades'); }
  },

  // GET /mensalidades/:id/editar
  editar: async (req, res) => {
    try {
      const [rows] = await db.query(`
        SELECT ms.*, a.nome as aluno_nome 
        FROM mensalidades ms 
        JOIN alunos a ON ms.aluno_id = a.id 
        WHERE ms.id = $1
      `, [req.params.id]);
      if (rows.length === 0) {
        req.session.error = 'Mensalidade não encontrada.';
        return res.redirect('/mensalidades');
      }
      res.render('mensalidades/form', { title: 'Editar Mensalidade', mens: rows[0] });
    } catch (err) {
      console.error(err);
      req.session.error = 'Erro ao carregar formulário de edição.';
      res.redirect('/mensalidades');
    }
  },

  // PUT /mensalidades/:id
  atualizar: async (req, res) => {
    try {
      const { valor, vencimento, status } = req.body;
      await db.query(`
        UPDATE mensalidades 
        SET valor = $1, vencimento = $2, status = $3, updated_at = NOW() 
        WHERE id = $4
      `, [valor, vencimento, status, req.params.id]);
      
      req.session.success = 'Mensalidade atualizada com sucesso!';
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
      // Admin vê tela de baixa manual com todos os métodos
      if (req.session.usuario && req.session.usuario.perfil === 'admin') {
        return res.redirect('/mensalidades/' + mens.id + '/baixa-manual');
      }
      const encargos = Mensalidade.calcularEncargos(mens);
      Object.assign(mens, encargos);
      const mpConfigured = mercadoPagoService.isConfigured();
      res.render('mensalidades/pagar', { title: 'Pagar Mensalidade', mens, encargos, mpConfigured });
    } catch (err) { console.error(err); req.session.error = 'Erro.'; res.redirect('/mensalidades'); }
  },

  // POST /mensalidades/:id/pix — Redireciona para o Checkout Pro oficial do Mercado Pago (modo Pix)
  gerarPix: async (req, res) => {
    return res.redirect('/mensalidades/' + req.params.id + '/checkout-pro?metodo=pix');
  },

  // GET /mensalidades/:id/cartao — Redireciona para o Checkout Pro oficial do Mercado Pago (modo Cartão)
  formCartao: async (req, res) => {
    return res.redirect('/mensalidades/' + req.params.id + '/checkout-pro?metodo=cartao');
  },

  // POST /mensalidades/:id/cartao — Processa pagamento com cartão (simulado)
  processarCartao: async (req, res) => {
    try {
      const mens = await Mensalidade.findByPk(req.params.id);
      if (!mens) { req.session.error = 'Não encontrada.'; return res.redirect('/mensalidades'); }
      if (!await podAcessar(req, mens)) { req.session.error = 'Acesso negado.'; return res.redirect('/mensalidades'); }
      if (mens.status === 'pago') {
        req.session.warning = 'Esta mensalidade já está paga.';
        return res.redirect('/mensalidades/' + mens.id);
      }

      const { numero_cartao, nome_cartao, validade, cvv, tipo_cartao, parcelas } = req.body;

      // Validações no servidor
      const numLimpo = (numero_cartao || '').replace(/\s/g, '');
      if (numLimpo.length < 13 || numLimpo.length > 19) {
        req.session.error = 'Número do cartão inválido.';
        return res.redirect('/mensalidades/' + mens.id + '/cartao');
      }
      if (!nome_cartao || nome_cartao.trim().length < 3) {
        req.session.error = 'Nome do titular inválido.';
        return res.redirect('/mensalidades/' + mens.id + '/cartao');
      }
      if (!validade || !/^\d{2}\/\d{2}$/.test(validade)) {
        req.session.error = 'Data de validade inválida.';
        return res.redirect('/mensalidades/' + mens.id + '/cartao');
      }
      if (!cvv || cvv.length < 3) {
        req.session.error = 'CVV inválido.';
        return res.redirect('/mensalidades/' + mens.id + '/cartao');
      }

      // Detectar bandeira
      let bandeira = 'cartao';
      if (/^4/.test(numLimpo)) bandeira = 'visa';
      else if (/^5[1-5]/.test(numLimpo) || /^2[2-7]/.test(numLimpo)) bandeira = 'mastercard';
      else if (/^(636|504|509|650|6516|6550)/.test(numLimpo)) bandeira = 'elo';

      const metodo = tipo_cartao === 'debito' ? 'cartao_debito' : 'cartao_credito';
      const numParcelas = tipo_cartao === 'debito' ? 1 : parseInt(parcelas) || 1;
      const hoje = new Date().toISOString().slice(0, 10);
      const ultimos4 = numLimpo.slice(-4);
      const transRef = 'TXN' + Date.now().toString(36).toUpperCase();

      const encargos = Mensalidade.calcularEncargos(mens);
      const valorCobrado = encargos.valorTotal;
      let obsExtra = `Pagamento ${metodo === 'cartao_debito' ? 'Débito' : 'Crédito'} ${bandeira.toUpperCase()} final ${ultimos4}` +
                     (numParcelas > 1 ? ` em ${numParcelas}x` : '') +
                     ` — Transação ${transRef} em ${hoje}`;
      if (encargos.estaVencido) {
        obsExtra += ` | Vencida há ${encargos.diasAtraso} dia(s) com multa R$${encargos.valorMulta.toFixed(2)} e juros R$${encargos.valorJuros.toFixed(2)}`;
      }

      await Mensalidade.update({
        status: 'pago',
        data_pagamento: hoje,
        valor_pago: valorCobrado,
        metodo_pagamento: metodo,
        gateway_ref: transRef,
        observacoes: obsExtra
      }, { where: { id: mens.id } });

      // Atualiza boleto vinculado, se existir
      await db.query(`UPDATE boletos SET status = 'pago' WHERE mensalidade_id = $1`, [mens.id]);

      req.session.success = `✅ Pagamento via ${metodo === 'cartao_debito' ? 'Débito' : 'Crédito'} aprovado! Cartão ${bandeira.toUpperCase()} final ${ultimos4}` +
                            (numParcelas > 1 ? ` — ${numParcelas}x sem juros` : '');
      const isAlunoOuResp = req.session?.usuario?.perfil === 'aluno' || req.session?.usuario?.perfil === 'responsavel';
      res.redirect(isAlunoOuResp ? '/dashboard' : '/mensalidades/' + mens.id);
    } catch (err) {
      console.error(err);
      req.session.error = 'Erro ao processar pagamento com cartão: ' + err.message;
      res.redirect('/mensalidades/' + req.params.id + '/cartao');
    }
  },

  // POST /mensalidades/:id/confirmar — Confirma pagamento digital (simula webhook)
  confirmarPagamento: async (req, res) => {
    try {
      const mens = await Mensalidade.findByPk(req.params.id);
      if (!mens) { req.session.error = 'Não encontrada.'; return res.redirect('/mensalidades'); }
      if (!await podAcessar(req, mens)) { req.session.error = 'Acesso negado.'; return res.redirect('/mensalidades'); }
      if (mens.status === 'pago') {
        req.session.warning = 'Esta mensalidade já está paga.';
        return res.redirect((req.session?.usuario?.perfil === 'aluno' || req.session?.usuario?.perfil === 'responsavel') ? '/dashboard' : '/mensalidades/' + mens.id);
      }

      const metodo = req.body.metodo || mens.metodo_pagamento || 'pix';
      const hoje = new Date().toISOString().slice(0, 10);
      const encargos = Mensalidade.calcularEncargos(mens);
      const valorCobrado = encargos.valorTotal;
      let obsExtra = `Pagamento ${metodo.toUpperCase()} confirmado automaticamente em ${hoje}`;
      if (encargos.estaVencido) {
        obsExtra += ` | Vencida há ${encargos.diasAtraso} dia(s) com multa R$${encargos.valorMulta.toFixed(2)} e juros R$${encargos.valorJuros.toFixed(2)}`;
      }

      await Mensalidade.update({
        status: 'pago',
        data_pagamento: hoje,
        valor_pago: valorCobrado,
        metodo_pagamento: metodo,
        observacoes: obsExtra
      }, { where: { id: mens.id } });

      // Atualiza boleto vinculado, se existir
      await db.query(`UPDATE boletos SET status = 'pago' WHERE mensalidade_id = $1`, [mens.id]);

      req.session.success = `✅ Pagamento via ${metodo.toUpperCase()} confirmado com sucesso!`;
      const isAlunoOuResp = req.session?.usuario?.perfil === 'aluno' || req.session?.usuario?.perfil === 'responsavel';
      res.redirect(isAlunoOuResp ? '/dashboard' : '/mensalidades/' + mens.id);
    } catch (err) {
      console.error(err);
      req.session.error = 'Erro ao confirmar pagamento: ' + err.message;
      res.redirect('/mensalidades');
    }
  },

  // GET /mensalidades/:id/checkout-pro — Checkout Pro oficial do Mercado Pago
  // Com ?json=1 retorna { preferenceId, publicKey } para abrir modal no frontend
  checkoutPro: async (req, res) => {
    try {
      const mens = await Mensalidade.findByPk(req.params.id);
      if (!mens) { req.session.error = 'Não encontrada.'; return res.redirect('/mensalidades'); }
      if (!await podAcessar(req, mens)) { req.session.error = 'Acesso negado.'; return res.redirect('/mensalidades'); }
      if (mens.status === 'pago') {
        if (req.query.json) return res.json({ erro: 'already_paid' });
        req.session.warning = 'Esta mensalidade já está paga.';
        return res.redirect('/mensalidades/' + mens.id);
      }

      if (!mercadoPagoService.isConfigured()) {
        if (req.query.json) return res.json({ erro: 'not_configured' });
        req.session.warning = 'ℹ️ Para usar o Checkout Pro defina MP_ACCESS_TOKEN no arquivo .env.';
        return res.redirect('/mensalidades/' + mens.id + '/pagar');
      }

      const host = req.get('host') || 'localhost:3000';
      const protocol = host.includes('localhost') || host.includes('127.0.0.1') ? 'http' : 'https';
      const baseUrl = `${protocol}://${host}`;

      const encargos = Mensalidade.calcularEncargos(mens);
      Object.assign(mens, encargos);

      const prefRes = await mercadoPagoService.criarPreferenciaCheckoutPro({
        mensalidade: mens,
        aluno: {
          nome: mens.aluno_nome,
          email: mens.aluno_email || (req.session?.usuario?.email) || 'aluno@escolamusical.com.br',
          cpf: mens.aluno_cpf,
          endereco: mens.aluno_endereco,
          numero: mens.aluno_numero,
          bairro: mens.aluno_bairro,
          cidade: mens.aluno_cidade,
          estado: mens.aluno_estado,
          cep: mens.aluno_cep
        },
        baseUrl,
        metodo: req.query.metodo || null
      });

      if (!prefRes.sucesso) {
        if (req.query.json) return res.json({ erro: prefRes.mensagem });
        req.session.error = prefRes.mensagem;
        return res.redirect('/mensalidades/' + mens.id + '/pagar');
      }

      try {
        await Mensalidade.update({
          gateway_ref: prefRes.preferenceId,
          payment_url: prefRes.initPoint || prefRes.sandboxInitPoint
        }, { where: { id: mens.id } });
      } catch (dbErr) {
        console.warn('⚠️ Não foi possível salvar gateway_ref na mensalidade:', dbErr.message);
      }

      // Modo AJAX → retorna JSON com link direto para o Mercado Pago
      if (req.query.json) {
        const isSandbox = (process.env.MP_ACCESS_TOKEN || '').startsWith('TEST-');
        const publicKey = mercadoPagoService.getPublicKey();
        return res.json({
          preferenceId: prefRes.preferenceId,
          publicKey,
          initPoint: prefRes.initPoint,
          sandboxInitPoint: prefRes.sandboxInitPoint,
          sandboxMode: isSandbox,
          useModal: false
        });
      }

      // Fallback: redireciona direto para o link do MP
      const urlDestino = (process.env.MP_ACCESS_TOKEN || '').startsWith('TEST-') && prefRes.sandboxInitPoint
        ? prefRes.sandboxInitPoint
        : prefRes.initPoint;
      return res.redirect(urlDestino);
    } catch (err) {
      console.error('Erro no Checkout Pro:', err);
      if (req.query.json) return res.json({ erro: err.message });
      req.session.error = 'Erro ao conectar com Mercado Pago: ' + err.message;
      res.redirect('/mensalidades/' + req.params.id + '/pagar');
    }
  },

  // GET /mensalidades/:id/retorno-mp — Redirecionamento de retorno após pagamento no Mercado Pago
  retornoMp: async (req, res) => {
    try {
      const { id } = req.params;
      const { status, collection_status, payment_id } = req.query;
      const mens = await Mensalidade.findByPk(id);
      const isAlunoOuResp = req.session?.usuario?.perfil === 'aluno' || req.session?.usuario?.perfil === 'responsavel';
      const redirectDest = isAlunoOuResp ? '/dashboard' : '/mensalidades/' + (mens ? mens.id : id);

      if (!mens) { 
        req.session.error = 'Mensalidade não encontrada.'; 
        return res.redirect(redirectDest); 
      }

      const statusAprovado = status === 'approved' || collection_status === 'approved' || status === 'success';
      if (statusAprovado && mens.status !== 'pago') {
        const hoje = new Date().toISOString().slice(0, 10);
        const encargos = Mensalidade.calcularEncargos(mens);
        const valorFinal = encargos.valorTotal;
        let obsExtra = `Pagamento aprovado via Mercado Pago (Ref: ${payment_id || 'Checkout'}) em ${hoje}`;
        if (encargos.estaVencido) {
          obsExtra += ` | Vencida há ${encargos.diasAtraso} dia(s) com multa R$${encargos.valorMulta.toFixed(2)} e juros R$${encargos.valorJuros.toFixed(2)}`;
        }

        await Mensalidade.update({
          status: 'pago',
          data_pagamento: hoje,
          valor_pago: valorFinal,
          metodo_pagamento: 'mercadopago',
          gateway_ref: payment_id ? String(payment_id) : mens.gateway_ref,
          observacoes: obsExtra
        }, { where: { id: mens.id } });

        await db.query(`UPDATE boletos SET status = 'pago' WHERE mensalidade_id = $1`, [mens.id]);
        req.session.success = '🎉 Pagamento aprovado com sucesso pelo Mercado Pago!';
      } else if (status === 'pending') {
        req.session.info = '⏳ Seu pagamento no Mercado Pago está sendo processado.';
      } else {
        req.session.warning = 'O pagamento ainda não foi concluído ou foi cancelado no Mercado Pago.';
      }

      return res.redirect(redirectDest);
    } catch (err) {
      console.error('Erro no retorno do Mercado Pago:', err);
      const isAlunoOuResp = req.session?.usuario?.perfil === 'aluno' || req.session?.usuario?.perfil === 'responsavel';
      return res.redirect(isAlunoOuResp ? '/dashboard' : '/mensalidades/' + req.params.id);
    }
  },

  // GET /mensalidades/:id/verificar-status — API para checagem em tempo real (Pix / Webhook polling)
  verificarStatus: async (req, res) => {
    try {
      const mens = await Mensalidade.findByPk(req.params.id);
      if (!mens) return res.status(404).json({ error: 'Mensalidade não encontrada' });

      const isAlunoOuResp = req.session?.usuario?.perfil === 'aluno' || req.session?.usuario?.perfil === 'responsavel';
      const redirectDest = isAlunoOuResp ? '/dashboard' : '/mensalidades/' + mens.id;

      if (mens.status === 'pago') {
        return res.json({ pago: true, status: 'pago', redirect: redirectDest });
      }

      // Se tiver ID de pagamento no Mercado Pago, consulta na API do MP
      if (mens.gateway_ref && !String(mens.gateway_ref).startsWith('MP-SIM-') && !String(mens.gateway_ref).startsWith('TXN')) {
        const mpData = await mercadoPagoService.consultarPagamento(mens.gateway_ref);
        if (mpData && mpData.status === 'approved') {
          const hoje = new Date().toISOString().slice(0, 10);
          const encargos = Mensalidade.calcularEncargos(mens);
          const valorFinal = encargos.valorTotal;
          let obsExtra = `Aprovado via Mercado Pago API em ${hoje}`;
          if (encargos.estaVencido) {
            obsExtra += ` | Vencida há ${encargos.diasAtraso} dia(s) com multa R$${encargos.valorMulta.toFixed(2)} e juros R$${encargos.valorJuros.toFixed(2)}`;
          }

          await Mensalidade.update({
            status: 'pago',
            data_pagamento: hoje,
            valor_pago: valorFinal,
            metodo_pagamento: mpData.payment_method_id || 'pix',
            observacoes: obsExtra
          }, { where: { id: mens.id } });

          await db.query(`UPDATE boletos SET status = 'pago' WHERE mensalidade_id = $1`, [mens.id]);
          return res.json({ pago: true, status: 'pago', redirect: redirectDest });
        }
      }

      return res.json({ pago: false, status: mens.status });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  },

  // POST /webhook/mercadopago — Webhook oficial para notificações IPN
  webhookMp: async (req, res) => {
    try {
      const { type, data, action } = req.body || {};
      const paymentId = data?.id || req.query['data.id'] || req.query.id;

      if ((type === 'payment' || action?.includes('payment')) && paymentId) {
        const mpPayment = await mercadoPagoService.consultarPagamento(paymentId);
        if (mpPayment && mpPayment.status === 'approved') {
          const mensId = mpPayment.external_reference;
          if (mensId) {
            const mens = await Mensalidade.findByPk(mensId);
            if (mens && mens.status !== 'pago') {
              const hoje = new Date().toISOString().slice(0, 10);
              await Mensalidade.update({
                status: 'pago',
                data_pagamento: hoje,
                valor_pago: parseFloat(mens.valor),
                metodo_pagamento: mpPayment.payment_method_id || 'mercadopago',
                gateway_ref: String(paymentId),
                observacoes: `Aprovado via Webhook Mercado Pago em ${hoje}`
              }, { where: { id: mens.id } });
              await db.query(`UPDATE boletos SET status = 'pago' WHERE mensalidade_id = $1`, [mens.id]);
              console.log(`✅ [Webhook MP] Mensalidade #${mensId} marcada como paga!`);
            }
          }
        }
      }
      return res.status(200).send('OK');
    } catch (err) {
      console.error('❌ [Webhook MP] Erro:', err.message);
      return res.status(200).send('OK');
    }
  },

  // ─── FLUXO FÍSICO: Baixa Manual (admin) — todos os métodos ─────────────

  // GET /mensalidades/:id/baixa-manual
  formBaixaManual: async (req, res) => {
    try {
      const mens = await Mensalidade.findByPk(req.params.id);
      if (!mens) { req.session.error = 'Não encontrada.'; return res.redirect('/mensalidades'); }
      if (mens.status === 'pago') {
        req.session.warning = 'Esta mensalidade já está paga.';
        return res.redirect('/mensalidades/' + mens.id);
      }
      res.render('mensalidades/receber', { title: 'Registrar Pagamento', mens });
    } catch (err) { console.error(err); req.session.error = 'Erro.'; res.redirect('/mensalidades'); }
  },

  // POST /mensalidades/:id/baixa-manual — Registra pagamento em qualquer método
  baixaManual: async (req, res) => {
    try {
      const { data_pagamento, valor_pago, observacoes, metodo_pagamento,
              bandeira_cartao, parcelas_cartao } = req.body;
      const mens = await Mensalidade.findByPk(req.params.id);
      if (!mens) { req.session.error = 'Não encontrada.'; return res.redirect('/mensalidades'); }
      if (mens.status === 'pago') {
        req.session.warning = 'Esta mensalidade já está paga.';
        return res.redirect('/mensalidades/' + mens.id);
      }

      const metodo = metodo_pagamento || 'dinheiro';
      const encargos = Mensalidade.calcularEncargos(mens);
      const valorPagoFinal = parseFloat(valor_pago) || encargos.valorTotal;

      let obsJuros = '';
      if (encargos.estaVencido) {
        obsJuros = ` | Vencida há ${encargos.diasAtraso} dia(s): multa R$${encargos.valorMulta.toFixed(2)} + juros R$${encargos.valorJuros.toFixed(2)}`;
      }

      // Descrição completa do método
      const metodosLabel = {
        dinheiro: 'Dinheiro (espécie)',
        pix: 'Pix',
        cartao_credito: 'Cartão de Crédito',
        cartao_debito: 'Cartão de Débito',
        transferencia: 'Transferência bancária (TED/DOC)',
        boleto: 'Boleto bancário'
      };
      const metodoLabel = metodosLabel[metodo] || metodo;
      let detalhesCartao = '';
      if (metodo === 'cartao_credito' && bandeira_cartao) {
        const parc = parseInt(parcelas_cartao) || 1;
        detalhesCartao = ` — ${bandeira_cartao}${parc > 1 ? ` em ${parc}x` : ''}`;
      } else if (metodo === 'cartao_debito' && bandeira_cartao) {
        detalhesCartao = ` — ${bandeira_cartao}`;
      }

      const hoje_iso = hoje.toISOString().slice(0, 10);
      const obsBase = observacoes
        ? observacoes
        : `Baixa manual via ${metodoLabel}${detalhesCartao} registrada pelo administrador em ${hoje_iso}`;

      await Mensalidade.update({
        data_pagamento: data_pagamento || hoje_iso,
        valor_pago: valorPagoFinal,
        metodo_pagamento: metodo,
        status: 'pago',
        observacoes: obsBase + obsJuros
      }, { where: { id: req.params.id } });

      // Atualiza boleto vinculado, se existir
      await db.query(`UPDATE boletos SET status = 'pago' WHERE mensalidade_id = $1`, [req.params.id]);

      const icones = { dinheiro:'💵', pix:'📱', cartao_credito:'💳', cartao_debito:'💳', transferencia:'🏦', boleto:'🏧' };
      req.session.success = `${icones[metodo]||'✅'} Pagamento via ${metodoLabel}${detalhesCartao} registrado com sucesso!`;
      const destino = req.headers.referer || ('/mensalidades/' + req.params.id);
      res.redirect(destino);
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
