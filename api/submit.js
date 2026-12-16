// POST /api/submit → registra a presença no banco
import { getConfig, query } from "../lib/db.js";
import { body, clean, handle, haversine } from "../lib/http.js";
import { forwardToGoogleForms } from "../lib/googleForms.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default handle(["POST"], async (req, res) => {
  const b = body(req);
  const data = {
    deviceId: clean(b.primaryId, 120),
    eventoId: clean(b.ID, 40),
    nome: clean(b.nome, 120),
    email: clean(b.email, 160).toLowerCase(),
    curso: clean(b.curso, 80),
    periodo: clean(b.periodo, 40),
  };

  if (!data.deviceId || !data.eventoId || !data.nome || !EMAIL_RE.test(data.email)) {
    return res.status(400).json({ error: "Preencha nome, e-mail válido e evento." });
  }

  const cfg = await getConfig();
  const eventoNome = cfg.PALESTRAS?.[data.eventoId];
  if (!eventoNome) return res.status(400).json({ error: "Evento inválido." });

  // Revalida a localização também no servidor (não confia só no navegador).
  const lat = Number(b.lat);
  const lng = Number(b.lng);
  const hasCoords = Number.isFinite(lat) && Number.isFinite(lng);
  const distancia = hasCoords ? Math.round(haversine(lat, lng, cfg.TARGET_LAT, cfg.TARGET_LNG)) : null;
  const geofenceOn = String(cfg.LOCALIZACAO) === "true";

  if (geofenceOn && (distancia === null || distancia > cfg.ALLOWED_RADIUS_METERS)) {
    return res.status(403).json({ error: "Você não está dentro do local do evento." });
  }

  // A restrição UNIQUE (evento_id, device_id) impede respostas duplicadas mesmo em
  // requisições simultâneas — a checagem não depende do front-end.
  const rows = await query(
    `INSERT INTO respostas (evento_id, evento_nome, device_id, nome, email, curso, periodo, distancia_m)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     ON CONFLICT ON CONSTRAINT uma_resposta_por_dispositivo DO NOTHING
     RETURNING id`,
    [data.eventoId, eventoNome, data.deviceId, data.nome, data.email, data.curso, data.periodo, distancia]
  );

  if (rows.length === 0) {
    return res.status(409).json({ error: "Este dispositivo já registrou presença neste evento." });
  }

  const googleForms = await forwardToGoogleForms(cfg.FORMS, { ...data, evento: eventoNome });
  return res.status(201).json({ ok: true, id: Number(rows[0].id), googleForms });
});
