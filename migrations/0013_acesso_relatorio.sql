-- Painel APS: perfis com acesso a cada relatório restrito (Conferência da B4, Por profissional, Filas).
-- A tabela também se cria sozinha no primeiro uso (api/acesso.js); sem linha gravada vale administrador e gestor.
CREATE TABLE IF NOT EXISTS acesso_relatorio (
  relatorio TEXT PRIMARY KEY, perfis TEXT NOT NULL, atualizado_em TEXT NOT NULL, atualizado_por INTEGER);
