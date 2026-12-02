/* Delhi's Historical Public Infrastructure — scroll-driven map.
   Story content lives in story.js (window.STORY); data in data/*.json. No build step. */
(async function () {
  "use strict";

  // ---------- data ----------
  const load = p => fetch(p).then(r => { if (!r.ok) throw new Error(`${p}: ${r.status}`); return r.json(); });
  const [DATA, EMPIRES, ICONS, CITIES] = await Promise.all(
    ["data/monuments.json", "data/empires.json", "data/icons.json", "data/cities.geojson"].map(load));
  const STORY = window.STORY || [];

  const Y_MIN = -300, Y_MAX = 1947;
  // Empire colours: the single legend used by pins, step chips, slider bands and cards.
  const EMP_COLORS = {
    "Maurya": "#795548", "Gupta": "#c2185b", "Tomar": "#8e24aa", "Chauhan": "#5e35b1",
    "Delhi Sultanate Mamluk": "#3949ab", "Khaliji": "#1e88e5", "Tughlaq": "#00838f", "Sayyid": "#00897b",
    "Lodi": "#43a047", "Early Mughal": "#f9a825", "Suri": "#ef6c00", "Late Mughal": "#e53935", "British": "#546e7a"
  };
  const SHORT = { "Delhi Sultanate Mamluk": "Mamluk", "Khaliji": "Khalji", "Early Mughal": "Mughal" };
  const EMP = Object.fromEntries(EMPIRES.map(e => [e.name, e]));
  const EMP_COUNT = Object.fromEntries(EMPIRES.map(e => [e.name, DATA.filter(m => m.emp === e.name).length]));
  const BY_ID = Object.fromEntries(DATA.map(m => [m.id, m]));
  const empColor = e => EMP_COLORS[e] || "#776d69";
  const catKey = c => String(c).charAt(0);
  const catName = c => String(c).replace(/^\d+\.\s*/, "");
  const esc = s => String(s ?? "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  const fmtY = y => y < 0 ? `${-y} BCE` : `${y} CE`;
  const catIcon = (c, cls = "ico") => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[catKey(c)]}</svg>`;
  // icons in the write-up's category list
  document.querySelectorAll("[data-cat-icon]").forEach(el => el.innerHTML = catIcon(el.dataset.catIcon, ""));
  STORY.forEach(s => s.highlight = [].concat(s.highlight_empire || []).filter(n => {
    if (!EMP[n]) console.warn(`story.js step "${s.id}": unknown empire "${n}"`); return !!EMP[n];
  }));

  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const darkScheme = matchMedia("(prefers-color-scheme: dark)");
  const isDark = () => document.documentElement.dataset.theme ? document.documentElement.dataset.theme === "dark" : darkScheme.matches;
  const styleUrl = () => `https://tiles.openfreemap.org/styles/${isDark() ? "dark" : "positron"}`;

  // ---------- year scale (piecewise: empires readable, long gaps compressed) ----------
  const KNOTS = [...new Set([Y_MIN, Y_MAX, ...EMPIRES.flatMap(e => e.spans.flat())])].sort((a, b) => a - b);
  const W = KNOTS.slice(1).map((k, i) => Math.max(Math.sqrt(k - KNOTS[i]), 8));
  const CUM = W.reduce((a, w) => (a.push(a[a.length - 1] + w), a), [0]);
  const POS = CUM.map(c => c / CUM[CUM.length - 1] * 1000);
  const posAt = y => {
    y = Math.min(Y_MAX, Math.max(Y_MIN, y));
    for (let i = 1; i < KNOTS.length; i++) if (y <= KNOTS[i]) return POS[i - 1] + (y - KNOTS[i - 1]) / (KNOTS[i] - KNOTS[i - 1]) * (POS[i] - POS[i - 1]);
    return 1000;
  };
  const yearAt = p => {
    for (let i = 1; i < POS.length; i++) if (p <= POS[i]) return Math.round(KNOTS[i - 1] + (p - POS[i - 1]) / (POS[i] - POS[i - 1]) * (KNOTS[i] - KNOTS[i - 1]));
    return Y_MAX;
  };
  const activeEmpire = y => {
    let best = null, start = -Infinity;
    EMPIRES.forEach(e => e.spans.forEach(([a, b]) => { if (a <= y && y <= b && a > start) { best = e; start = a; } }));
    return best;
  };

  // ---------- state ----------
  const body = document.body;
  const state = {
    mode: "story",          // "story" | "explore"
    step: -1,
    year: STORY.length ? STORY[STORY.length - 1].year : Y_MAX,
    timeMode: "cumulative", // explore: "cumulative" | "era"
    cat: Object.fromEntries([...new Set(DATA.map(m => m.cat))].map(c => [c, true])),
    exploredOnce: false,
  };
  body.classList.add("story");

  // ---------- story ----------
  const stepsEl = document.getElementById("steps"), badge = document.getElementById("yearbadge");
  stepsEl.innerHTML = STORY.map((s, i) => `
    <article class="step" id="step-${esc(s.id)}" data-step="${i}">
      <div class="card">
        <p class="kicker"><span class="n">${String(i + 1).padStart(2, "0")} / ${String(STORY.length).padStart(2, "0")}</span>
          <span>Up to ${fmtY(s.year)}</span>${s.todo ? `<span class="draft" title="Placeholder text — rewrite in story.js">Draft</span>` : ""}</p>
        <h2>${esc(s.title)}</h2>
        ${String(s.text || "").split(/\n\s*\n/).map(p => `<p>${esc(p)}</p>`).join("")}
        ${s.highlight.length ? `<ul class="chips" aria-label="Highlighted empires">${s.highlight.map(n =>
          `<li><span class="dot" style="background:${empColor(n)}"></span>${esc(n)} <span style="opacity:.7">${esc(EMP[n].label)}</span></li>`).join("")}</ul>` : ""}
      </div>
    </article>`).join("");
  const stepEls = [...stepsEl.querySelectorAll(".step")];

  // ---------- fallback when the browser can't run the map (no WebGL) ----------
  // Story text, write-up and footer still work; the map area shows a still image instead.
  function webglAvailable() {
    try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); }
    catch { return false; }
  }
  function showNoMap(reason) {
    body.classList.add("no-map");
    document.getElementById("mapframe").insertAdjacentHTML("beforeend", `
      <figure class="nomap">
        <img src="images/map-fallback.jpg" alt="Map of Delhi showing the 94 monuments as pins coloured by empire">
        <figcaption><strong>The interactive map couldn't start in this browser.</strong>
          It needs WebGL (graphics acceleration), which is switched off or unavailable here. Turning on hardware
          acceleration in your browser settings, fully restarting the browser, or opening the page in another
          browser usually fixes it. Showing a still image of the map instead.</figcaption>
      </figure>`);
    console.warn("Interactive map disabled:", reason);
  }

  // ---------- map ----------
  const lons = DATA.map(m => m.lon), lats = DATA.map(m => m.lat);
  const ALL_BOUNDS = [[Math.min(...lons), Math.min(...lats)], [Math.max(...lons), Math.max(...lats)]];
  const first = STORY[0];
  if (!window.maplibregl || !webglAvailable()) { showNoMap(window.maplibregl ? "WebGL unavailable" : "MapLibre failed to load"); return; }
  let map;
  try {
    map = new maplibregl.Map({
      container: "map", style: styleUrl(),
      center: first ? first.center : [77.21, 28.6], zoom: first ? first.zoom : 11,
      attributionControl: { compact: true }, cooperativeGestures: true, dragRotate: false, pitchWithRotate: false,
    });
  } catch (err) { showNoMap(err?.message || err); return; }
  window.delhiMap = map;   // handle for debugging / automated checks
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
  map.addControl(new maplibregl.ScaleControl({ unit: "metric", maxWidth: 120 }), "bottom-left");
  const HANDLERS = ["scrollZoom", "dragPan", "boxZoom", "doubleClickZoom", "keyboard", "touchZoomRotate", "cooperativeGestures"];
  const setInteractive = on => HANDLERS.forEach(h => map[h] && (on ? map[h].enable() : map[h].disable()));
  setInteractive(false);
  new ResizeObserver(() => map.resize()).observe(document.getElementById("map"));

  const monumentsGeo = { type: "FeatureCollection", features: DATA.map(m => ({
    type: "Feature", geometry: { type: "Point", coordinates: [m.lon, m.lat] },
    properties: { id: m.id, emp: m.emp, cat: m.cat, catk: catKey(m.cat), built: m.built, lostF: m.lost ?? 99999 },
  })) };

  // OpenFreeMap styles compare properties some features lack (POI "rank" etc.), which logs
  // "Expected value to be of type number, but found null". Make those reads null-safe.
  const nullSafe = x => {
    if (!Array.isArray(x)) return x;
    const [op, a, b] = x;
    if (["<", "<=", ">", ">="].includes(op) && Array.isArray(a) && a[0] === "get" && a.length === 2 && typeof b === "number")
      return [op, ["coalesce", a, op[0] === "<" ? 1e9 : -1e9], b];
    return x.map(nullSafe);
  };

  function pinImage(color, k) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="98" viewBox="-1 -1 32 49">
      <path d="M15 0C6.7 0 0 6.6 0 14.8c0 11.1 15 32.7 15 32.7s15-21.6 15-32.7C30 6.6 23.3 0 15 0z" fill="${color}" stroke="rgba(0,0,0,.35)" stroke-width="1"/>
      <g transform="translate(6 5.8) scale(.75)" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${ICONS[k]}</g></svg>`;
    return new Promise((res, rej) => { const img = new Image(64, 98); img.onload = () => res(img); img.onerror = rej;
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg); });
  }
  const PIN_IMAGES = Promise.all(EMPIRES.flatMap(e => Object.keys(ICONS).map(async k =>
    [`pin|${e.name}|${k}`, await pinImage(empColor(e.name), k)])));
  const empMatch = ["match", ["get", "empire"], ...EMPIRES.flatMap(e => [e.name, empColor(e.name)]), "#776d69"];

  const NONE = ["has", "__none__"];   // a filter that matches nothing
  let overlayReady = false;
  map.on("style.load", async () => {
    overlayReady = false;
    map.getStyle().layers.forEach(l => {
      if (!l.filter) return;
      const f = nullSafe(l.filter);
      if (JSON.stringify(f) !== JSON.stringify(l.filter)) map.setFilter(l.id, f, { validate: false });
    });
    for (const [id, img] of await PIN_IMAGES) if (!map.hasImage(id)) map.addImage(id, img, { pixelRatio: 2 });
    if (!map.getSource("monuments")) map.addSource("monuments", { type: "geojson", data: monumentsGeo });
    if (!map.getSource("cities")) map.addSource("cities", { type: "geojson", data: CITIES });
    const firstSymbol = map.getStyle().layers.find(l => l.type === "symbol")?.id;
    if (!map.getLayer("city-fill")) {
      map.addLayer({ id: "city-fill", type: "fill", source: "cities", filter: NONE,
        paint: { "fill-color": empMatch, "fill-opacity": 0.18 } }, firstSymbol);
      map.addLayer({ id: "city-line", type: "line", source: "cities", filter: NONE,
        paint: { "line-color": empMatch, "line-width": 2, "line-dasharray": [2, 1.5] } }, firstSymbol);
    }
    if (!map.getLayer("pins")) map.addLayer({ id: "pins", type: "symbol", source: "monuments",
      layout: { "icon-image": ["concat", "pin|", ["get", "emp"], "|", ["get", "catk"]], "icon-anchor": "bottom",
                "icon-allow-overlap": true, "icon-ignore-placement": true, "symbol-sort-key": ["-", 0, ["get", "built"]] },
      paint: { "icon-opacity": 1, "icon-opacity-transition": { duration: 450 } } });
    overlayReady = true;
    render();
  });
  // The OpenFreeMap dark style asks for a sprite image ("wood-pattern") it doesn't ship; supply a blank one.
  map.on("styleimagemissing", e => { if (!map.hasImage(e.id)) map.addImage(e.id, { width: 1, height: 1, data: new Uint8Array(4) }); });
  const onSchemeChange = () => map.setStyle(styleUrl());
  darkScheme.addEventListener("change", onSchemeChange);

  // ---------- filters (only ever via setFilter / setPaintProperty) ----------
  const catFilter = () => ["in", ["get", "cat"], ["literal", Object.keys(state.cat).filter(k => state.cat[k])]];
  function timeFilter(y) { return ["all", ["<=", ["get", "built"], y], [">", ["get", "lostF"], y]]; }
  function render() {
    if (!overlayReady) return;
    if (state.mode === "story") {
      const s = STORY[Math.max(0, state.step)];
      if (!s) return;
      map.setFilter("pins", [...timeFilter(s.year), catFilter()]);
      map.setPaintProperty("pins", "icon-opacity", s.highlight.length
        ? ["case", ["in", ["get", "emp"], ["literal", s.highlight]], 1, 0.2] : 1);
      const city = s.city ? ["==", ["get", "name"], s.city] : NONE;
      map.setFilter("city-fill", city); map.setFilter("city-line", city);
    } else {
      const y = state.year, act = activeEmpire(y);
      const f = [...timeFilter(y), catFilter()];
      if (state.timeMode === "era") f.push(act ? ["==", ["get", "emp"], act.name] : NONE);
      map.setFilter("pins", f);
      map.setPaintProperty("pins", "icon-opacity", 1);
      map.setFilter("city-fill", NONE); map.setFilter("city-line", NONE);
    }
  }

  function moveCamera(opts) {
    if (reduceMotion.matches) map.jumpTo(opts);
    else map.flyTo({ ...opts, duration: 1500, essential: true });
  }
  function showStep(i) {
    const s = STORY[i]; if (!s) return;
    state.step = i;
    stepEls.forEach((el, j) => el.classList.toggle("is-active", j === i));
    badge.textContent = `By ${fmtY(s.year)}`;
    moveCamera({ center: s.center, zoom: s.zoom });
    render();
    updateStoryCounts(i);
  }

  // Live counts in the story legend: monuments on the map by this step's year, per category,
  // plus how many this step added since the previous one.
  const standingAt = (y, key) => DATA.filter(m => (key == null || m.cat === key) && m.built <= y && (m.lost == null || m.lost > y)).length;
  function updateStoryCounts(i) {
    const s = STORY[i]; if (!s) return;
    const prev = STORY[i - 1];
    document.querySelectorAll("#story-legend [data-count-key]").forEach(el => {
      const key = el.dataset.countKey, n = standingAt(s.year, key), d = prev ? n - standingAt(prev.year, key) : 0;
      el.innerHTML = `${d ? `<span class="delta">${d > 0 ? "+" : "−"}${Math.abs(d)}</span>` : ""}${n}`;
      el.title = `${n} on the map by ${fmtY(s.year)}` + (prev ? ` (${d >= 0 ? "+" : "−"}${Math.abs(d)} since ${fmtY(prev.year)})` : "");
    });
    const total = standingAt(s.year), dTotal = prev ? total - standingAt(prev.year) : 0;
    document.getElementById("story-total").textContent = `· ${total} by ${fmtY(s.year)}` + (dTotal ? ` (+${dTotal})` : "");
  }

  // ---------- story <-> explore ----------
  const exploreUI = document.getElementById("explore-ui");
  let popup = null, hintTimer = null;
  const hideHint = () => body.classList.add("hint-done");
  ["mousedown", "touchstart", "wheel"].forEach(ev => document.getElementById("map").addEventListener(ev, () => state.mode === "explore" && hideHint(), { passive: true }));
  function enterExplore(yearFromHash) {
    if (state.mode === "explore") return;
    state.mode = "explore";
    body.classList.replace("story", "explore");
    exploreUI.setAttribute("aria-hidden", "false");
    exploreUI.inert = false;
    setInteractive(true);
    if (yearFromHash != null) state.year = yearFromHash;
    else if (!state.exploredOnce && STORY.length) state.year = STORY[STORY.length - 1].year;
    state.exploredOnce = true;
    const pad = innerWidth > 760 ? { top: 120, bottom: 230, left: 380, right: 80 } : { top: 60, bottom: 250, left: 30, right: 30 };
    map.fitBounds(ALL_BOUNDS, { padding: pad, duration: reduceMotion.matches ? 0 : 1500 });
    clearTimeout(hintTimer); body.classList.remove("hint-done");
    hintTimer = setTimeout(hideHint, 6000);
    setYear(state.year);
  }
  function leaveExplore() {
    if (state.mode !== "explore") return;
    stop(); popup?.remove();
    state.mode = "story";
    body.classList.replace("explore", "story");
    exploreUI.setAttribute("aria-hidden", "true");
    exploreUI.inert = true;
    setInteractive(false);
    if (/^#-?\d+$/.test(location.hash)) history.replaceState(null, "", location.pathname + location.search);
  }
  exploreUI.inert = true;

  // Which step is active: the one crossing the middle of the viewport.
  const io = new IntersectionObserver(entries => {
    entries.forEach(en => {
      if (!en.isIntersecting) return;
      if (en.target.id === "explore") { enterExplore(); return; }
      leaveExplore();
      const i = Number(en.target.dataset.step);
      if (i !== state.step) showStep(i);
    });
  }, { rootMargin: "-50% 0px -50% 0px", threshold: 0 });
  stepEls.forEach(el => io.observe(el));
  io.observe(document.getElementById("explore"));
  if (STORY.length) badge.textContent = `By ${fmtY(STORY[0].year)}`;   // render() shows step 0 until a step is reached

  // ---------- explore: time slider ----------
  const slider = document.getElementById("year"), yrLabel = document.getElementById("yrLabel"),
        eraLabel = document.getElementById("eraLabel"), standing = document.getElementById("standing");
  const visibleAt = (m, y, act) => state.cat[m.cat] && m.built <= y && (m.lost == null || m.lost > y)
    && (state.timeMode === "cumulative" || (act && m.emp === act.name));
  function setYear(y) {
    state.year = Math.min(Y_MAX, Math.max(Y_MIN, Math.round(y)));
    slider.value = posAt(state.year);
    const act = activeEmpire(state.year);
    yrLabel.textContent = fmtY(state.year);
    eraLabel.innerHTML = act ? `<span class="dot" style="background:${empColor(act.name)}"></span>${esc(act.name)} <small>${esc(act.label)}</small>`
                             : `<small>Between the empires in our list</small>`;
    const n = DATA.filter(m => visibleAt(m, state.year, act)).length;
    standing.textContent = `${n} monument${n === 1 ? "" : "s"} shown`;
    ticks.querySelectorAll("button").forEach(t => t.classList.toggle("on", !!act && t.dataset.emp === act.name));
    if (state.mode === "explore") history.replaceState(null, "", "#" + state.year);
    render();
  }
  slider.addEventListener("input", () => { stop(); setYear(yearAt(Number(slider.value))); });
  slider.addEventListener("keydown", ev => {
    const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -25, PageUp: 25 }[ev.key];
    if (d) { ev.preventDefault(); stop(); setYear(state.year + d); }
  });
  const bands = document.getElementById("bands"), ticks = document.getElementById("ticks");
  EMPIRES.forEach((e, i) => {
    e.spans.forEach(([a, b]) => bands.insertAdjacentHTML("beforeend",
      `<span style="left:${posAt(a) / 10}%;width:${(posAt(b) - posAt(a)) / 10}%;background:${empColor(e.name)}"></span>`));
    const [a, b] = e.spans.reduce((x, s) => (s[1] - s[0] > x[1] - x[0] ? s : x));
    const btn = document.createElement("button");
    btn.type = "button"; btn.dataset.emp = e.name;
    btn.className = (i % 2 ? "r2" : "") + (i === EMPIRES.length - 1 ? " end" : "");
    btn.style.left = `${(posAt(a) + posAt(b)) / 20}%`;
    btn.title = `${e.name} · ${e.label} · ${EMP_COUNT[e.name]} monuments`;
    btn.innerHTML = `${esc(SHORT[e.name] || e.name)}<b>${EMP_COUNT[e.name]}</b>`;
    btn.onclick = () => { stop(); setYear(a); };
    ticks.appendChild(btn);
  });

  let timer = null;
  const playBtn = document.getElementById("play");
  function stop() { clearInterval(timer); timer = null; playBtn.textContent = "▶"; playBtn.setAttribute("aria-label", "Play"); }
  playBtn.onclick = () => {
    if (timer) return stop();
    if (state.year >= Y_MAX) setYear(Y_MIN);
    playBtn.textContent = "❚❚"; playBtn.setAttribute("aria-label", "Pause");
    let p = posAt(state.year);
    timer = setInterval(() => {
      p = Math.min(1000, p + 2.5);
      let y = yearAt(p); if (y <= state.year && p < 1000) y = state.year + 1;
      p = Math.max(p, posAt(y));
      setYear(y);
      if (state.year >= Y_MAX) stop();
    }, 60);
  };
  document.querySelectorAll("[data-mode]").forEach(b => b.onclick = () => {
    state.timeMode = b.dataset.mode;
    document.querySelectorAll("[data-mode]").forEach(x => x.classList.toggle("on", x === b));
    setYear(state.year);
  });

  // ---------- categories: one shared filter, shown in the story legend and the explore panel ----------
  const applyCats = () => { syncChecks(); state.mode === "explore" ? setYear(state.year) : render(); };
  document.querySelectorAll("[data-cat-list]").forEach(list => Object.keys(state.cat).sort().forEach(key => {
    const lab = document.createElement("label"); lab.className = "row-cat";
    const cb = document.createElement("input"); cb.type = "checkbox"; cb.checked = true; cb.dataset.key = key;
    cb.onchange = () => { state.cat[key] = cb.checked; applyCats(); };
    lab.append(cb);
    lab.insertAdjacentHTML("beforeend", `${catIcon(key)}<span>${esc(catName(key))}</span><span class="count" data-count-key="${esc(key)}">${DATA.filter(m => m.cat === key).length}</span>`);
    list.appendChild(lab);
  }));
  const syncChecks = () => document.querySelectorAll("[data-cat-list] input").forEach(cb => cb.checked = state.cat[cb.dataset.key]);
  document.querySelectorAll("[data-all]").forEach(b => b.onclick = () => { Object.keys(state.cat).forEach(k => state.cat[k] = true); applyCats(); });
  document.querySelectorAll("[data-none]").forEach(b => b.onclick = () => { Object.keys(state.cat).forEach(k => state.cat[k] = false); applyCats(); });
  updateStoryCounts(Math.max(0, state.step));
  if (innerWidth <= 760) { document.getElementById("catsec").open = false; document.getElementById("catsec-story").open = false; }

  // ---------- explore: popups ----------
  function builtText(m) {
    const e = EMP[m.emp];
    switch (m.prec) {
      case "year": return `Built ${fmtY(m.built)}`;
      case "decade": return `Built c. ${m.built}s`;
      case "century": {
        const n = Math.floor((Math.abs(m.built) - 1) / 100) + 1;
        const suf = (n % 100 >= 11 && n % 100 <= 13) ? "th" : ({ 1: "st", 2: "nd", 3: "rd" }[n % 10] || "th");
        return `Built ${n}${suf} century ${m.built < 0 ? "BCE" : "CE"}`;
      }
      default: return `No exact date: placed at the start of the ${e.name} period`;
    }
  }
  function card(m) {
    const e = EMP[m.emp];
    const photo = m.img ? `<img class="ph" src="${esc(m.img)}" alt="${esc(m.name)}">` : `<div class="noph">No openly licensed photo found</div>`;
    const status = m.status && m.status !== "None" ? `<div class="status">${esc(m.status)}</div>` : "";
    const sec = m.emp2 ? `<div class="e2">Also attributed: ${esc(m.emp2)}</div>` : "";
    return `<div class="pc">${photo}<div class="body">
      <h3>${esc(m.name)}</h3>
      <div class="sub">ASI S.No. ${esc(m.id)} · ${esc(m.loc)}</div>
      <span class="chip">${catIcon(m.cat)}${esc(catName(m.cat))}</span>
      <p class="desc">${esc(m.note)}</p>
      <div class="erabox"><div class="e1"><span class="dot" style="background:${empColor(e.name)}"></span>${esc(e.name)} · ${esc(e.label)}</div>
        <div class="e2">${esc(builtText(m))}${m.lost ? ` · lost c. ${m.lost}s` : ""}</div>${sec}</div>
      ${status}
      <div class="actions">
        <a href="https://www.openstreetmap.org/directions?route=%3B${m.lat}%2C${m.lon}#map=17/${m.lat}/${m.lon}" target="_blank" rel="noopener">Directions</a>
        <a href="https://www.google.com/maps/search/?api=1&query=${m.lat},${m.lon}" target="_blank" rel="noopener">Google Maps</a>
      </div>
      ${m.img ? `<div class="credit">Photo: ${esc(m.credit || "Wikimedia Commons")} · <a href="${esc(m.src)}" target="_blank" rel="noopener">Wikimedia Commons</a></div>` : ""}
    </div></div>`;
  }
  const POPUP_OFFSET = { "bottom": [0, -48], "bottom-left": [0, -48], "bottom-right": [0, -48], "top": [0, 0],
    "top-left": [0, 0], "top-right": [0, 0], "left": [16, -25], "right": [-16, -25], "center": [0, -25] };
  function openCard(m) {
    popup?.remove();
    popup = new maplibregl.Popup({ maxWidth: "320px", offset: POPUP_OFFSET }).setLngLat([m.lon, m.lat]).setHTML(card(m)).addTo(map);
    hideHint();
    // keep the whole card on screen (MapLibre doesn't auto-pan popups)
    const img = popup.getElement().querySelector("img");
    const fit = () => {
      if (!popup?.isOpen()) return;
      const r = popup.getElement().getBoundingClientRect(), f = document.getElementById("map").getBoundingClientRect(), pad = 12;
      const dx = r.left < f.left + pad ? r.left - f.left - pad : r.right > f.right - pad ? r.right - f.right + pad : 0;
      const tb = document.querySelector(".timebar").getBoundingClientRect();
      const top = f.top + pad, bottom = Math.min(f.bottom, tb.top) - pad;
      const dy = r.top < top ? r.top - top : r.bottom > bottom ? Math.min(r.bottom - bottom, r.top - top) : 0;
      if (dx || dy) map.panBy([dx, dy], { duration: reduceMotion.matches ? 0 : 400 });
    };
    if (img && !img.complete) img.addEventListener("load", fit, { once: true });
    requestAnimationFrame(fit);
  }
  map.on("click", "pins", ev => { if (state.mode === "explore") openCard(BY_ID[ev.features[0].properties.id]); });
  map.on("mouseenter", "pins", () => { if (state.mode === "explore") map.getCanvas().style.cursor = "pointer"; });
  map.on("mouseleave", "pins", () => { map.getCanvas().style.cursor = ""; });

  // ---------- explore: search ----------
  const q = document.getElementById("q"), res = document.getElementById("results");
  q.addEventListener("input", () => {
    const t = q.value.trim().toLowerCase();
    if (!t) { res.style.display = "none"; return; }
    const hits = DATA.filter(m => [m.name, m.loc, m.note, m.emp].join(" ").toLowerCase().includes(t)).slice(0, 30);
    res.innerHTML = hits.length ? "" : `<div><small>No matches</small></div>`;
    hits.forEach(m => {
      const d = document.createElement("div"); d.tabIndex = 0;
      d.innerHTML = `${esc(m.name)}<small>${esc(m.emp)} · ${fmtY(m.built)} · ${esc(m.loc)}</small>`;
      d.onclick = d.onkeydown = ev => {
        if (ev.type === "keydown" && ev.key !== "Enter") return;
        stop(); state.cat[m.cat] = true; syncChecks();
        if (!visibleAt(m, state.year, activeEmpire(state.year))) {
          let y = m.built;
          if (state.timeMode === "era" && activeEmpire(y)?.name !== m.emp) { const sp = EMP[m.emp].spans.find(([, b]) => b >= y); if (sp) y = Math.max(y, sp[0]); }
          setYear(y);
        }
        moveCamera({ center: [m.lon, m.lat], zoom: 15.5 }); openCard(m); res.style.display = "none";
      };
      res.appendChild(d);
    });
    res.style.display = "block";
  });

  // ---------- deep links: index.html#1857 opens the explorer at that year ----------
  const hashYear = () => { const m = location.hash.match(/^#(-?\d{1,4})$/); return m ? Number(m[1]) : null; };
  const initial = hashYear();
  if (initial != null) {
    document.getElementById("explore").scrollIntoView({ behavior: "instant", block: "end" });
    enterExplore(initial);
  }
  window.addEventListener("hashchange", () => {
    const y = hashYear(); if (y == null || y === state.year) return;
    if (state.mode !== "explore") { document.getElementById("explore").scrollIntoView({ block: "end" }); enterExplore(y); }
    else setYear(y);
  });
  if (initial == null) setYear(state.year);   // initialise the slider UI (not shown until explore)
})().catch(err => {
  console.error(err);
  const el = document.getElementById("steps");
  if (el) el.insertAdjacentHTML("afterbegin", `<p style="padding:24px">Sorry, the map could not load. Please try reloading the page or opening it in another browser.</p>`);
});
