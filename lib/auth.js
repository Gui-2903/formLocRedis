// lib/auth.js — sessão do painel admin com JWT (HS256) em cookie HttpOnly.
import crypto from "node:crypto";

const b64url = (input) =>
  Buffer.from(input).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");

function sign(payload, secret) {
  const header = b64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const data = `${header}.${b64url(JSON.stringify(payload))}`;
  const sig = crypto.createHmac("sha256", secret).update(data).digest("base64url");
  return `${data}.${sig}`;
}

function verify(token, secret) {
  const parts = String(token || "").split(".");
  if (parts.length !== 3) return null;
  const expected = crypto.createHmac("sha256", secret).update(`${parts[0]}.${parts[1]}`).digest();
  const given = Buffer.from(parts[2], "base64url");
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return null;
  try {
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString());
    if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s) {
    const err = new Error("SESSION_SECRET não configurado no servidor.");
    err.status = 503;
    throw err;
  }
  return s;
}

/** Comparação em tempo constante para não vazar informação pelo tempo de resposta. */
export function safeEqual(a, b) {
  const ha = crypto.createHash("sha256").update(String(a)).digest();
  const hb = crypto.createHash("sha256").update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

export function createSession(res, user) {
  const ttl = parseInt(process.env.JWT_EXPIRATION_SECONDS || "3600", 10);
  const now = Math.floor(Date.now() / 1000);
  const token = sign({ sub: user, iat: now, exp: now + ttl }, secret());
  const parts = [`session=${token}`, "HttpOnly", "Path=/", `Max-Age=${ttl}`, "SameSite=Strict"];
  if (process.env.NODE_ENV === "production" || process.env.VERCEL) parts.push("Secure");
  res.setHeader("Set-Cookie", parts.join("; "));
  return ttl;
}

export function clearSession(res) {
  res.setHeader("Set-Cookie", "session=; HttpOnly; Path=/; Max-Age=0; SameSite=Strict");
}

export function getSession(req) {
  const cookie = req.headers.cookie || "";
  const token = cookie
    .split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith("session="))
    ?.slice("session=".length);
  return verify(token, secret());
}

/** Lança 401 se a requisição não tiver sessão válida. */
export function requireAdmin(req) {
  const session = getSession(req);
  if (!session) {
    const err = new Error("Não autorizado");
    err.status = 401;
    throw err;
  }
  return session;
}
