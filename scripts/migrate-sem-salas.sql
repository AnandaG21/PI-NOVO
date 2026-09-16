-- Remove o módulo de salas e adota o período (manhã/tarde/noite) nas turmas.
ALTER TABLE horarios DROP COLUMN IF EXISTS sala_id;
ALTER TABLE turmas DROP COLUMN IF EXISTS sala_id;
DROP TABLE IF EXISTS salas;

ALTER TABLE turmas ADD COLUMN IF NOT EXISTS periodo VARCHAR(10) NOT NULL DEFAULT 'manha';
ALTER TABLE turmas DROP CONSTRAINT IF EXISTS turmas_periodo_check;
ALTER TABLE turmas ADD CONSTRAINT turmas_periodo_check
  CHECK (periodo IN ('manha', 'tarde', 'noite'));
