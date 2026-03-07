// api/submit.js
import { redis } from '../lib/upstash.js'; // ou import { redis } from '../../lib/upstash' se usar upstash
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const { primaryId, ID, fingerprint, uuid, nome, email, curso, periodo, evento, forms } = req.body || {};
    if (!ID || !primaryId) return res.status(400).json({ error: 'Campos obrigatórios faltando' });

    // Chave baseada em fingerprint e evento
    const key = `event:${ID}_pID:${primaryId}`;
    const evento_ID = evento + "_" + ID;

    // Checa se já existe
    const already = await redis.get(key);
    if (already) return res.status(409).json({ error: 'Já respondeu' });

    //const userData = await redis.get(uuid);
    console.log('Dados recebidos em /api/submit:', forms);

    // --- Envia pro Google Forms (seu código, adaptado pra manter eventID se precisar) ---

    // --- 2. CHAMAR A API /api/formsLink PARA OBTER OS ENTRIES ---
    let entries;
    try {

      // the setup handler stores entries under a key named `forms:<formId>`
      // (see api/formsSetup.js). we were previously looking up a literal
      // "forms" key with `redis.json.get` which obviously returned null.
      //
      // fetch the correct key and parse the stored JSON array.
      const keyName = `forms:${forms}`;
      const cached = await redis.get(keyName);
      console.log('[api/submit] Cached entries from redis for forms:', forms, keyName, cached);

      if (!cached) {
        return res.status(500).json({
          //error: 'Formulário não configurado no sistema'
          error: 'falta a configuracao de um google forms para o envio'
        });
      }

      try {
        entries = JSON.parse(cached);
      } catch (e) {
        console.error('[api/submit] erro ao parsear entries salvos no redis', e);
        return res.status(500).json({ error: 'Dados de formulário inválidos' });
      }

      console.log('[api/submit] Entries recebidos de redis:', entries);

    } catch (err) {
      console.error('Erro ao chamar redis para obter entries', err);
      return res.status(500).json({ error: 'Erro ao processar formulário pegando entries', details: err.message });
    }



    // --- 3. MAPEAMENTO DINÂMICO DOS DADOS PARA OS ENTRIES ---
    // Mapeia os dados do usuário para os 'labels' (nomes das perguntas)
    // que esperamos do Google Forms.

    const params = new URLSearchParams();

    const normalize = s => s
      .toLowerCase()
      .replace(/[:?]/g, '')
      .replace(/\s+/g, ' ')
      .trim();

    const normalizedUserMap = {
      'nome completo': nome,
      'e-mail institucional ou pessoal': email,
      'curso': curso,
      'qual período': periodo,
      'evento': evento
    };

    entries.forEach(item => {
      const key = normalize(item.label);
      if (normalizedUserMap[key]) {
        params.append(item.entry, normalizedUserMap[key]);
        console.log(`[api/submit] Mapeando: ${item.label} (${item.entry}) = ${normalizedUserMap[key]}`);
      }
    });




    // ✅✅✅ ADICIONE ESTE NOVO LOG AQUI ✅✅✅
    console.log('----------------------------------------------------');
    //console.log('[api/submit] DEBUG: userDataMap:', userDataMap);
    // ✅✅✅ FIM DO NOVO LOG ✅✅✅

    // Seu log de debug existente
    console.log('----------------------------------------------------');
    console.log('[api/submit] DEBUG: Dados que serão enviados ao Google:');

    // ✅✅✅ ADICIONE ESTE DEBUG AQUI ✅✅✅
    console.log('----------------------------------------------------');
    console.log('[api/submit] DEBUG: Dados que serão enviados ao Google:');
    console.log('Form ID (forms):', forms);
    console.log('Entries (params):', params.toString());
    console.log('----------------------------------------------------');
    // ✅✅✅ FIM DO DEBUG ✅✅✅

    const url = `https://docs.google.com/forms/d/e/${forms}/formResponse`;
    const r = await fetch(url, {
      method: 'POST',
      body: params.toString(),
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
    });

    if (r.status >= 200 && r.status < 400) {
      // Salva JSON no Redis ✅
      const data = {
        evento_ID,
        nome,
        email,
        curso,
        periodo,
        fingerprint,
        uuid,
        timestamp: Date.now(),
      };
      await redis.set(key, JSON.stringify(data), {
        ex: 60 * 60 * 24 * 365, // expira em 1 ano
      });

      return res.status(200).json({ ok: true });
    } else {
      const text = await r.text().catch(() => null);
      console.error('Google Forms response error', r.status, text && text.slice(0, 200));
      return res.status(502).json({ error: 'Google Forms error', status: r.status });
    }

  } catch (err) {
    console.error('Erro em /api/submit:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }

  async function checkEnviou() {

    const already = await redis.get(key);
    if (already) return res.status(409).json({ error: 'Já respondeu' });

  }
}
