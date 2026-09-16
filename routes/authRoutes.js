const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');

router.get('/login', authController.showLogin);
router.post('/login', (req, res) => authController.login(req, res));

router.get('/administrador', authController.showLoginPorPerfil('administrador'));
router.post('/administrador', authController.loginPorPerfil('admin', '/administrador'));
router.get('/professor', authController.showLoginPorPerfil('professor'));
router.post('/professor', authController.loginPorPerfil('professor', '/professor'));
router.get('/aluno', authController.showLoginPorPerfil('aluno'));
router.post('/aluno', authController.loginPorPerfil(['aluno', 'responsavel'], '/aluno'));
router.get('/alterar-senha', authController.showAlterarSenha);
router.post('/alterar-senha', authController.alterarSenha);

// Compatibilidade com endereços antigos: não exibem mais entradas próprias.
router.get(['/diretor', '/sec'], (req, res) => res.redirect('/administrador'));
router.post('/logout', authController.logout);

module.exports = router;
