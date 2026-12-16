// =========================================================
//  FormLOC — formulário de presença com geolocalização
// =========================================================

const form = document.getElementById("myForm");
const statusEl = document.getElementById("status");
const sub = document.getElementById("sub");
const reiniciarBtn = document.getElementById("reiniciar");
const demoEl = document.getElementById("demo");
const submitBtn = form.querySelector('button[type="submit"]');

let config = null;
let coords = null; // { lat, lng, distance }
let deviceIdPromise;

// ---------------------------------------------------------
//  Utilitários
// ---------------------------------------------------------
const toRad = (d) => (d * Math.PI) / 180;

// Distância entre dois pontos em metros (fórmula de Haversine)
function haversine(aLat, aLon, bLat, bLon) {
  const R = 6371000;
  const dLat = toRad(bLat - aLat);
  const dLon = toRad(bLon - aLon);
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function formatDistance(m) {
  return m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1).replace(".", ",")} km`;
}

function setStatus(text, type = "") {
  statusEl.textContent = text;
  statusEl.className = `status ${type}`.trim();
}

const geofenceOn = () => String(config?.LOCALIZACAO) === "true";

// Identificador do dispositivo: fingerprint do navegador, com UUID salvo como plano B.
function getDeviceId() {
  deviceIdPromise ??= (async () => {
    try {
      if (window.FingerprintJS) {
        const fp = await window.FingerprintJS.load();
        const { visitorId } = await fp.get();
        if (visitorId) return `fp_${visitorId}`;
      }
    } catch (err) {
      console.warn("Fingerprint indisponível, usando UUID:", err);
    }
    let uuid = null;
    try {
      uuid = localStorage.getItem("user_uuid");
      if (!uuid) {
        uuid = crypto.randomUUID();
        localStorage.setItem("user_uuid", uuid);
      }
    } catch {
      uuid = crypto.randomUUID();
    }
    return `uuid_${uuid}`;
  })();
  return deviceIdPromise;
}

// ---------------------------------------------------------
//  Geolocalização
// ---------------------------------------------------------
function liberarFormulario(ok) {
  form.classList.toggle("hidden", !ok);
  reiniciarBtn.classList.toggle("hidden", ok);
}

function verificarLocalizacao() {
  if (!navigator.geolocation) {
    setStatus("Seu navegador não suporta geolocalização.", "error");
    return;
  }

  setStatus("Verificando sua localização…");
  liberarFormulario(false);
  reiniciarBtn.classList.add("hidden");

  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const { latitude: lat, longitude: lng } = pos.coords;
      const distance = haversine(lat, lng, config.TARGET_LAT, config.TARGET_LNG);
      coords = { lat, lng, distance };
      const dentro = distance <= config.ALLOWED_RADIUS_METERS;

      if (!geofenceOn()) {
        setStatus(
          `Você está a ${formatDistance(distance)} do local (raio: ${formatDistance(config.ALLOWED_RADIUS_METERS)}).`,
          dentro ? "ok" : ""
        );
        liberarFormulario(true);
      } else if (dentro) {
        setStatus(`Localização confirmada ✅ (${formatDistance(distance)} do local)`, "ok");
        liberarFormulario(true);
      } else {
        setStatus(
          `Você está a ${formatDistance(distance)} do local — fora do raio permitido ❌`,
          "error"
        );
        liberarFormulario(false);
      }
    },
    (err) => {
      console.warn(err);
      coords = null;
      if (!geofenceOn()) {
        setStatus("Localização não informada — no modo demonstração o envio continua liberado.");
        liberarFormulario(true);
        return;
      }
      setStatus(
        err.code === err.PERMISSION_DENIED
          ? "Permita o acesso à localização para liberar o formulário."
          : "Não foi possível obter sua localização. Tente novamente.",
        "error"
      );
      liberarFormulario(false);
    },
    { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
  );
}

// ---------------------------------------------------------
//  Inicialização
// ---------------------------------------------------------
function preencherEventos(palestras) {
  const select = document.getElementById("evento");
  for (const [id, nome] of Object.entries(palestras || {})) {
    const option = document.createElement("option");
    option.value = id;
    option.textContent = nome;
    select.appendChild(option);
  }
}

document.addEventListener("DOMContentLoaded", async () => {
  getDeviceId();
  try {
    const res = await fetch("/api/config");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    config = await res.json();
    sub.textContent = config.EVENTO || "Registro de presença";
    preencherEventos(config.PALESTRAS);
    demoEl.classList.toggle("hidden", geofenceOn());
    verificarLocalizacao();
  } catch (err) {
    console.error("Erro ao carregar configuração:", err);
    setStatus("Não foi possível carregar o evento. Tente novamente em instantes.", "error");
    reiniciarBtn.classList.remove("hidden");
  }
});

// ---------------------------------------------------------
//  Envio
// ---------------------------------------------------------
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const select = document.getElementById("evento");
  const payload = {
    primaryId: await getDeviceId(),
    ID: select.value,
    nome: document.getElementById("nome").value.trim(),
    email: document.getElementById("email").value.trim(),
    curso: document.getElementById("curso").value,
    periodo: document.getElementById("periodo").value,
    lat: coords?.lat,
    lng: coords?.lng,
  };

  submitBtn.disabled = true;
  submitBtn.textContent = "Enviando…";
  try {
    const resp = await fetch("/api/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const j = await resp.json().catch(() => ({}));

    if (resp.ok) {
      setStatus(`Presença registrada em “${select.options[select.selectedIndex].text}” ✅`, "ok");
      form.reset();
      liberarFormulario(false);
    } else if (resp.status === 409) {
      setStatus("Este dispositivo já registrou presença neste evento ✅", "ok");
      liberarFormulario(false);
    } else {
      setStatus(j.error || `Erro ao enviar (${resp.status}).`, "error");
    }
  } catch (err) {
    console.error(err);
    setStatus("Erro de comunicação com o servidor.", "error");
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "Enviar";
  }
});

reiniciarBtn.addEventListener("click", () => {
  if (config) verificarLocalizacao();
  else location.reload();
});
