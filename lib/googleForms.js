// lib/googleForms.js — envio opcional da resposta também para um Google Forms.
// O banco de dados é a fonte principal; se o Forms falhar, a presença continua salva.

const cache = new Map();

async function getEntries(formId) {
  if (cache.has(formId)) return cache.get(formId);
  const html = await fetch(`https://docs.google.com/forms/d/e/${formId}/viewform`, {
    headers: { "User-Agent": "Mozilla/5.0 FormLOC", "Accept-Language": "pt-BR,pt;q=0.9" },
  }).then((r) => r.text());

  const match = html.match(/FB_PUBLIC_LOAD_DATA_ = (.*?);<\/script>/s);
  if (!match) return [];
  const fields = JSON.parse(match[1])?.[1]?.[1] ?? [];
  const entries = [];
  for (const field of fields) {
    const id = field?.[4]?.[0]?.[0];
    const label = field?.[1];
    if (id && label) entries.push({ entry: `entry.${id}`, label: String(label).trim() });
  }
  cache.set(formId, entries);
  return entries;
}

const normalize = (s) => s.toLowerCase().replace(/[:?*]/g, "").replace(/\s+/g, " ").trim();

/** Mapeia as perguntas do Forms pelo texto e envia. Retorna true/false sem lançar erro. */
export async function forwardToGoogleForms(formId, data) {
  if (!formId || !/^[\w-]{20,}$/.test(formId)) return false;
  try {
    const entries = await getEntries(formId);
    const byLabel = {
      "nome completo": data.nome,
      nome: data.nome,
      "e-mail institucional ou pessoal": data.email,
      "e-mail": data.email,
      email: data.email,
      curso: data.curso,
      "qual período": data.periodo,
      período: data.periodo,
      evento: data.evento,
    };
    const params = new URLSearchParams();
    for (const { entry, label } of entries) {
      const value = byLabel[normalize(label)];
      if (value) params.append(entry, value);
    }
    if ([...params].length === 0) return false;
    const r = await fetch(`https://docs.google.com/forms/d/e/${formId}/formResponse`, {
      method: "POST",
      body: params.toString(),
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
    });
    return r.status < 400;
  } catch (err) {
    console.warn("Falha ao enviar para o Google Forms:", err.message);
    return false;
  }
}
