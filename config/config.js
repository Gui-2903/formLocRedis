
let fallback = null;
let current = null; // objeto corrente

const endpoints = {
  GET: '/api/config',
  PUT: '/api/config'
};

// elementos
const allowedRadiusEl = document.getElementById('allowedRadius');
const eventoEl = document.getElementById('evento');
const targetLatEl = document.getElementById('targetLat');
const targetLngEl = document.getElementById('targetLng');
const palestrasContainer = document.getElementById('palestrasContainer');
const jsonPreview = document.getElementById('jsonPreview');
const statusMsg = document.getElementById('statusMsg');
const btnAddPalestra = document.getElementById('btnAddPalestra');
const newPalestraId = document.getElementById('newPalestraId');
const newPalestraName = document.getElementById('newPalestraName');
const btnReload = document.getElementById('btnReload');
const btnExport = document.getElementById('btnExport');
const fileImport = document.getElementById('fileImport');
const btnReset = document.getElementById('btnReset');
const btnAtualizarTudo = document.getElementById('btnAtualizarTudo');
const toggleMonitorEl = document.getElementById('toggleMonitor');
const forms = document.getElementById('forms');

const btnOpenMapPicker = document.getElementById('btnOpenMapPicker');
const mapModalOverlay = document.getElementById('mapModalOverlay');
const mapContainer = document.getElementById('mapContainer');
const btnConfirmMapSelection = document.getElementById('btnConfirmMapSelection');
const btnCloseMapModal = document.getElementById('btnCloseMapModal');

// ✅ ADICIONE ESTAS VARIÁVEIS GLOBAIS PARA O MAPA ✅
let mapInstance = null;
let mapMarker = null;
let tempCoords = { lat: 0, lng: 0 };


// config/config.js
document.addEventListener('DOMContentLoaded', async () => {
  const meuCard = document.getElementById('card');

  // 1. Bloqueia o card imediatamente
  if (meuCard) {
    // --- CORREÇÃO PRINCIPAL ---
    // Você precisa dizer ao CSS para animar AMBAS as propriedades.
    // Separe-as por vírgula:
    meuCard.style.transition = 'filter 2.3s ease, opacity 1s ease'; 
    
    // Agora defina o estado inicial (invisível E borrado)
    meuCard.style.opacity = '0'; // <-- Movido para dentro do 'if'
    meuCard.style.filter = 'blur(5px)';
    meuCard.style.pointerEvents = 'none';
  } else {
    // É bom avisar se o card não for encontrado
    console.warn("Elemento #card não encontrado. A tela não será borrada.");
  }

  // 2. Verificação da sessão no backend (cookie HttpOnly)
  try {
    const res = await fetch('/api/check-auth', { credentials: 'include' });
    
    if (!res.ok) {
      window.location.href = '/adm/index.html';
      return;
    }

    // 4. Se OK, libera o conteúdo
    if (meuCard) {
      // Como a transição foi definida para 'opacity' e 'filter',
      // o navegador vai animar as duas mudanças suavemente.
      meuCard.style.opacity = '1'; // <-- Movido para dentro do 'if'
      meuCard.style.filter = 'none';
      meuCard.style.pointerEvents = 'auto';
    }

  } catch (err) {
    console.error('Erro ao verificar sessão:', err);
    window.location.href = '/adm/index.html';
    return;
  }

  loadFromServer();
  loadResponses();

  // ✅ ADICIONE OS LISTENERS DO MAPA AQUI ✅
  btnOpenMapPicker.addEventListener('click', openMapModal);
  btnCloseMapModal.addEventListener('click', closeMapModal);
  mapModalOverlay.addEventListener('click', (e) => {
    // Fecha o modal se clicar fora da área de conteúdo
    if (e.target === mapModalOverlay) {
      closeMapModal();
    }
  });
  btnConfirmMapSelection.addEventListener('click', confirmMapSelection);
 
});

// carregar do servidor
async function loadFromServer() {
  setStatus('Carregando...', 'muted');
  try {
    const redisConfig = await fetch(endpoints.GET);
    if (!redisConfig.ok) throw new Error('Erro ao buscar config');
    const redisConfigData = await redisConfig.json();
    //console.log("redisConfigData:", redisConfigData);

    current = redisConfigData || {};
    //console.log("Fallback de configuração:", current);
    setStatus('Carregado do servidor.', 'success'); 
    //fallback = current;
    fallback = JSON.parse(JSON.stringify(current));
    
  } catch (err) {
    console.warn('Erro ao carregar do servidor, usando fallback:', err);
    current = {};
    setStatus('Não foi possível carregar do servidor → usando fallback local.', 'danger');
  }
  renderUIFromCurrent();
  comparePreviewWithSaved();
}

function setStatus(text, type) {
  statusMsg.textContent = text;
  statusMsg.className = '';
  if (type === 'success') statusMsg.classList.add('success');
  if (type === 'danger') statusMsg.classList.add('danger');
  if (type === 'muted') statusMsg.classList.add('muted');
}

// renderiza campos
function renderUIFromCurrent() {
  if (!current) current = fallback;
  if (!current && !fallback) current = {};
  allowedRadiusEl.value = current.ALLOWED_RADIUS_METERS ?? '';
  eventoEl.value = current.EVENTO ?? '';
  forms.value = current.FORMS ?? '';
  targetLatEl.value = current.TARGET_LAT ?? '';
  targetLngEl.value = current.TARGET_LNG ?? '';
  toggleMonitorEl.checked = String(current.LOCALIZACAO) === "true";
  renderPalestras(current.PALESTRAS || {});
  updatePreview();
}

function renderPalestras(palestras) {
  palestrasContainer.innerHTML = '';
  const entries = Object.entries(palestras);
  if (entries.length === 0) {
    const note = document.createElement('div');
    note.className = 'muted';
    note.textContent = 'Nenhuma palestra cadastrada.';
    palestrasContainer.appendChild(note);
    return;
  }

  for (const [id, name] of Object.entries(palestras)) {
    const div = document.createElement('div');
    div.className = 'palestra-item';
    div.id = `palestra-div-${id}`;

    const idInput = document.createElement('input');
    idInput.value = id;
    idInput.id = `palestra-${id}`;
    idInput.dataset.id = id;
    idInput.placeholder = `nome da palestra ${id}`;
    idInput.style.maxWidth = '110px';
    palestrasContainer.appendChild(idInput);

    const nameInput = document.createElement('input');
    nameInput.value = name;
    nameInput.placeholder = name;
    nameInput.id = `palestra-${id}`;

    const btnUpdate = document.createElement('button');
    btnUpdate.type = 'button';
    btnUpdate.className = 'smallBtn';
    btnUpdate.textContent = 'Atualizar';
    btnUpdate.onclick = () => {
      const newId = idInput.value.trim();
      const newName = nameInput.value.trim();
      if (!newId) return alert('ID não pode ficar vazio');
      if (!current.PALESTRAS) current.PALESTRAS = {};
      if (newId !== id) delete current.PALESTRAS[id];
      current.PALESTRAS[newId] = newName;
      renderPalestras(current.PALESTRAS);
      updatePreview();
    };

    const btnRemove = document.createElement('button');
    btnRemove.type = 'button';
    btnRemove.className = 'smallBtn danger';
    btnRemove.textContent = 'Remover';
    btnRemove.onclick = () => {
      //if (!confirm('Remover esta palestra?')) return;
      delete current.PALESTRAS[id];
      renderPalestras(current.PALESTRAS);
      updatePreview();
    };

    div.append(idInput, nameInput, btnUpdate, btnRemove);
    palestrasContainer.appendChild(div);
  }
}

// adicionar nova palestra
btnAddPalestra.addEventListener('click', () => {
  const id = newPalestraId.value.trim();
  const name = newPalestraName.value.trim();
  if (!id || !name) return alert('Preencha ID e nome para adicionar.');
  if (!current.PALESTRAS) current.PALESTRAS = {};
  if (current.PALESTRAS[id]) {
    if (!confirm('ID já existe. Deseja substituir?')) return;
  }
  current.PALESTRAS[id] = name;
  newPalestraId.value = '';
  newPalestraName.value = '';
  renderPalestras(current.PALESTRAS);
  updatePreview();
});

// salva no servidor
document.getElementById('btnSave').addEventListener('click', async (ev) => {
  ev.preventDefault();
  const allowedRadius = Number(allowedRadiusEl.value);
  const evento = eventoEl.value.trim();
  const lat = Number(targetLatEl.value);
  const lng = Number(targetLngEl.value);

  if (!evento) return alert('Preencha o nome do evento.');
  if (Number.isNaN(allowedRadius) || Number.isNaN(lat) || Number.isNaN(lng))
    return alert('Verifique os valores numéricos.');

  const payload = {
    ALLOWED_RADIUS_METERS: allowedRadius,
    EVENTO: evento,
    FORMS: forms.value.trim(),
    LOCALIZACAO: String(current.LOCALIZACAO) === 'true' ? 'true' : 'false',
    PALESTRAS: current.PALESTRAS || {},
    TARGET_LAT: lat,
    TARGET_LNG: lng
  };

  setStatus('Salvando...', 'muted');
  try {
    const res = await fetch(endpoints.PUT, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(payload)
    });
    if (res.status === 401) { window.location.href = '/adm/index.html'; return; }
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      throw new Error(j.error || ('Resposta não ok: ' + res.status));
    }
    const data = await res.json().catch(() => null);
    setStatus('Salvo com sucesso.', 'success');
    current = data || payload;
    fallback = JSON.parse(JSON.stringify(current));
    renderUIFromCurrent();
    comparePreviewWithSaved();

  } catch (err) {
    console.error(err);
    setStatus('Erro ao salvar: ' + err.message, 'danger');
    if (confirm('Erro ao salvar. Deseja copiar o JSON?')) {
      await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
      alert('JSON copiado.');
    }
  }
});

function updatePreview() {
  const previewObj = {
    ALLOWED_RADIUS_METERS: Number(allowedRadiusEl.value || current?.ALLOWED_RADIUS_METERS || 0),
    TARGET_LAT: Number(targetLatEl.value || current?.TARGET_LAT || 0),
    TARGET_LNG: Number(targetLngEl.value || current?.TARGET_LNG || 0),
    LOCALIZACAO: current.LOCALIZACAO || '',
    FORMS: forms.value || current?.FORMS || '',
    EVENTO: eventoEl.value || current?.EVENTO || '',
    PALESTRAS: current?.PALESTRAS || {}
  };
  jsonPreview.textContent = JSON.stringify(previewObj, null, 2);
}
function resetarEstado() {
  current = null;
  fallback = null;
  renderUIFromCurrent();
}

[allowedRadiusEl, eventoEl, targetLatEl, targetLngEl, forms].forEach(el => {
  el.addEventListener('input', updatePreview);
});


// ======== MONITORAMENTO DE ALTERAÇÕES EM TEMPO REAL ========
// === COMPARADOR DETALHADO DE OBJETOS ===
function diffObjects(obj1, obj2, prefix = '') {
  const changes = [];

  if (typeof obj1 !== 'object' || typeof obj2 !== 'object' || obj1 === null || obj2 === null) {
    if (obj1 !== obj2) {
      changes.push({ type: 'changed', path: prefix, oldValue: obj1, newValue: obj2 });
    }
    return changes;
  }

  for (const key in obj1) {
    const path = prefix ? `${prefix}.${key}` : key;

    if (!(key in obj2)) {
      changes.push({ type: 'removed', path, oldValue: obj1[key], newValue: undefined });
      continue;
    }

    if (typeof obj1[key] === 'object' && typeof obj2[key] === 'object') {
      changes.push(...diffObjects(obj1[key], obj2[key], path));
    } else if (obj1[key] !== obj2[key]) {
      changes.push({ type: 'changed', path, oldValue: obj1[key], newValue: obj2[key] });
    }
  }

  for (const key in obj2) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (!(key in obj1)) {
      changes.push({ type: 'added', path, oldValue: undefined, newValue: obj2[key] });
    }
  }

  return changes;
}
// === DESTAQUE VISUAL DOS CAMPOS ALTERADOS ===
function highlightChangedFields(differences) {
  // Remove destaques antigos
  document.querySelectorAll('.field-changed').forEach(el => el.classList.remove('field-changed'));

  if (!differences || differences.length === 0) return;

  differences.forEach(diff => {
    const path = diff.path.replace(/^\$\.?/, '').replace(/^0\./, '');

    // Campos simples
    if (path === 'ALLOWED_RADIUS_METERS') allowedRadiusEl.classList.add('field-changed');
    else if (path === 'EVENTO') eventoEl.classList.add('field-changed');
    else if (path === 'TARGET_LAT') targetLatEl.classList.add('field-changed');
    else if (path === 'TARGET_LNG') targetLngEl.classList.add('field-changed');
    else if (path === 'FORMS') forms.classList.add('field-changed');

    // Campos de palestras

    else if (path.startsWith('PALESTRAS')) {
    const palestraId = path.split('.')[1]; // ex: "2300"
    if (palestraId) {
      // Encontra o container da palestra
      const palestraDiv = document.getElementById(`palestra-div-${palestraId}`);
      if (palestraDiv) {
        palestraDiv.classList.add('field-changed');
      } else {
        //console.warn('Não foi encontrada div para palestra ID:', palestraId);
      }
    }
  }
  updatePreview();
  });
}
// Compara o que está na tela com o que está salvo no banco
async function comparePreviewWithSaved() {
  try {
    // Pega o JSON atual mostrado no <pre>
    const localPreviewText = jsonPreview.textContent.trim();
    const localData = JSON.parse(localPreviewText);

    // Compara
    console.log("Comparando 'fallback' (original):", fallback, "com 'localData' (editado):", localData);
    const differences = diffObjects(fallback, localData); 
    console.log("Diferenças entre preview e Original:", differences);

    if (differences.length === 0) {
      setStatus('✅ Nenhuma diferença entre a tela e o banco de dados.', 'success');
      highlightChangedFields(false); // Remove destaques
      
    } else {
      setStatus(`⚠️ ${differences.length} alteração(ões) ainda não salvas.`, 'danger');
      highlightChangedFields(differences);
    }

  } catch (err) {
    console.error('Erro ao comparar alterações:', err);
    setStatus('Erro ao comparar dados com o banco.', 'danger');
  }
}
const debounce = (func, delay) => {
  let timeoutId;
  return function(...args) {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => func.apply(this, args), delay);
  };
};
const debouncedCompare = debounce(comparePreviewWithSaved, 500);
function configurarMonitoramento(elementoAlvo) {
  if(elementoAlvo === false){
    console.log("Monitoramento desativado");
    comparePreviewWithSaved();
  }else{
    
    elementoAlvo.addEventListener('click', debouncedCompare);
    elementoAlvo.addEventListener('keyup', debouncedCompare);
    elementoAlvo.addEventListener('change', debouncedCompare);
    elementoAlvo.addEventListener('input', debouncedCompare);

  }
}
// Chame a função para configurar o monitoramento em todo o corpo do documento
configurarMonitoramento(document.body);

btnReload.addEventListener('click', loadFromServer);
btnExport.addEventListener('click', () => {
  const dataStr = jsonPreview.textContent;
  const blob = new Blob([dataStr], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'config-export.json';
  a.click();
  URL.revokeObjectURL(url);
});
btnAtualizarTudo.addEventListener('click', () => {
  const palestraDivs = document.querySelectorAll('.palestra-item');
  let alteracoes = 0;

  // Se não houver nada, sair
  if (palestraDivs.length === 0) {
    alert('Nenhuma palestra encontrada para atualizar.');
    return;
  }

  // Se não existir o objeto de palestras, cria
  if (!current.PALESTRAS) current.PALESTRAS = {};

  // Percorre todas as divs e atualiza os dados
  palestraDivs.forEach(div => {
    const inputs = div.querySelectorAll('input');
    if (inputs.length >= 2) {
      const idInput = inputs[0];
      const nameInput = inputs[1];
      const id = idInput.value.trim();
      const nome = nameInput.value.trim();

      if (id && nome) {
        // Se o ID foi alterado, remove o antigo
        const oldId = idInput.dataset.id;
        if (oldId && oldId !== id) {
          delete current.PALESTRAS[oldId];
          idInput.dataset.id = id; // Atualiza o data-id
        }

        // Atualiza ou adiciona a palestra
        current.PALESTRAS[id] = nome;
        alteracoes++;
      }
    }
  });

  if (alteracoes > 0) {
    updatePreview();
    renderPalestras(current.PALESTRAS);
    //setStatus(`Atualizadas ${alteracoes} palestra(s).`, 'success');
  } else {
    //setStatus('Nenhuma alteração encontrada.', 'muted');
  }
});

fileImport.addEventListener('change', (e) => {
  const f = e.target.files[0];
  if (!f) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      current = parsed;
      renderUIFromCurrent();
      setStatus('Importado JSON.', 'success');
    } catch (err) {
      alert('Arquivo JSON inválido: ' + err.message);
    }
  };
  reader.readAsText(f);
  e.target.value = '';
});
btnReset.addEventListener('click', () => {resetarEstado();});

toggleMonitorEl.addEventListener('change', () => {

  if (toggleMonitorEl.checked) {
    console.log("O monitoramento está ATIVADO.",current.LOCALIZACAO);
    current.LOCALIZACAO = "true";
    //renderUIFromCurrent()
    updatePreview();
  } else {
    
    console.log("O monitoramento está DESATIVADO.",current.LOCALIZACAO);
    current.LOCALIZACAO = "false";
    //renderUIFromCurrent()
    updatePreview();
  }

  });

  // ✅ ADICIONE ESTA FUNÇÃO PARA ABRIR O MODAL ✅
function openMapModal() {
  // Pega os valores atuais dos inputs (ou usa um padrão se estiverem vazios)
  let currentLat = parseFloat(targetLatEl.value) || -20.678; // Default (ex: Carangola, MG)
  let currentLng = parseFloat(targetLngEl.value) || -42.029; // Default (ex: Carangola, MG)
  
  tempCoords = { lat: currentLat, lng: currentLng };
  mapModalOverlay.classList.add('visible');

  if (!mapInstance) {
    // Inicializa o mapa (APENAS NA PRIMEIRA VEZ)
    mapInstance = L.map(mapContainer).setView([currentLat, currentLng], 15);
    
    // Adiciona a camada de mapa (usando OpenStreetMap, que é gratuito)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(mapInstance);

    // Adiciona o marcador inicial
    mapMarker = L.marker([currentLat, currentLng], { draggable: true }).addTo(mapInstance);

    // Evento de clique no mapa
    mapInstance.on('click', (e) => {
      tempCoords = e.latlng;
      mapMarker.setLatLng(tempCoords);
    });

    // Evento de arrastar o marcador
    mapMarker.on('dragend', () => {
      tempCoords = mapMarker.getLatLng();
    });

  } else {
    // Se o mapa já existe, apenas atualiza a visão e o marcador
    mapInstance.setView([currentLat, currentLng], 15);
    mapMarker.setLatLng([currentLat, currentLng]);
    
    // IMPORTANTE: Invalida o tamanho para corrigir renderização no modal
    setTimeout(() => {
      mapInstance.invalidateSize();
    }, 100);
  }
}

// ✅ ADICIONE ESTA FUNÇÃO PARA FECHAR O MODAL ✅
function closeMapModal() {
  mapModalOverlay.classList.remove('visible');
}

// ✅ ADICIONE ESTA FUNÇÃO PARA CONFIRMAR A SELEÇÃO ✅
function confirmMapSelection() {
  // Atualiza os campos de input com as coordenadas selecionadas
  targetLatEl.value = tempCoords.lat.toFixed(7); // 7 casas decimais é uma boa precisão
  targetLngEl.value = tempCoords.lng.toFixed(7);

  // IMPORTANTE: Dispara o evento "input" para que sua função updatePreview()
  // e o debouncedCompare() sejam acionados automaticamente!
  targetLatEl.dispatchEvent(new Event('input', { bubbles: true }));
  targetLngEl.dispatchEvent(new Event('input', { bubbles: true }));

  closeMapModal();
}

// ======== RESPOSTAS (presenças registradas) ========
const respostasBody = document.getElementById('respostasBody');
const respostasResumo = document.getElementById('respostasResumo');
const filtroEvento = document.getElementById('filtroEvento');

async function loadResponses() {
  const evento = filtroEvento.value;
  respostasResumo.textContent = 'Carregando…';
  try {
    const res = await fetch('/api/responses?evento=' + encodeURIComponent(evento), { credentials: 'include' });
    if (res.status === 401) { window.location.href = '/adm/index.html'; return; }
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();

    // Atualiza as opções do filtro mantendo a seleção
    const selected = filtroEvento.value;
    filtroEvento.length = 1;
    for (const e of data.porEvento) {
      const opt = document.createElement('option');
      opt.value = e.evento_id;
      opt.textContent = `${e.evento_nome} (${e.total})`;
      filtroEvento.appendChild(opt);
    }
    filtroEvento.value = selected;

    respostasResumo.textContent = `${data.total} presença(s) registrada(s)`;
    respostasBody.replaceChildren();
    if (data.respostas.length === 0) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 6;
      td.className = 'muted';
      td.textContent = 'Nenhuma presença registrada ainda.';
      tr.appendChild(td);
      respostasBody.appendChild(tr);
      return;
    }
    for (const r of data.respostas) {
      const tr = document.createElement('tr');
      const cells = [
        new Date(r.criado_em).toLocaleString('pt-BR'),
        r.evento_nome,
        r.nome,
        r.email,
        [r.curso, r.periodo].filter(Boolean).join(' · '),
        r.distancia_m == null ? '—' : (r.distancia_m < 1000 ? r.distancia_m + ' m' : (r.distancia_m / 1000).toFixed(1) + ' km'),
      ];
      for (const c of cells) {
        const td = document.createElement('td');
        td.textContent = c; // textContent evita XSS com dados digitados pelos usuários
        tr.appendChild(td);
      }
      const tdAcao = document.createElement('td');
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'smallBtn danger';
      del.textContent = 'Excluir';
      del.addEventListener('click', async () => {
        if (!confirm(`Excluir a presença de ${r.nome}?`)) return;
        await fetch('/api/responses?id=' + r.id, { method: 'DELETE', credentials: 'include' });
        loadResponses();
      });
      tdAcao.appendChild(del);
      tr.appendChild(tdAcao);
      respostasBody.appendChild(tr);
    }
  } catch (err) {
    console.error(err);
    respostasResumo.textContent = 'Erro ao carregar presenças.';
  }
}

filtroEvento.addEventListener('change', loadResponses);
document.getElementById('btnRespostasReload').addEventListener('click', loadResponses);
document.getElementById('btnRespostasCsv').addEventListener('click', () => {
  window.location.href = '/api/responses?format=csv&evento=' + encodeURIComponent(filtroEvento.value);
});
document.getElementById('btnLogout').addEventListener('click', async () => {
  await fetch('/api/login', { method: 'DELETE', credentials: 'include' });
  window.location.href = '/adm/index.html';
});
