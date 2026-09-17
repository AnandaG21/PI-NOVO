const express = require("express");
const router = express.Router();
const c = require("../controllers/mensalidadeController");
const { apenasAdmin, adminAlunoOuResponsavel } = require("../middleware/authMiddleware");

// Listagem e geração
router.get("/", adminAlunoOuResponsavel, c.listar);
router.post("/gerar", apenasAdmin, c.gerar);

// Visualizar detalhes
router.get("/:id", adminAlunoOuResponsavel, c.visualizar);

// ─── Edição (somente admin) ──────────────────────────────────────────────────
router.get("/:id/editar", apenasAdmin, c.formEditar);
router.put("/:id", apenasAdmin, c.atualizar);

// ─── Fluxo Digital: Pix / Boleto / Cartão (aluno, responsável ou admin) ───
router.get("/:id/pagar", adminAlunoOuResponsavel, c.formPagar);
router.post("/:id/pix", adminAlunoOuResponsavel, c.gerarPix);
router.post("/:id/confirmar", adminAlunoOuResponsavel, c.confirmarPagamento);

// ─── Fluxo Físico: Dinheiro → Baixa Manual (somente admin) ───────────────
router.get("/:id/baixa-manual", apenasAdmin, c.formBaixaManual);
router.post("/:id/baixa-manual", apenasAdmin, c.baixaManual);

module.exports = router;
