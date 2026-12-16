// lib/http.js — utilitários compartilhados pelas funções da pasta /api

/** Corpo JSON da requisição (a Vercel já faz o parse, mas garantimos o formato). */
export function body(req) {
  if (req.body && typeof req.body === "object") return req.body;
  try {
    return JSON.parse(req.body || "{}");
  } catch {
    return {};
  }
}

/** Envolve um handler tratando erros de forma padronizada. */
export function handle(methods, fn) {
  return async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (!methods.includes(req.method)) {
      res.setHeader("Allow", methods.join(", "));
      return res.status(405).json({ error: `Método ${req.method} não permitido` });
    }
    try {
      return await fn(req, res);
    } catch (err) {
      const status = err.status || 500;
      if (status >= 500) console.error(err);
      return res
        .status(status)
        .json({ error: status === 500 ? "Erro interno do servidor" : err.message });
    }
  };
}

export function clean(value, max = 200) {
  return String(value ?? "").trim().slice(0, max);
}

/** Distância entre dois pontos em metros (fórmula de Haversine). */
export function haversine(aLat, aLng, bLat, bLng) {
  const toRad = (d) => (d * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
