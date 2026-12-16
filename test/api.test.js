// Testes de integração da API com Postgres em memória (PGlite).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";

process.env.DATABASE_URL = "pglite:";
process.env.SESSION_SECRET = "test-secret";
process.env.ADMIN_USER = "admin";
process.env.ADMIN_PASS = "senha-de-teste";

const { createServer } = await import("./dev-server.js");
let server, base, cookie = "";

before(async () => {
  server = createServer().listen(0);
  await new Promise((r) => server.once("listening", r));
  base = `http://localhost:${server.address().port}`;
});
after(() => server.close());

const api = (path, opts = {}) =>
  fetch(base + path, {
    ...opts,
    headers: { "Content-Type": "application/json", cookie, ...(opts.headers || {}) },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });

test("config pública não expõe credenciais", async () => {
  const r = await api("/api/config");
  assert.equal(r.status, 200);
  const cfg = await r.json();
  assert.ok(cfg.PALESTRAS["101"]);
  assert.ok(!JSON.stringify(cfg).includes("senha-de-teste"));
});

test("alterar config exige login", async () => {
  const r = await api("/api/config", { method: "PUT", body: { EVENTO: "x" } });
  assert.equal(r.status, 401);
});

test("respostas exigem login", async () => {
  assert.equal((await api("/api/responses")).status, 401);
});

test("login errado é recusado e certo cria sessão", async () => {
  assert.equal((await api("/api/login", { method: "POST", body: { usuario: "admin", senha: "x" } })).status, 401);
  const r = await api("/api/login", { method: "POST", body: { usuario: "admin", senha: "senha-de-teste" } });
  assert.equal(r.status, 200);
  cookie = r.headers.get("set-cookie").split(";")[0];
  assert.equal((await api("/api/check-auth")).status, 200);
});

test("envio salva no banco e bloqueia duplicado", async () => {
  const body = { primaryId: "fp_abc", ID: "101", nome: "Ana", email: "ana@x.com", curso: "Letras", periodo: "2º período", lat: -20.738, lng: -42.023 };
  const r1 = await api("/api/submit", { method: "POST", body });
  assert.equal(r1.status, 201);
  const r2 = await api("/api/submit", { method: "POST", body });
  assert.equal(r2.status, 409);
  const has = await (await api("/api/has-responded?eventoID=101&primaryId=fp_abc")).json();
  assert.equal(has.responded, true);
});

test("validação de entrada", async () => {
  const r = await api("/api/submit", { method: "POST", body: { primaryId: "x", ID: "101", nome: "A", email: "invalido" } });
  assert.equal(r.status, 400);
  const r2 = await api("/api/submit", { method: "POST", body: { primaryId: "y", ID: "999", nome: "A", email: "a@b.co" } });
  assert.equal(r2.status, 400);
});

test("geofence ligado bloqueia quem está longe", async () => {
  const cfg = await (await api("/api/config")).json();
  const put = await api("/api/config", { method: "PUT", body: { ...cfg, LOCALIZACAO: "true", ALLOWED_RADIUS_METERS: 100 } });
  assert.equal(put.status, 200);
  const longe = await api("/api/submit", { method: "POST", body: { primaryId: "fp_longe", ID: "102", nome: "B", email: "b@x.com", lat: -23.55, lng: -46.63 } });
  assert.equal(longe.status, 403);
  const perto = await api("/api/submit", { method: "POST", body: { primaryId: "fp_perto", ID: "102", nome: "C", email: "c@x.com", lat: cfg.TARGET_LAT, lng: cfg.TARGET_LNG } });
  assert.equal(perto.status, 201);
});

test("admin lista e exporta CSV", async () => {
  const data = await (await api("/api/responses")).json();
  assert.equal(data.total, 2);
  const csv = await (await api("/api/responses?format=csv")).text();
  assert.match(csv, /Ana/);
});
