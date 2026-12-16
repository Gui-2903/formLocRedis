// GET    /api/responses[?evento=ID][&format=csv] → lista de presenças (somente admin)
// DELETE /api/responses?id=123                    → remove uma presença (somente admin)
import { query } from "../lib/db.js";
import { requireAdmin } from "../lib/auth.js";
import { clean, handle } from "../lib/http.js";

const csvCell = (v) => {
  let s = String(v ?? "");
  if (/^[=+\-@]/.test(s)) s = `'${s}`; // evita injeção de fórmulas ao abrir no Excel
  return `"${s.replace(/"/g, '""')}"`;
};

export default handle(["GET", "DELETE"], async (req, res) => {
  requireAdmin(req);

  if (req.method === "DELETE") {
    const id = Number(req.query.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: "id inválido" });
    await query("DELETE FROM respostas WHERE id = $1", [id]);
    return res.status(204).end();
  }

  const evento = clean(req.query.evento, 40);
  const rows = await query(
    `SELECT id, evento_id, evento_nome, nome, email, curso, periodo, distancia_m, criado_em
       FROM respostas
      WHERE ($1 = '' OR evento_id = $1)
      ORDER BY criado_em DESC
      LIMIT 5000`,
    [evento]
  );

  if (req.query.format === "csv") {
    const header = ["Data", "Evento", "Nome", "E-mail", "Curso", "Período", "Distância (m)"];
    const lines = rows.map((r) =>
      [
        new Date(r.criado_em).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }),
        r.evento_nome,
        r.nome,
        r.email,
        r.curso,
        r.periodo,
        r.distancia_m,
      ]
        .map(csvCell)
        .join(";")
    );
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="presencas.csv"');
    return res.status(200).send("﻿" + [header.map(csvCell).join(";"), ...lines].join("\r\n"));
  }

  const stats = await query(
    `SELECT evento_id, evento_nome, COUNT(*)::int AS total
       FROM respostas GROUP BY evento_id, evento_nome ORDER BY total DESC`
  );
  return res.status(200).json({ total: rows.length, porEvento: stats, respostas: rows });
});
