/* Arrasto · Itanhaém — consulta de condições por dia e hora.
   Dados: Open-Meteo (tempo + mar, sem chave) e tides.json (tábua de marés salva no app). */
(() => {
  const WX = "https://api.open-meteo.com/v1/forecast";
  const MAR = "https://marine-api.open-meteo.com/v1/marine";
  const LAT = -24.18, LON = -46.79;      // Itanhaém (tempo)
  const MLAT = -24.25, MLON = -46.75;    // ponto de mar em frente à praia (ondas/correnteza)
  const DIAS = ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"];
  const NOMES16 = ["Norte", "Nor-nordeste", "Nordeste", "Les-nordeste", "Leste", "Les-sudeste", "Sudeste", "Su-sudeste",
    "Sul", "Su-sudoeste", "Sudoeste", "Oés-sudoeste", "Oeste", "Oés-noroeste", "Noroeste", "Nor-noroeste"];
  const SETOR16 = ["N", "NNE", "NE", "ENE", "L", "ESE", "SE", "SSE", "S", "SSO", "SO", "OSO", "O", "ONO", "NO", "NNO"];
  const $ = (id) => document.getElementById(id);
  const nome = (d) => NOMES16[Math.round((((d % 360) + 360) % 360) / 22.5) % 16];
  const sig = (d) => SETOR16[Math.round((((d % 360) + 360) % 360) / 22.5) % 16];
  const br = (x, nd = 1) => x.toFixed(nd).replace(".", ",");
  const pad = (n) => String(n).padStart(2, "0");
  const hm = (s) => { const [h, m] = s.split(":"); return +h + +m / 60; };
  const fmt = (x) => `${pad(Math.floor(x))}:${pad(Math.round((x % 1) * 60) % 60)}`;

  let TIDES = {};
  fetch("tides.json").then((r) => r.json()).then((j) => { TIDES = j.mares || {}; }).catch(() => {});

  /* ---------- tema por clima (ver design-system.html) ---------- */
  function tema({ cloud, pprob, pmm, code, isDay }) {
    if (code >= 95) return "tempestade";
    if (pmm >= 5 || [65, 82].includes(code)) return "chuva-forte";
    if ((pprob >= 50 && pmm > 0) || (code >= 51 && code <= 67) || [80, 81].includes(code)) return "chuva";
    if (cloud >= 80) return isDay ? "nublado" : "noite-nuvem";
    if (cloud >= 35) return isDay ? "parcial" : "noite-nuvem";
    return isDay ? "sol" : "noite";
  }
  const TEMAS = {
    "sol": { icon: "w_sol", txt: "Céu aberto" },
    "parcial": { icon: "w_sol_nuvem", txt: "Parcialmente nublado" },
    "nublado": { icon: "w_nublado", txt: "Céu fechado" },
    "chuva": { icon: "w_chuva", txt: "Chuva fraca" },
    "chuva-forte": { icon: "w_chuva_forte", txt: "Chuva forte" },
    "tempestade": { icon: "w_tempestade", txt: "Tempestade" },
    "noite": { icon: "w_lua", txt: "Céu limpo" },
    "noite-nuvem": { icon: "w_lua_nuvem", txt: "Noite nublada" },
  };

  /* ---------- maré ---------- */
  function parseMares(str) {
    return str.split(",").map((s) => s.trim()).filter(Boolean).map((p) => {
      const [t, v] = p.split("="); return [hm(t.trim()), parseFloat(v)];
    }).filter((x) => !isNaN(x[0]) && !isNaN(x[1]));
  }
  function addDays(iso, n) {
    const d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() + n);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }
  function seqMares(iso, manual) {
    const seq = [];
    if (manual && manual.length) manual.forEach(([t, v]) => seq.push([t, v]));
    else {
      [-1, 0, 1].forEach((o) => (TIDES[addDays(iso, o)] || []).forEach((p) => {
        const [t, v] = p.split("="); seq.push([o * 24 + hm(t), parseFloat(v)]);
      }));
    }
    return seq.sort((a, b) => a[0] - b[0]);
  }
  function estadoMare(seq, h) {
    const t = h + 0.5;
    const prev = seq.filter((m) => m[0] <= t), next = seq.filter((m) => m[0] > t);
    if (!prev.length || !next.length) return null;
    const [tp, hp] = prev[prev.length - 1], [tn, hn] = next[0];
    const wrap = (x) => fmt(((x % 24) + 24) % 24);
    if (hn > hp) return { rising: true, big: "Subindo", sub: `Cheia às ${wrap(tn)} (${br(hn)} m)<br>Baixa às ${wrap(tp)}` };
    return { rising: false, big: "Descendo", sub: `Baixa às ${wrap(tn)} (${br(hn)} m)<br>Cheia foi às ${wrap(tp)}` };
  }

  /* ---------- busca + montagem ---------- */
  async function carregar(iso, h) {
    const [w, m] = await Promise.all([
      fetch(`${WX}?latitude=${LAT}&longitude=${LON}&hourly=temperature_2m,precipitation_probability,precipitation,wind_speed_10m,wind_direction_10m,wind_gusts_10m,cloud_cover,weather_code,is_day&timezone=America%2FSao_Paulo&start_date=${iso}&end_date=${iso}`).then((r) => { if (!r.ok) throw new Error("tempo"); return r.json(); }),
      fetch(`${MAR}?latitude=${MLAT}&longitude=${MLON}&hourly=wave_height,wave_direction,wave_period,swell_wave_height,swell_wave_direction,swell_wave_period,ocean_current_velocity,ocean_current_direction,sea_surface_temperature,sea_level_height_msl&timezone=America%2FSao_Paulo&start_date=${iso}&end_date=${iso}`).then((r) => { if (!r.ok) throw new Error("mar"); return r.json(); }),
    ]);
    return { w: w.hourly, m: m.hourly };
  }

  function avaliar(iso, h, { w, m }, manual) {
    const h2 = Math.min(h + 1, 23);
    const air = w.temperature_2m[h], cloud = w.cloud_cover[h];
    const pprob = Math.max(w.precipitation_probability[h], w.precipitation_probability[h2]);
    const pmm = Math.max(w.precipitation[h], w.precipitation[h2]);
    const wind = w.wind_speed_10m[h], wdir = w.wind_direction_10m[h];
    const gust = Math.max(w.wind_gusts_10m[h], w.wind_gusts_10m[h2]);
    const wave = m.wave_height[h], wper = m.wave_period[h], wdr = m.wave_direction[h];
    const sw = m.swell_wave_height[h], swper = m.swell_wave_period[h], swdr = m.swell_wave_direction[h];
    const cur = m.ocean_current_velocity[h], cdir = m.ocean_current_direction[h];
    const sea = m.sea_surface_temperature[h];
    if ([air, wind, wave, cur].some((x) => x == null)) throw new Error("sem dados para essa hora");

    // maré: tábua salva (ou digitada) > estimativa do modelo
    let est = false;
    let ms = estadoMare(seqMares(iso, manual), h);
    if (!ms) {
      est = true;
      const a0 = m.sea_level_height_msl[Math.max(h - 1, 0)], a1 = m.sea_level_height_msl[h2];
      const rising = a1 > a0;
      ms = { rising, big: rising ? "Subindo" : "Descendo", sub: "Estimado pelo modelo<br>confira a tábua" };
    }

    // veredito — mesmas regras da skill pesca-arrasto-itanhaem
    const lv = {
      onda: wave > 1.5 ? 2 : wave > 1.0 ? 1 : 0,
      vento: wind > 25 || gust > 40 ? 2 : wind > 15 || gust > 30 ? 1 : 0,
      corr: cur > 3.5 ? 2 : cur > 2.0 ? 1 : 0,
      chuva: pprob >= 80 && pmm >= 2 ? 2 : pprob >= 50 ? 1 : 0,
    };
    const dot = (n) => ["", "y", "r"][n];
    const vscore = Math.max(lv.onda, lv.vento, lv.corr, pprob >= 80 && pmm >= 2 ? 2 : pprob >= 70 ? 1 : 0);
    const probs = [];
    if (lv.onda) probs.push(lv.onda === 1 ? "mar mexido" : "mar grande");
    if (lv.vento) probs.push(lv.vento === 2 ? "vento forte" : "vento moderado");
    if (lv.corr) probs.push("correnteza forte");
    if (vscore && pprob >= 70) probs.push("chuva provável");
    let vclass = "", vmark = "✓", vtitle = "BOM PARA ARRASTAR", vsub;
    if (vscore === 0) {
      const p = [wave <= 1.0 ? "Mar pequeno" : "Mar ok", wind <= 15 ? "vento fraco" : "vento ok", ms.rising ? "maré subindo" : "maré descendo"];
      vsub = `${p[0]}, ${p[1]} e ${p[2]}`;
    } else if (vscore === 1) {
      vclass = "warn"; vmark = "!"; vtitle = "DÁ, MAS COM ATENÇÃO";
      vsub = (probs.join(", ") || "condições medianas"); vsub = vsub[0].toUpperCase() + vsub.slice(1);
    } else {
      vclass = "bad"; vmark = "✕"; vtitle = "NÃO RECOMENDADO";
      vsub = (probs.join(", ") || "condições ruins"); vsub = vsub[0].toUpperCase() + vsub.slice(1);
    }

    // clima → tema/ícone do cabeçalho
    const th = tema({ cloud, pprob, pmm, code: w.weather_code[h], isDay: !!w.is_day[h] });
    const cond = TEMAS[th].txt + (th === "nublado" || th === "parcial" || th.startsWith("noite") ? (pprob >= 50 && pmm > 0 ? " · chuva fraca" : "") : "");

    const vf = wind <= 15 ? "Fraco" : wind <= 25 ? "Moderado" : "Forte";
    const cf = cur <= 2 ? "Fraca" : cur <= 3.5 ? "Moderada" : "Forte";
    const d = new Date(iso + "T12:00:00");

    return { air, cloud, pprob, pmm, wind, wdir, gust, wave, wper, wdr, sw, swper, swdr, cur, cdir, sea, est, ms, lv, vscore, vclass, vmark, vtitle, vsub, th, cond, vf, cf, d };
  }

  function montar(iso, h, dados, manual) {
    const { air, cloud, pprob, pmm, wind, wdir, gust, wave, wper, wdr, sw, swper, swdr, cur, cdir, sea, est, ms, lv, vscore, vclass, vmark, vtitle, vsub, th, cond, vf, cf, d } = avaliar(iso, h, dados, manual);
    const dot = (n) => ["", "y", "r"][n];
    const card = $("card");
    card.className = "card t-" + th;
    $("hdr_icon").src = `assets/ic_${TEMAS[th].icon}.png`;
    $("air").textContent = Math.round(air); $("air2").textContent = Math.round(air); $("sea").textContent = Math.round(sea);
    $("cond").textContent = cond;
    $("time").textContent = `${pad(h)}:00`;
    $("dateLbl").textContent = `${DIAS[d.getDay()]} · ${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
    $("window").textContent = `${h}h – ${(h + 1) % 24}h`;
    $("verdict").className = "verdict " + vclass;
    $("vmark").textContent = vmark; $("vtitle").textContent = vtitle; $("vsub").textContent = vsub;
    $("mare_big").textContent = ms.big; $("mare_sub").innerHTML = ms.sub; $("d_mare").className = "dot " + (ms.rising ? "" : "y");
    $("onda_big").textContent = br(wave);
    $("onda_sub").innerHTML = `Swell ${br(sw)} m · ${sig(swdr)} · ${Math.round(swper)} s<br>Onda de ${sig(wdr)} · ${Math.round(wper)} s`;
    $("d_onda").className = "dot " + dot(lv.onda);
    $("vento_big").textContent = Math.round(wind);
    $("vento_sub").innerHTML = `${vf} · de ${nome(wdir)}<br>Rajada até ${Math.round(gust)} km/h`;
    $("d_vento").className = "dot " + dot(lv.vento);
    $("corr_big").textContent = Math.round(cur);
    $("corr_arrow").style.transform = `rotate(${Math.round(cdir)}deg)`;
    $("corr_sub").innerHTML = `${cf} · vai p/ ${nome(cdir)}<br>ao longo da praia`;
    $("d_corr").className = "dot " + dot(lv.corr);
    $("chuva_big").textContent = Math.round(pprob);
    $("chuva_sub").innerHTML = (pprob < 30 ? "Sem chuva prevista" : pprob < 70 || pmm < 2 ? "Pancada fraca possível" : "Chuva provável") +
      (pmm > 0 ? `<br>cerca de ${br(pmm)} mm/h` : "<br>sem acumulado previsto");
    $("d_chuva").className = "dot " + dot(lv.chuva);
    $("temp_sub").innerHTML = `${sea >= 23 ? "Água morna" : "Água fria"}<br>${TEMAS[th].txt}`;
    $("foot").textContent = `Previsão de modelo (Open-Meteo) · maré: ${est ? "estimada" : "tabuademares.com"} · confira na praia antes de entrar`;
    card.hidden = false;
    return { est };
  }

  /* ---------- escala do card (1080 px de largura → tela do celular) ---------- */
  function escalar() {
    const card = $("card"), stage = $("stage");
    const s = Math.min(1, stage.clientWidth / 1080);
    card.style.transform = `scale(${s})`;
    stage.style.height = card.hidden ? "0" : `${2050 * s}px`;
  }
  window.addEventListener("resize", escalar);

  /* ---------- UI ---------- */
  const hoje = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(new Date());
  const sel = $("hour");
  for (let i = 0; i < 24; i++) sel.add(new Option(`${pad(i)}h – ${pad((i + 1) % 24)}h`, i));
  sel.value = "18";
  $("date").value = hoje();
  $("date").min = hoje();            // consulta de hoje até 7 dias à frente
  $("date").max = addDays(hoje(), 7);

  async function ver() {
    const iso = $("date").value, h = +sel.value, msg = $("msg");
    msg.className = "msg"; msg.textContent = "Buscando previsão…";
    const manual = parseMares($("mares").value || "");
    $("manual").hidden = !!(TIDES[iso] || []).length;
    try {
      const dados = await carregar(iso, h);
      const { est } = montar(iso, h, dados, manual);
      msg.textContent = est ? "Maré estimada pelo modelo — digite a tábua acima para corrigir." : "";
      escalar();
      history.replaceState(null, "", `?d=${iso}&h=${h}`);
    } catch (e) {
      $("card").hidden = true; escalar();
      msg.className = "msg err";
      msg.textContent = `Não consegui buscar a previsão (${e.message}). A consulta vai de hoje até 7 dias à frente. Confira a internet e o dia escolhido.`;
    }
  }

  /* ---------- aba Semana: resumo dos próximos 7 dias na janela 18h–19h ---------- */
  const H_SEMANA = 18;
  const fatiar = (hourly, i) => Object.fromEntries(Object.entries(hourly).map(([k, v]) => [k, Array.isArray(v) ? v.slice(i * 24, i * 24 + 24) : v]));
  async function carregarSemana(ini, fim) {
    const [w, m] = await Promise.all([
      fetch(`${WX}?latitude=${LAT}&longitude=${LON}&hourly=temperature_2m,precipitation_probability,precipitation,wind_speed_10m,wind_direction_10m,wind_gusts_10m,cloud_cover,weather_code,is_day&timezone=America%2FSao_Paulo&start_date=${ini}&end_date=${fim}`).then((r) => { if (!r.ok) throw new Error("tempo"); return r.json(); }),
      fetch(`${MAR}?latitude=${MLAT}&longitude=${MLON}&hourly=wave_height,wave_direction,wave_period,swell_wave_height,swell_wave_direction,swell_wave_period,ocean_current_velocity,ocean_current_direction,sea_surface_temperature,sea_level_height_msl&timezone=America%2FSao_Paulo&start_date=${ini}&end_date=${fim}`).then((r) => { if (!r.ok) throw new Error("mar"); return r.json(); }),
    ]);
    return { w: w.hourly, m: m.hourly };
  }
  async function verSemana() {
    const box = $("semana"), msg = $("msg");
    msg.className = "msg"; msg.textContent = "Buscando a semana…";
    const ini = hoje(), N = 7, fim = addDays(ini, N - 1);
    try {
      const dados = await carregarSemana(ini, fim);
      const dias = [];
      for (let i = 0; i < N; i++) {
        const iso = addDays(ini, i);
        try {
          const r = avaliar(iso, H_SEMANA, { w: fatiar(dados.w, i), m: fatiar(dados.m, i) }, null);
          r.iso = iso; r.i = i;
          r.rank = r.vscore * 10 + r.wave * 2 + r.wind / 10 + r.pprob / 50 + (r.ms.rising ? 0 : 0.5);
          dias.push(r);
        } catch (e) { dias.push({ iso, i, erro: true }); }
      }
      const ok = dias.filter((d) => !d.erro && d.vscore <= 1);
      const melhor = ok.length ? ok.reduce((a, b) => (b.rank < a.rank ? b : a)) : null;
      box.innerHTML = `<div class="sem-top">Janela das <b>${H_SEMANA}h às ${H_SEMANA + 1}h</b> em cada dia. Toque num dia para ver o card completo.</div>` +
        dias.map((d) => {
          const dt = new Date(d.iso + "T12:00:00");
          const rot = `${d.i === 0 ? "HOJE" : DIAS[dt.getDay()]}<small>${pad(dt.getDate())}/${pad(dt.getMonth() + 1)}</small>`;
          if (d.erro) return `<div class="srow off"><div class="sday">${rot}</div><div class="sinfo">sem previsão para este dia</div></div>`;
          const cls = ["ok", "warn", "bad"][d.vscore], txt = ["BOM", "ATENÇÃO", "RUIM"][d.vscore];
          return `<button class="srow ${cls}" data-iso="${d.iso}">
            <div class="sday">${rot}</div>
            <img src="assets/ic_${TEMAS[d.th].icon}.png" alt="${TEMAS[d.th].txt}">
            <div class="smain"><div class="schip ${cls}">${txt}${melhor && melhor.iso === d.iso ? ' · <span>melhor dia ★</span>' : ""}</div>
              <div class="sinfo">Onda <b>${br(d.wave)} m</b> · Vento <b>${Math.round(d.wind)} km/h</b><br>Chuva <b>${Math.round(d.pprob)}%</b> · Maré <b>${d.ms.rising ? "subindo ↑" : "descendo ↓"}</b></div></div>
          </button>`;
        }).join("") + `<div class="sem-note">Previsão de modelo (Open-Meteo) + tábua do tabuademares.com. Os dias mais distantes podem mudar.</div>`;
      box.querySelectorAll("button.srow").forEach((b) => b.addEventListener("click", () => {
        $("date").value = b.dataset.iso; $("hour").value = String(H_SEMANA); aba("dia");
      }));
      msg.textContent = "";
    } catch (e) {
      box.innerHTML = ""; msg.className = "msg err";
      msg.textContent = `Não consegui buscar a semana (${e.message}). Confira a internet.`;
    }
  }
  function aba(qual) {
    const dia = qual === "dia";
    $("tab-dia").classList.toggle("on", dia); $("tab-sem").classList.toggle("on", !dia);
    $("f").hidden = !dia; $("stage").hidden = !dia; $("semana").hidden = dia;
    if (dia) ver(); else { $("manual").hidden = true; $("card").hidden || 0; verSemana(); }
  }
  $("tab-dia").addEventListener("click", () => aba("dia"));
  $("tab-sem").addEventListener("click", () => aba("sem"));

  $("f").addEventListener("submit", (e) => { e.preventDefault(); ver(); });

  const q = new URLSearchParams(location.search);
  if (q.get("d")) $("date").value = q.get("d");
  if (q.get("h")) sel.value = q.get("h");
  // espera tides.json antes da primeira consulta
  fetch("tides.json").then(() => {}).catch(() => {}).finally(() => setTimeout(() => (q.get("tab") === "sem" ? aba("sem") : ver()), 150));

  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js").catch(() => {});
})();
