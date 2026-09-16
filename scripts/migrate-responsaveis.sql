-- Migração segura para uma base que já existe. Não apaga dados.
ALTER TABLE usuarios DROP CONSTRAINT IF EXISTS usuarios_perfil_check;
ALTER TABLE usuarios
  ADD CONSTRAINT usuarios_perfil_check
  CHECK (perfil IN ('admin', 'professor', 'aluno', 'responsavel'));

CREATE TABLE IF NOT EXISTS responsavel_alunos (
  responsavel_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  aluno_id       INTEGER NOT NULL REFERENCES alunos(id) ON DELETE CASCADE,
  created_at     TIMESTAMP DEFAULT NOW(),
  PRIMARY KEY (responsavel_id, aluno_id)
);

CREATE INDEX IF NOT EXISTS idx_responsavel_alunos_aluno
  ON responsavel_alunos(aluno_id);
