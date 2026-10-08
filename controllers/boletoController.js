const Boleto = require('../models/boleto');
const Mensalidade = require('../models/mensalidade');
const db = require('../utils/db');
const Responsavel = require('../models/responsavel');
const mercadoPagoService = require('../services/mercadoPagoService');

const boletoController = {

  listar: async (req, res) => {
    try {
      const { status, aluno_id } = req.query;
      const perfil = req.session.usuario.perfil;
      const where = {};
      if (status) where['b.status'] = status;
      if (perfil === 'aluno') where['b.aluno_id'] = req.session.aluno_id;
      if (perfil === 'responsavel') {
        const [boletos] = await db.query(`
          SELECT b.*, a.nome as aluno_nome, a.ra as aluno_ra, ms.mes_referencia, ms.ano_referencia,
                 t.nome as turma_nome, c.nome as curso_nome
          FROM boletos b
          JOIN alunos a ON b.aluno_id = a.id
          JOIN mensalidades ms ON b.mensalidade_id = ms.id
          JOIN matriculas mt ON ms.matricula_id = mt.id
          JOIN turmas t ON mt.turma_id = t.id
          JOIN cursos c ON t.curso_id = c.id
          WHERE b.aluno_id IN (SELECT aluno_id FROM responsavel_alunos WHERE responsavel_id = $1)
          ${status ? 'AND b.status = $2' : ''}
          ORDER BY b.vencimento DESC
        `, status ? [req.session.usuario.id, status] : [req.session.usuario.id]);
        return res.render('boletos/index', { title: 'Boletos', boletos, filtros: { status: status || '', aluno_id: '' } });
      }
      else if (aluno_id) where['b.aluno_id'] = parseInt(aluno_id);
      const boletos = await Boleto.findAll({ where });
      res.render('boletos/index', { title: 'Boletos', boletos, filtros: { status: status||'', aluno_id: aluno_id||'' } });
    } catch (err) {
      req.session.error = 'Erro ao listar boletos.';
      res.redirect('/dashboard');
    }
  },

  // POST /boletos/gerar/:mensalidadeId — Gera boleto a partir de mensalidade (com suporte a Mercado Pago)
  gerar: async (req, res) => {
    try {
      const mensId = req.params.mensalidadeId;
      const mens = await Mensalidade.findByPk(mensId);
      if (!mens) { req.session.error = 'Mensalidade não encontrada.'; return res.redirect('/mensalidades'); }
      const perfil = req.session.usuario.perfil;
      const semAcesso = (perfil === 'aluno' && Number(mens.aluno_id) !== Number(req.session.aluno_id))
        || (perfil === 'responsavel' && !await Responsavel.podeAcessarAluno(req.session.usuario.id, mens.aluno_id));
      if (semAcesso) {
        req.session.error = 'Acesso negado.';
        return res.redirect('/mensalidades');
      }

      // Verifica se já existe boleto para esta mensalidade
      const [existing] = await db.query('SELECT id FROM boletos WHERE mensalidade_id = $1', [mensId]);
      if (existing.length > 0) {
        req.session.warning = 'Boleto já gerado para esta mensalidade.';
        return res.redirect('/boletos/' + existing[0].id);
      }

      const baseUrl = `${req.protocol}://${req.get('host')}`;
      const resBoleto = await mercadoPagoService.gerarBoleto({
        mensalidade: mens,
        aluno: {
          nome: mens.aluno_nome,
          cpf: mens.aluno_cpf,
          email: mens.aluno_email,
          endereco: mens.aluno_endereco,
          numero: mens.aluno_numero,
          bairro: mens.aluno_bairro,
          cidade: mens.aluno_cidade,
          estado: mens.aluno_estado,
          cep: mens.aluno_cep
        },
        payerEmail: req.session.usuario ? req.session.usuario.email : null,
        baseUrl
      });

      const codigo = resBoleto.codigoBarras || Boleto.gerarCodigo(mensId, mens.aluno_id);
      const mesesNomes = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
      const descricao = `Mensalidade ${mesesNomes[mens.mes_referencia-1]}/${mens.ano_referencia} — ${mens.turma_nome || 'Turma'}`;

      const boleto = await Boleto.create({
        mensalidade_id: mensId,
        aluno_id: mens.aluno_id,
        codigo,
        valor: mens.valor,
        vencimento: mens.vencimento,
        descricao,
        pdf_url: resBoleto.pdfUrl,
        gateway_ref: resBoleto.paymentId
      });

      await Mensalidade.update({
        metodo_pagamento: 'boleto',
        gateway_ref: resBoleto.paymentId || mens.gateway_ref
      }, { where: { id: mensId } });

      req.session.success = resBoleto.pdfUrl 
        ? '✅ Boleto bancário emitido via Mercado Pago com sucesso!'
        : '✅ Boleto bancário gerado com sucesso!';
      res.redirect('/boletos/' + boleto.id);
    } catch (err) {
      console.error(err);
      req.session.error = 'Erro ao gerar boleto: ' + err.message;
      res.redirect('/mensalidades');
    }
  },

  // GET /boletos/:id — Visualiza/imprime boleto
  visualizar: async (req, res) => {
    try {
      const boleto = await Boleto.findByPk(req.params.id);
      if (!boleto) { req.session.error = 'Boleto não encontrado.'; return res.redirect('/boletos'); }
      const perfil = req.session.usuario.perfil;
      const semAcesso = (perfil === 'aluno' && Number(boleto.aluno_id) !== Number(req.session.aluno_id))
        || (perfil === 'responsavel' && !await Responsavel.podeAcessarAluno(req.session.usuario.id, boleto.aluno_id));
      if (semAcesso) {
        req.session.error = 'Acesso negado.';
        return res.redirect('/boletos');
      }
      // Atualiza status se vencido
      if (boleto.status === 'aberto' && new Date(boleto.vencimento) < new Date()) {
        await Boleto.update({ status: 'vencido' }, { where: { id: boleto.id } });
        boleto.status = 'vencido';
      }
      res.render('boletos/show', { title: 'Boleto #' + boleto.codigo, boleto });
    } catch (err) {
      req.session.error = 'Erro ao carregar boleto.';
      res.redirect('/boletos');
    }
  }
};

module.exports = boletoController;
