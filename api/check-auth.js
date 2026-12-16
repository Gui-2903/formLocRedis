// GET /api/check-auth → informa se a sessão do admin é válida
import { getSession } from "../lib/auth.js";
import { handle } from "../lib/http.js";

export default handle(["GET"], async (req, res) => {
  const session = getSession(req);
  if (!session) return res.status(401).json({ error: "Não autorizado" });
  return res.status(200).json({ ok: true, user: session.sub, exp: session.exp });
});
