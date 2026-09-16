-- Registra as autorizações concedidas durante a matrícula.
ALTER TABLE alunos
  ADD COLUMN IF NOT EXISTS autoriza_acompanhamento_medico BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS autoriza_saida_desacompanhada BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS autoriza_uso_imagem_voz BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS autoriza_whatsapp_email BOOLEAN NOT NULL DEFAULT FALSE;
