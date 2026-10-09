const bcrypt = require('bcryptjs');
const Usuario = require('../models/usuario');
const Professor = require('../models/professor');
const Aluno = require('../models/aluno');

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
    return res.render('auth/change-password', { title: 'Definir nova senha — SEM' });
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

  // POST /logout — Encerra sessão
  logout: (req, res) => {
    req.session.destroy(() => {
      res.redirect('/');
    });
  }
};

module.exports = authController;
