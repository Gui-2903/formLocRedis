// adm/admin.js — login do painel administrativo
document.addEventListener("DOMContentLoaded", async () => {
  const form = document.getElementById("loginForm");
  const mensagemErro = document.getElementById("mensagem-erro");
  const btn = form.querySelector('button[type="submit"]');

  // Já está logado? Vai direto para o painel.
  try {
    const r = await fetch("/api/check-auth", { credentials: "include" });
    if (r.ok) {
      window.location.replace("/config/config.html");
      return;
    }
  } catch {
    /* segue para o login */
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    mensagemErro.textContent = "";
    btn.disabled = true;
    const originalText = btn.textContent;
    btn.textContent = "Entrando…";

    try {
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          usuario: document.getElementById("usuario").value.trim(),
          senha: document.getElementById("senha").value,
        }),
      });
      if (res.ok) {
        window.location.href = "/config/config.html";
        return;
      }
      const data = await res.json().catch(() => ({}));
      mensagemErro.textContent = data.error || "Usuário ou senha inválidos.";
    } catch (err) {
      console.error(err);
      mensagemErro.textContent = "Erro de conexão.";
    } finally {
      btn.disabled = false;
      btn.textContent = originalText;
    }
  });
});
