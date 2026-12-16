// lib/schema.js — esquema do banco (também em db/schema.sql para consulta).
// Embutido em JS para ser empacotado junto com as funções serverless.
export const SCHEMA = `
-- Esquema do FormLOC (PostgreSQL)
-- É criado automaticamente na primeira requisição (lib/db.js),
-- mas pode ser executado manualmente no SQL Editor do Neon.

-- Configuração do evento (uma única linha, editada pelo painel admin)
CREATE TABLE IF NOT EXISTS config (
  id          SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  data        JSONB       NOT NULL,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Respostas de presença
CREATE TABLE IF NOT EXISTS respostas (
  id           BIGSERIAL PRIMARY KEY,
  evento_id    TEXT        NOT NULL,
  evento_nome  TEXT        NOT NULL,
  device_id    TEXT        NOT NULL,          -- fingerprint do navegador ou UUID do localStorage
  nome         TEXT        NOT NULL,
  email        TEXT        NOT NULL,
  curso        TEXT,
  periodo      TEXT,
  distancia_m  INTEGER,                       -- distância até o local no momento do envio
  criado_em    TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- Garante no banco (e não só no front-end) uma resposta por dispositivo em cada evento
  CONSTRAINT uma_resposta_por_dispositivo UNIQUE (evento_id, device_id)
);

CREATE INDEX IF NOT EXISTS idx_respostas_evento ON respostas (evento_id, criado_em DESC);
`;
