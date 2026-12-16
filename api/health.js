// GET /api/health → verifica se a função e o banco estão respondendo
import { query } from "../lib/db.js";
import { handle } from "../lib/http.js";

export default handle(["GET"], async (_req, res) => {
  const started = Date.now();
  await query("SELECT 1");
  return res.status(200).json({ ok: true, db: "postgres", ms: Date.now() - started });
});
