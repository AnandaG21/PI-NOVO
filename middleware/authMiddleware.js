/**
 * Middleware de Autenticação e Autorização
 * Sistema Escola Musical (SEM)
 */
const authMiddleware = {

  // Verifica se o usuário está autenticado
  verificarAutenticacao: async (req, res, next) => {
    if (req.session && req.session.usuario) {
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
    req.session.urlOriginal = req.originalUrl;
    req.session.error = 'Faça login para acessar o sistema.';
    return res.redirect('/');
  },

  // Verifica permissão por perfil
  // perfisPermitidos: array de perfis permitidos, ex: ['admin', 'professor']
  verificarPermissao: (perfisPermitidos = []) => {
    return (req, res, next) => {
      if (!req.session || !req.session.usuario) {
        return res.redirect('/');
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
    res.locals.usuario   = usuario;
    res.locals.perfil    = usuario?.perfil || null;
    res.locals.isAdmin       = usuario?.perfil === 'admin';
    res.locals.isProfessor   = usuario?.perfil === 'professor';
    res.locals.isAluno       = usuario?.perfil === 'aluno';

    // Flash messages
    res.locals.success = req.session.success || null;
    res.locals.error   = req.session.error   || null;
    res.locals.warning = req.session.warning || null;
    res.locals.resetLink = req.session.resetLink || null;
    delete req.session.success;
    delete req.session.error;
    delete req.session.warning;
    delete req.session.resetLink;

    next();
  }
};

module.exports = authMiddleware;
