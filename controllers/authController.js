const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const Usuario = require('../models/usuario');
const Professor = require('../models/professor');
const Aluno = require('../models/aluno');
const db = require('../utils/db');
const { enviarEmailRecuperacaoSenha, enviarCodigoRecuperacao } = require('../services/emailService');

const authController = {

  // GET /login — Exibe login
  showLogin: (req, res) => {
    if (req.session?.usuario) return res.redirect('/dashboard');
    res.render('auth/login', { title: 'Login — SEM' });
  },

  // Exibe uma entrada própria para cada área, mantendo a mesma autenticação.
  showLoginPorPerfil: (area) => (req, res) => {
    if (req.session?.usuario) return res.redirect('/dashboard');

    const areas = {
      administrador: {
        titulo: 'Área do Administrador',
        descricao: 'Acesse a gestão acadêmica e financeira da escola.',
        icone: 'bi-shield-lock-fill'
      },
      professor: {
        titulo: 'Área do Professor',
        descricao: 'Acesse suas turmas, diários e materiais.',
        icone: 'bi-person-workspace'
      },
      aluno: {
        titulo: 'Área do Aluno / Responsável',
        descricao: 'Acesse cursos, horários e mensalidades.',
        icone: 'bi-mortarboard-fill'
      }
    };

    const dados = areas[area];
    if (!dados) return res.redirect('/login');
    return res.render('auth/role-login', { title: `${dados.titulo} — SEM`, area, ...dados });
  },

  // POST /login — Processa login
  login: async (req, res, perfilEsperado = null, redirectErro = '/login') => {
    try {
      const { email, senha } = req.body;
      if (!email || !senha) {
        req.session.error = 'Informe e-mail e senha.';
        return res.redirect(redirectErro);
      }

      // Busca usuário
      const usuario = await Usuario.findOne({ where: { email: email.toLowerCase().trim() } });
      if (!usuario || !usuario.ativo) {
        req.session.error = 'E-mail ou senha inválidos.';
        return res.redirect(redirectErro);
      }

      let senhaValida = await bcrypt.compare(senha, usuario.senha);
      // Na senha provisória, aceita o CPF digitado com ou sem pontuação.
      if (!senhaValida && usuario.trocar_senha) {
        senhaValida = await bcrypt.compare(senha.replace(/\D/g, ''), usuario.senha);
      }
      if (!senhaValida) {
        req.session.error = 'E-mail ou senha inválidos.';
        return res.redirect(redirectErro);
      }

      const perfilPermitido = Array.isArray(perfilEsperado)
        ? perfilEsperado.includes(usuario.perfil)
        : usuario.perfil === perfilEsperado;
      if (perfilEsperado && !perfilPermitido) {
        req.session.error = 'Esta conta não tem permissão para acessar esta área.';
        return res.redirect(redirectErro);
      }

      // Salva sessão
      const urlOriginal = req.session.urlOriginal;
      await new Promise((resolve, reject) => req.session.regenerate(err => err ? reject(err) : resolve()));

      req.session.usuario = {
        id: usuario.id,
        nome: usuario.nome,
        email: usuario.email,
        perfil: usuario.perfil,
        trocar_senha: Boolean(usuario.trocar_senha),
      };

      // Se professor, busca dados do professor
      if (usuario.perfil === 'professor') {
        const prof = await Professor.findOne({ where: { usuario_id: usuario.id } });
        if (prof) req.session.professor_id = prof.id;
      }

      // Se aluno, busca dados do aluno
      if (usuario.perfil === 'aluno') {
        const aluno = await Aluno.findOne({ where: { usuario_id: usuario.id } });
        if (aluno) {
          req.session.aluno_id = aluno.id;
          req.session.usuarioFoto = aluno.foto_url || null;
          req.session.usuario.nome = aluno.nome || usuario.nome;
        }
      }

      if (usuario.trocar_senha) {
        req.session.warning = 'Para sua segurança, defina uma nova senha antes de continuar.';
        return res.redirect('/alterar-senha');
      }

      req.session.success = `Bem-vindo(a), ${usuario.nome}!`;
      return res.redirect(urlOriginal && urlOriginal.startsWith('/') ? urlOriginal : '/dashboard');

    } catch (err) {
      console.error('Erro no login:', err);
      req.session.error = 'Erro interno. Tente novamente.';
      return res.redirect(redirectErro);
    }
  },

  loginPorPerfil: (perfilEsperado, redirectErro) => (req, res) =>
    authController.login(req, res, perfilEsperado, redirectErro),

  // Primeiro acesso: substitui a senha provisória (CPF) por uma senha pessoal.
  showAlterarSenha: (req, res) => {
    if (!req.session?.usuario) {
      req.session.error = 'Faça login para alterar sua senha.';
      return res.redirect('/aluno');
    }
    return res.render('auth/change-password', {
      title: 'Definir nova senha — SEM',
      error: req.session.error || null,
    });
  },

  alterarSenha: async (req, res) => {
    try {
      if (!req.session?.usuario) return res.redirect('/aluno');

      const { senha_atual, nova_senha, confirmar_senha } = req.body;
      if (!senha_atual || !nova_senha || !confirmar_senha) {
        req.session.error = 'Preencha todos os campos.';
        return res.redirect('/alterar-senha');
      }
      if (nova_senha.length < 6) {
        req.session.error = 'A nova senha deve ter pelo menos 6 caracteres.';
        return res.redirect('/alterar-senha');
      }
      if (nova_senha !== confirmar_senha) {
        req.session.error = 'A confirmação não corresponde à nova senha.';
        return res.redirect('/alterar-senha');
      }

      const usuario = await Usuario.findByPk(req.session.usuario.id);
      let senhaAtualValida = usuario && await bcrypt.compare(senha_atual, usuario.senha);
      if (!senhaAtualValida && usuario?.trocar_senha) {
        senhaAtualValida = await bcrypt.compare(senha_atual.replace(/\D/g, ''), usuario.senha);
      }
      if (!senhaAtualValida) {
        req.session.error = 'A senha atual está incorreta.';
        return res.redirect('/alterar-senha');
      }

      await Usuario.update({ senha: await bcrypt.hash(nova_senha, 10), trocar_senha: false }, { where: { id: usuario.id } });
      req.session.usuario.trocar_senha = false;
      req.session.success = 'Senha alterada com sucesso. Seja bem-vindo(a)!';
      return res.redirect('/dashboard');
    } catch (err) {
      console.error('Erro ao alterar senha:', err);
      req.session.error = 'Não foi possível alterar a senha. Tente novamente.';
      return res.redirect('/alterar-senha');
    }
  },

  // ─── TROCAR SENHA (usuário já logado) ───────────────────────────────────────

  // GET /trocar-senha — Exibe formulário de troca voluntária
  showTrocarSenha: (req, res) => {
    if (!req.session?.usuario) {
      req.session.error = 'Faça login para trocar sua senha.';
      return res.redirect('/login');
    }
    return res.render('auth/trocar-senha', {
      title: 'Trocar Senha — SEM',
      usuario: req.session.usuario,
      error: req.session.error || null,
      success: req.session.success || null,
    });
  },

  // POST /trocar-senha — Processa troca voluntária
  trocarSenha: async (req, res) => {
    try {
      if (!req.session?.usuario) {
        req.session.error = 'Sessão expirada. Faça login novamente.';
        return res.redirect('/login');
      }

      const { senha_atual, nova_senha, confirmar_senha } = req.body;

      if (!senha_atual || !nova_senha || !confirmar_senha) {
        req.session.error = 'Preencha todos os campos.';
        return res.redirect('/trocar-senha');
      }
      if (nova_senha.length < 6) {
        req.session.error = 'A nova senha deve ter pelo menos 6 caracteres.';
        return res.redirect('/trocar-senha');
      }
      if (nova_senha !== confirmar_senha) {
        req.session.error = 'A confirmação não corresponde à nova senha.';
        return res.redirect('/trocar-senha');
      }

      const usuario = await Usuario.findByPk(req.session.usuario.id);
      if (!usuario) {
        req.session.error = 'Usuário não encontrado.';
        return res.redirect('/trocar-senha');
      }

      const senhaAtualValida = await bcrypt.compare(senha_atual, usuario.senha);
      if (!senhaAtualValida) {
        req.session.error = 'A senha atual está incorreta.';
        return res.redirect('/trocar-senha');
      }

      await Usuario.update(
        { senha: await bcrypt.hash(nova_senha, 10), trocar_senha: false },
        { where: { id: usuario.id } }
      );
      req.session.usuario.trocar_senha = false;
      req.session.success = 'Senha alterada com sucesso!';
      return res.redirect('/trocar-senha');
    } catch (err) {
      console.error('Erro ao trocar senha:', err);
      req.session.error = 'Não foi possível alterar a senha. Tente novamente.';
      return res.redirect('/trocar-senha');
    }
  },

  // ─── RECUPERAÇÃO DE SENHA (código por e-mail) ──────────────────────────────

  // GET /esqueci-senha — Tela para informar o e-mail
  showEsqueciSenha: (req, res) => {
    if (req.session?.usuario) return res.redirect('/dashboard');
    return res.render('auth/esqueci-senha', {
      title: 'Recuperar Senha — SEM',
      error: req.session.error || null,
      success: req.session.success || null,
    });
  },

  // POST /esqueci-senha — Gera código de 6 dígitos e envia por e-mail
  processarEsqueciSenha: async (req, res) => {
    try {
      const email = (req.body.email || '').trim().toLowerCase();
      if (!email) {
        req.session.error = 'Informe seu e-mail.';
        return res.redirect('/esqueci-senha');
      }

      const usuario = await Usuario.findOne({ where: { email } });

      if (!usuario || !usuario.ativo) {
        // Redireciona como se tivesse enviado para proteger a privacidade dos usuários
        req.session.success = 'Se este e-mail estiver cadastrado, o código de recuperação foi enviado.';
        return res.redirect(`/verificar-codigo?email=${encodeURIComponent(email)}`);
      }

      // Gera código numérico de 6 dígitos (ex: 482915)
      const codigo = Math.floor(100000 + Math.random() * 900000).toString();
      const expira = new Date(Date.now() + 15 * 60 * 1000); // 15 minutos

      await db.query(
        'UPDATE usuarios SET reset_token = $1, reset_token_expira = $2 WHERE id = $3',
        [codigo, expira, usuario.id]
      );

      // Envia o e-mail com o código de 6 dígitos
      try {
        await enviarCodigoRecuperacao(usuario.email, usuario.nome, codigo);
        req.session.success = `Código enviado para ${usuario.email}. Verifique sua caixa de entrada (e spam).`;
        return res.redirect(`/verificar-codigo?email=${encodeURIComponent(usuario.email)}`);
      } catch (emailErr) {
        console.error('Erro ao enviar e-mail com código:', emailErr.message);
        // Modo de teste na Vercel / ambiente sem SMTP externo: passa o código diretamente para teste
        req.session.codigoDev = codigo;
        req.session.success = 'Modo de Teste ativado: use o código gerado abaixo para testar!';
        return res.redirect(`/verificar-codigo?email=${encodeURIComponent(usuario.email)}&codigo_teste=${codigo}`);
      }
    } catch (err) {
      console.error('Erro ao processar esqueci-senha:', err);
      req.session.error = 'Erro interno. Tente novamente.';
      return res.redirect('/esqueci-senha');
    }
  },

  // GET /verificar-codigo — Tela para digitar o código de 6 dígitos
  showVerificarCodigo: (req, res) => {
    if (req.session?.usuario) return res.redirect('/dashboard');
    const email = (req.query.email || '').trim().toLowerCase();

    if (!email) {
      return res.redirect('/esqueci-senha');
    }

    // Pega código de teste da query (Vercel) ou da sessão
    const codigoDev = req.query.codigo_teste || req.session.codigoDev || null;
    delete req.session.codigoDev;

    return res.render('auth/verificar-codigo', {
      title: 'Verificar Código — SEM',
      email,
      codigoDev,
      error: req.session.error || null,
      success: req.session.success || null,
    });
  },

  // POST /verificar-codigo — Valida se o código de 6 dígitos está correto e dentro do prazo
  processarVerificarCodigo: async (req, res) => {
    try {
      const email = (req.body.email || '').trim().toLowerCase();
      const codigo = (req.body.codigo || '').trim().replace(/\D/g, '');

      if (!email) {
        req.session.error = 'E-mail não informado.';
        return res.redirect('/esqueci-senha');
      }

      if (!codigo || codigo.length !== 6) {
        req.session.error = 'Digite o código de 6 dígitos.';
        return res.redirect(`/verificar-codigo?email=${encodeURIComponent(email)}`);
      }

      const [rows] = await db.query(
        'SELECT id, nome, email FROM usuarios WHERE LOWER(email) = $1 AND reset_token = $2 AND reset_token_expira > NOW() AND ativo = true LIMIT 1',
        [email, codigo]
      );

      if (!rows.length) {
        req.session.error = 'Código incorreto ou expirado. Verifique os números digitados ou solicite um novo.';
        return res.redirect(`/verificar-codigo?email=${encodeURIComponent(email)}`);
      }

      const usuario = rows[0];

      // Autoriza a redefinição de senha na sessão por 15 minutos
      req.session.reset_autorizado = {
        usuarioId: usuario.id,
        email: usuario.email,
        expiraEm: Date.now() + 15 * 60 * 1000,
      };

      // Limpa o código para não poder ser reutilizado
      await db.query(
        'UPDATE usuarios SET reset_token = NULL, reset_token_expira = NULL WHERE id = $1',
        [usuario.id]
      );

      return res.redirect('/redefinir-senha');
    } catch (err) {
      console.error('Erro ao verificar código:', err);
      req.session.error = 'Erro interno ao validar código. Tente novamente.';
      return res.redirect('/esqueci-senha');
    }
  },

  // POST /reenviar-codigo — Reenvia um novo código de 6 dígitos
  reenviarCodigo: async (req, res) => {
    try {
      const email = (req.body.email || '').trim().toLowerCase();
      if (!email) {
        req.session.error = 'Informe seu e-mail.';
        return res.redirect('/esqueci-senha');
      }

      const usuario = await Usuario.findOne({ where: { email } });

      if (usuario && usuario.ativo) {
        const codigo = Math.floor(100000 + Math.random() * 900000).toString();
        const expira = new Date(Date.now() + 15 * 60 * 1000);

        await db.query(
          'UPDATE usuarios SET reset_token = $1, reset_token_expira = $2 WHERE id = $3',
          [codigo, expira, usuario.id]
        );

        try {
          await enviarCodigoRecuperacao(usuario.email, usuario.nome, codigo);
          req.session.success = 'Novo código enviado para seu e-mail!';
          return res.redirect(`/verificar-codigo?email=${encodeURIComponent(email)}`);
        } catch (emailErr) {
          console.error('Erro ao reenviar código:', emailErr.message);
          req.session.codigoDev = codigo;
          req.session.success = 'Novo código gerado com sucesso para teste!';
          return res.redirect(`/verificar-codigo?email=${encodeURIComponent(email)}&codigo_teste=${codigo}`);
        }
      } else {
        req.session.success = 'Se o e-mail estiver cadastrado, um novo código foi enviado.';
        return res.redirect(`/verificar-codigo?email=${encodeURIComponent(email)}`);
      }
    } catch (err) {
      console.error('Erro ao reenviar código:', err);
      req.session.error = 'Não foi possível reenviar o código. Tente novamente.';
      return res.redirect('/esqueci-senha');
    }
  },

  // GET /redefinir-senha — Tela para cadastrar a nova senha após validar o código
  showRedefinirSenha: async (req, res) => {
    // 1. Verifica se tem autorização válida na sessão (fluxo de código)
    const autorizacao = req.session.reset_autorizado;
    if (autorizacao && autorizacao.expiraEm > Date.now()) {
      return res.render('auth/redefinir-senha', {
        title: 'Redefinir Senha — SEM',
        token: null,
        email: autorizacao.email,
        error: req.session.error || null,
      });
    }

    // 2. Fallback: verificação via link com token na URL (se aplicável)
    const { token, email } = req.query;
    if (token && email) {
      try {
        const [rows] = await db.query(
          'SELECT * FROM usuarios WHERE LOWER(email) = $1 AND reset_token = $2 AND reset_token_expira > NOW() AND ativo = true LIMIT 1',
          [email.toLowerCase().trim(), token]
        );

        if (rows.length) {
          return res.render('auth/redefinir-senha', {
            title: 'Redefinir Senha — SEM',
            token,
            email: rows[0].email,
            error: req.session.error || null,
          });
        }
      } catch (err) {
        console.error('Erro ao validar token:', err);
      }
    }

    req.session.error = 'Sessão expirada ou acesso inválido. Solicite um novo código.';
    return res.redirect('/esqueci-senha');
  },

  // POST /redefinir-senha — Salva a nova senha
  processarRedefinirSenha: async (req, res) => {
    try {
      const { nova_senha, confirmar_senha, token, email: emailForm } = req.body;

      let usuarioId = null;

      // 1. Verifica se veio da sessão autorizada pelo código
      const autorizacao = req.session.reset_autorizado;
      if (autorizacao && autorizacao.expiraEm > Date.now()) {
        usuarioId = autorizacao.usuarioId;
      } else if (token && emailForm) {
        // 2. Fallback: via token no body
        const [rows] = await db.query(
          'SELECT id FROM usuarios WHERE LOWER(email) = $1 AND reset_token = $2 AND reset_token_expira > NOW() AND ativo = true LIMIT 1',
          [emailForm.toLowerCase().trim(), token]
        );
        if (rows.length) {
          usuarioId = rows[0].id;
        }
      }

      if (!usuarioId) {
        req.session.error = 'Sessão de redefinição expirada. Por favor, solicite um novo código.';
        return res.redirect('/esqueci-senha');
      }

      if (!nova_senha || nova_senha.length < 6) {
        req.session.error = 'A senha deve ter pelo menos 6 caracteres.';
        return res.redirect('/redefinir-senha');
      }

      if (nova_senha !== confirmar_senha) {
        req.session.error = 'A confirmação não corresponde à nova senha.';
        return res.redirect('/redefinir-senha');
      }

      const hash = await bcrypt.hash(nova_senha, 10);
      await db.query(
        'UPDATE usuarios SET senha = $1, reset_token = NULL, reset_token_expira = NULL, trocar_senha = false WHERE id = $2',
        [hash, usuarioId]
      );

      // Limpa a autorização da sessão
      delete req.session.reset_autorizado;

      req.session.success = 'Senha redefinida com sucesso! Faça login com sua nova senha.';
      return res.redirect('/login');
    } catch (err) {
      console.error('Erro ao redefinir senha:', err);
      req.session.error = 'Erro interno. Tente novamente.';
      return res.redirect('/redefinir-senha');
    }
  },

  // POST /logout — Encerra sessão
  logout: (req, res) => {
    req.session.destroy(() => {
      res.redirect('/');
    });
  }
};

module.exports = authController;
