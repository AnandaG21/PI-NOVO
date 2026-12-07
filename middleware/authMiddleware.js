/**
 * Middleware de Autenticação e Autorização
 * Sistema Escola Musical (SEM)
 */
const db = require('../utils/db');

const authMiddleware = {

  // Verifica se o usuário está autenticado e revalida status/perfil no banco
  verificarAutenticacao: async (req, res, next) => {
    if (req.session && req.session.usuario) {
      try {
        const [rows] = await db.query(
          'SELECT id, nome, email, perfil, ativo, trocar_senha FROM usuarios WHERE id = $1 LIMIT 1',
          [req.session.usuario.id]
        );
        const usuarioAtual = rows[0];
        if (!usuarioAtual || !usuarioAtual.ativo) {
          return req.session.destroy(() => {
            res.clearCookie('connect.sid');
            return res.redirect('/login');
          });
        }
        // Mantém perfil e flag trocar_senha sincronizados com o banco
        req.session.usuario.perfil = usuarioAtual.perfil;
        req.session.usuario.email = usuarioAtual.email;
        req.session.usuario.trocar_senha = Boolean(usuarioAtual.trocar_senha);
        if (usuarioAtual.perfil !== 'aluno' && usuarioAtual.nome) {
          req.session.usuario.nome = usuarioAtual.nome;
        }
      } catch (dbErr) {
        console.error('Erro ao revalidar sessão:', dbErr.message);
      }

      req.user = req.session.usuario;
      if (req.session.usuario.trocar_senha) {
        req.session.warning = 'Defina uma nova senha para continuar usando o sistema.';
        return res.redirect('/alterar-senha');
      }

      // Se for aluno, garante que foto e ID do aluno estão sincronizados
      if (req.session.usuario.perfil === 'aluno' && req.session.usuarioFoto === undefined) {
        try {
          const Aluno = require('../models/aluno');
          const aluno = await Aluno.findOne({ where: { usuario_id: req.session.usuario.id } });
          if (aluno) {
            req.session.aluno_id = aluno.id;
            req.session.usuarioFoto = aluno.foto_url || null;
            if (aluno.nome) req.session.usuario.nome = aluno.nome;
          } else {
            req.session.usuarioFoto = null;
          }
        } catch (e) {
          req.session.usuarioFoto = null;
        }
      }

      // Formata nome (primeiro + último) e foto para o header
      const partes = (req.session.usuario.nome || '').trim().split(' ').filter(Boolean);
      res.locals.usuarioNome = partes.length > 1
        ? partes[0] + ' ' + partes[partes.length - 1]
        : partes[0] || '';
      res.locals.usuarioPerfil = req.session.usuario.perfil || '';
      res.locals.usuarioFoto = req.session.usuarioFoto || null;

      return next();
    }
    if (req.session) {
      req.session.urlOriginal = req.originalUrl;
      req.session.error = 'Faça login para acessar o sistema.';
    }
    return res.redirect('/login');
  },

  // Verifica permissão por perfil
  verificarPermissao: (perfisPermitidos = []) => {
    return (req, res, next) => {
      if (!req.session || !req.session.usuario) {
        return res.redirect('/login');
      }
      const perfil = req.session.usuario.perfil;
      if (perfisPermitidos.length === 0 || perfisPermitidos.includes(perfil)) {
        return next();
      }
      req.session.error = 'Acesso negado. Você não tem permissão para acessar esta página.';
      return res.redirect('/dashboard');
    };
  },

  // Apenas admin
  apenasAdmin: (req, res, next) => {
    if (req.session?.usuario?.perfil === 'admin') return next();
    req.session.error = 'Acesso restrito ao administrador.';
    return res.redirect('/dashboard');
  },

  // Registros pedagógicos são lançados exclusivamente pelo professor.
  apenasProfessor: (req, res, next) => {
    if (req.session?.usuario?.perfil === 'professor') return next();
    req.session.error = 'Apenas professores podem registrar ou alterar informações pedagógicas.';
    return res.redirect('/dashboard');
  },

  // Admin ou professor
  adminOuProfessor: (req, res, next) => {
    const perfil = req.session?.usuario?.perfil;
    if (['admin', 'professor'].includes(perfil)) return next();
    req.session.error = 'Acesso negado.';
    return res.redirect('/dashboard');
  },

  // Admin ou aluno
  adminOuAluno: (req, res, next) => {
    const perfil = req.session?.usuario?.perfil;
    if (['admin', 'aluno'].includes(perfil)) return next();
    req.session.error = 'Acesso negado.';
    return res.redirect('/dashboard');
  },

  // Administrador, aluno ou responsável (restrições por aluno são aplicadas nos controllers).
  adminAlunoOuResponsavel: (req, res, next) => {
    const perfil = req.session?.usuario?.perfil;
    if (['admin', 'aluno', 'responsavel'].includes(perfil)) return next();
    req.session.error = 'Acesso negado.';
    return res.redirect('/dashboard');
  },

  // Personaliza variáveis locais para as views (perfil, flash, etc.)
  personalizarInterface: (req, res, next) => {
    const usuario = req.session?.usuario || null;
    res.locals.usuario       = usuario;
    res.locals.perfil        = usuario?.perfil || null;
    res.locals.isAdmin       = usuario?.perfil === 'admin';
    res.locals.isProfessor   = usuario?.perfil === 'professor';
    res.locals.isAluno       = usuario?.perfil === 'aluno';
    res.locals.isResponsavel = usuario?.perfil === 'responsavel';

    // Flash messages
    res.locals.success = req.session?.success || null;
    res.locals.error   = req.session?.error   || null;
    res.locals.warning = req.session?.warning || null;
    if (req.session) {
      delete req.session.success;
      delete req.session.error;
      delete req.session.warning;
    }

    next();
  }
};

module.exports = authMiddleware;
