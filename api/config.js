// GET  /api/config → configuração pública do evento (usada pelo formulário)
// PUT  /api/config → atualiza a configuração (somente admin logado)
import { getConfig, query } from "../lib/db.js";
import { requireAdmin } from "../lib/auth.js";
import { body, clean, handle } from "../lib/http.js";

function validate(input) {
  const errors = [];
  const num = (v) => Number(v);
  const cfg = {
    EVENTO: clean(input.EVENTO, 120),
    TARGET_LAT: num(input.TARGET_LAT),
    TARGET_LNG: num(input.TARGET_LNG),
    ALLOWED_RADIUS_METERS: num(input.ALLOWED_RADIUS_METERS),
    LOCALIZACAO: String(input.LOCALIZACAO) === "true" ? "true" : "false",
    FORMS: clean(input.FORMS, 200),
    PALESTRAS: {},
  };
  if (!cfg.EVENTO) errors.push("EVENTO é obrigatório");
  if (!(cfg.TARGET_LAT >= -90 && cfg.TARGET_LAT <= 90)) errors.push("TARGET_LAT inválido");
  if (!(cfg.TARGET_LNG >= -180 && cfg.TARGET_LNG <= 180)) errors.push("TARGET_LNG inválido");
  if (!(cfg.ALLOWED_RADIUS_METERS > 0 && cfg.ALLOWED_RADIUS_METERS <= 50000))
    errors.push("Raio deve estar entre 1 e 50000 metros");

  const palestras = input.PALESTRAS && typeof input.PALESTRAS === "object" ? input.PALESTRAS : {};
  for (const [id, nome] of Object.entries(palestras).slice(0, 100)) {
    const k = clean(id, 40);
    const v = clean(nome, 120);
    if (k && v) cfg.PALESTRAS[k] = v;
  }
  if (Object.keys(cfg.PALESTRAS).length === 0) errors.push("Cadastre ao menos uma palestra");
  return { cfg, errors };
}

export default handle(["GET", "PUT", "POST"], async (req, res) => {
  if (req.method === "GET") {
    return res.status(200).json(await getConfig());
  }

  requireAdmin(req);
  const { cfg, errors } = validate(body(req));
  if (errors.length) return res.status(400).json({ error: errors.join("; ") });

  await query(
    `INSERT INTO config (id, data, updated_at) VALUES (1, $1::jsonb, now())
     ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()`,
    [JSON.stringify(cfg)]
  );
  return res.status(200).json(cfg);
});
