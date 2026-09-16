-- Permite obrigar a redefinição de senhas provisórias sem afetar contas existentes.
ALTER TABLE usuarios
  ADD COLUMN IF NOT EXISTS trocar_senha BOOLEAN NOT NULL DEFAULT FALSE;
