const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const authMiddleware = require('../middleware/authMiddleware');

router.get('/login', authController.showLogin);
router.post('/login', (req, res) => authController.login(req, res));

router.get('/administrador', authController.showLoginPorPerfil('administrador'));
router.post('/administrador', authController.loginPorPerfil('admin', '/administrador'));
router.get('/professor', authController.showLoginPorPerfil('professor'));
router.post('/professor', authController.loginPorPerfil('professor', '/professor'));
router.get('/aluno', authController.showLoginPorPerfil('aluno'));
router.post('/aluno', authController.loginPorPerfil(['aluno', 'responsavel'], '/aluno'));

// Primeiro acesso / senha provisória
router.get('/alterar-senha', authController.showAlterarSenha);
router.post('/alterar-senha', authController.alterarSenha);

// Troca voluntária de senha (usuário logado)
router.get('/trocar-senha', authMiddleware.verificarAutenticacao, authController.showTrocarSenha);
router.post('/trocar-senha', authMiddleware.verificarAutenticacao, authController.trocarSenha);

// Recuperação de senha (esqueci minha senha com código por e-mail)
router.get('/esqueci-senha', authController.showEsqueciSenha);
router.post('/esqueci-senha', authController.processarEsqueciSenha);
router.get('/verificar-codigo', authController.showVerificarCodigo);
router.post('/verificar-codigo', authController.processarVerificarCodigo);
router.post('/reenviar-codigo', authController.reenviarCodigo);
router.get('/redefinir-senha', authController.showRedefinirSenha);
router.post('/redefinir-senha', authController.processarRedefinirSenha);

// Compatibilidade com endereços antigos: não exibem mais entradas próprias.
router.get(['/diretor', '/sec'], (req, res) => res.redirect('/administrador'));
router.post('/logout', authController.logout);

module.exports = router;
