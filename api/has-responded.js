// GET /api/has-responded?eventoID=...&primaryId=... → este dispositivo já respondeu?
import { query } from "../lib/db.js";
import { clean, handle } from "../lib/http.js";

export default handle(["GET"], async (req, res) => {
  const eventoId = clean(req.query.eventoID, 40);
  const deviceId = clean(req.query.primaryId, 120);
  if (!eventoId || !deviceId) {
    return res.status(400).json({ error: "eventoID e primaryId são obrigatórios" });
  }
  const rows = await query(
    "SELECT 1 FROM respostas WHERE evento_id = $1 AND device_id = $2 LIMIT 1",
    [eventoId, deviceId]
  );
  return res.status(200).json({ responded: rows.length > 0 });
});
