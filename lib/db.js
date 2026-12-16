// lib/db.js — acesso ao PostgreSQL (Neon) com criação automática do esquema.
import { SCHEMA } from "./schema.js";

// Configuração inicial usada quando o banco ainda está vazio.
export const DEFAULT_CONFIG = {
  EVENTO: "Evento de demonstração",
  TARGET_LAT: -20.7380855,
  TARGET_LNG: -42.0232147,
  ALLOWED_RADIUS_METERS: 250,
  // "false" = geofence desligado (modo demonstração): o formulário abre de qualquer lugar,
  // mas a distância continua sendo calculada e exibida.
  LOCALIZACAO: "false",
  FORMS: "",
  PALESTRAS: {
    "101": "Palestra: Segurança em aplicações web",
    "102": "Minicurso: Automação com Python",
  },
};

let clientPromise;
let schemaReady;

async function createClient() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!url) {
    const err = new Error("Banco de dados não configurado (defina DATABASE_URL).");
    err.status = 503;
    throw err;
  }

  // Modo de teste local: banco Postgres embutido em memória.
  if (url.startsWith("pglite:")) {
    const { PGlite } = await import("@electric-sql/pglite");
    const pg = new PGlite();
    return {
      query: (text, params = []) => pg.query(text, params).then((r) => r.rows),
      exec: (text) => pg.exec(text),
    };
  }

  const { neon } = await import("@neondatabase/serverless");
  const sql = neon(url);
  return {
    query: (text, params = []) => sql.query(text, params),
    // O driver HTTP executa um comando por vez.
    exec: async (text) => {
      for (const stmt of text.split(/;\s*$/m).map((s) => s.trim()).filter(Boolean)) {
        await sql.query(stmt);
      }
    },
  };
}

async function client() {
  clientPromise ??= createClient().catch((e) => {
    clientPromise = undefined;
    throw e;
  });
  return clientPromise;
}

async function ensureSchema() {
  schemaReady ??= (async () => {
    const db = await client();
    const ddl = SCHEMA.replace(/--.*$/gm, "");
    await db.exec(ddl);
    await db.query(
      "INSERT INTO config (id, data) VALUES (1, $1::jsonb) ON CONFLICT (id) DO NOTHING",
      [JSON.stringify(DEFAULT_CONFIG)]
    );
  })().catch((e) => {
    schemaReady = undefined;
    throw e;
  });
  return schemaReady;
}

/** Executa uma consulta parametrizada e retorna as linhas. */
export async function query(text, params = []) {
  await ensureSchema();
  const db = await client();
  return db.query(text, params);
}

export async function getConfig() {
  const rows = await query("SELECT data FROM config WHERE id = 1");
  return rows[0]?.data ?? DEFAULT_CONFIG;
}
