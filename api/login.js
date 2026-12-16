// POST /api/login  → cria a sessão do admin
// DELETE /api/login → encerra a sessão (logout)
// As credenciais ficam SOMENTE em variáveis de ambiente (ADMIN_USER / ADMIN_PASS).
import { clearSession, createSession, safeEqual } from "../lib/auth.js";
import { body, clean, handle } from "../lib/http.js";

export default handle(["POST", "DELETE"], async (req, res) => {
  if (req.method === "DELETE") {
    clearSession(res);
    return res.status(204).end();
  }

  const adminUser = process.env.ADMIN_USER;
  const adminPass = process.env.ADMIN_PASS;
  if (!adminUser || !adminPass) {
    return res.status(503).json({ error: "Login de admin não configurado no servidor." });
  }

  const { usuario, senha } = body(req);
  if (!usuario || !senha) return res.status(400).json({ error: "Informe usuário e senha." });

  // Avalia as duas comparações sempre, para não revelar qual campo errou.
  const okUser = safeEqual(clean(usuario, 100), adminUser);
  const okPass = safeEqual(String(senha).slice(0, 200), adminPass);
  if (!(okUser && okPass)) return res.status(401).json({ error: "Usuário ou senha inválidos." });

  const expiresIn = createSession(res, adminUser);
  return res.status(200).json({ ok: true, expiresIn });
});
