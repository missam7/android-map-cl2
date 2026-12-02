/* هواشناسی (مثل Windy): لایه‌ی بارش (رادار) و ابر با خط زمان، باد متحرک، دما؛
   لمس هر نقطه ← وضعیت فعلی و پیش‌بینی ساعتی و ۷ روزه. داده: Open-Meteo و RainViewer (بدون کلید) */
(function (root) {
'use strict';
const FM = root.FM || (root.FM = {});
const { el, esc, store, toast, dialog } = FM;
const Lb = () => root.Lib || {};
const N0 = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 0 }), N1 = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 1 });
const faDigits = (s) => String(s).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]);
const WMO = { 0: ['☀️', 'آسمان صاف'], 1: ['🌤️', 'عمدتاً صاف'], 2: ['⛅', 'نیمه‌ابری'], 3: ['☁️', 'ابری'], 45: ['🌫️', 'مه'], 48: ['🌫️', 'مه یخ‌زده'], 51: ['🌦️', 'نم‌نم باران ضعیف'], 53: ['🌦️', 'نم‌نم باران'], 55: ['🌦️', 'نم‌نم باران شدید'], 56: ['🌧️', 'نم‌نم یخ‌زده'], 57: ['🌧️', 'نم‌نم یخ‌زده شدید'], 61: ['🌧️', 'باران ضعیف'], 63: ['🌧️', 'باران'], 65: ['🌧️', 'باران شدید'], 66: ['🌧️', 'باران یخ‌زده'], 67: ['🌧️', 'باران یخ‌زده شدید'], 71: ['🌨️', 'برف ضعیف'], 73: ['🌨️', 'برف'], 75: ['❄️', 'برف شدید'], 77: ['🌨️', 'دانه‌های برف'], 80: ['🌦️', 'رگبار ضعیف'], 81: ['🌧️', 'رگبار'], 82: ['⛈️', 'رگبار شدید'], 85: ['🌨️', 'رگبار برف'], 86: ['❄️', 'رگبار برف شدید'], 95: ['⛈️', 'رعدوبرق'], 96: ['⛈️', 'رعدوبرق و تگرگ'], 99: ['⛈️', 'رعدوبرق و تگرگ شدید'] };
const wmo = (c) => WMO[c] || ['❔', 'نامشخص'];
const DIRS = ['شمالی', 'شمال‌شرقی', 'شرقی', 'جنوب‌شرقی', 'جنوبی', 'جنوب‌غربی', 'غربی', 'شمال‌غربی'];
const dirName = (d) => DIRS[Math.round(((d % 360) + 360) % 360 / 45) % 8];
const windText = (s, d, g) => `باد ${dirName(d)} ${N0.format(s)} کیلومتر بر ساعت${g ? ` (وزش تا ${N0.format(g)})` : ''}`;

/* ───── داده‌ی پیش‌بینی ───── */
async function getJson(url, timeout) {
  const Http = Lb().Http; if (!Http) throw new Error('بدون شبکه‌ی بومی');
  const r = await Http.get({ url, headers: { Accept: 'application/json' }, responseType: 'json', connectTimeout: timeout || 12000, readTimeout: timeout || 20000 });
  if (r.status !== 200) throw new Error('HTTP ' + r.status); return typeof r.data === 'string' ? JSON.parse(r.data) : r.data;
}
const cache = new Map();
async function forecast(lat, lng) {
  const key = lat.toFixed(2) + ',' + lng.toFixed(2), hit = cache.get(key); if (hit && Date.now() - hit.t < 10 * 60000) return hit.d;
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m,is_day&hourly=temperature_2m,precipitation_probability,precipitation,weather_code,wind_speed_10m,wind_direction_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,sunrise,sunset,uv_index_max&timezone=auto&forecast_days=7&wind_speed_unit=kmh`;
  const d = await getJson(url); if (!d || !d.current) throw new Error('پاسخ نامعتبر'); cache.set(key, { t: Date.now(), d }); if (cache.size > 40) cache.delete(cache.keys().next().value); return d;
}
async function brief(lat, lng) {
  const c = (await forecast(lat, lng)).current, w = wmo(c.weather_code);
  return `${w[0]} ${N0.format(c.temperature_2m)}° · ${w[1]} · ${windText(c.wind_speed_10m, c.wind_direction_10m)}`;
}

/* ───── پنجره‌ی پیش‌بینی کامل ───── */
const hhmm = (s) => faDigits(String(s).slice(11, 16));
function dayName(s) { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Intl.DateTimeFormat('fa-IR', { weekday: 'long', month: 'numeric', day: 'numeric' }).format(new Date(y, m - 1, d)); }
function spark(vals, w, h) {
  const mn = Math.min(...vals), mx = Math.max(...vals), pad = 8, span = mx - mn || 1;
  const pts = vals.map((v, i) => [pad + (w - 2 * pad) * i / Math.max(1, vals.length - 1), h - pad - (h - 2 * pad) * (v - mn) / span]);
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" height="${h}" preserveAspectRatio="none" aria-hidden="true"><polyline fill="none" stroke="#f26a1b" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" points="${pts.map((p) => p.map((x) => x.toFixed(1)).join(',')).join(' ')}"/>${pts.filter((_, i) => i % 3 === 0).map((p) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="2.6" fill="#fff" stroke="#f26a1b" stroke-width="1.6"/>`).join('')}</svg>`;
}
function renderForecast(box, d, title) {
  const c = d.current, w = wmo(c.weather_code); box.textContent = '';
  const cur = el('div', { class: 'wx-cur' });
  cur.innerHTML = `<div class="wx-big"><span class="wx-ic">${w[0]}</span><b>${N0.format(c.temperature_2m)}°</b></div><div class="wx-d"><div>${esc(w[1])}</div><small>احساس واقعی ${N0.format(c.apparent_temperature)}°</small></div>`;
  box.appendChild(el('div', { class: 'pop-sub', text: title })); box.appendChild(cur);
  const grid = el('div', { class: 'wx-grid' }), item = (k, v) => grid.appendChild(el('div', {}, [el('small', { text: k }), el('b', { text: v })]));
  item('باد', `${N0.format(c.wind_speed_10m)} km/h ${dirName(c.wind_direction_10m)}`); item('وزش', N0.format(c.wind_gusts_10m) + ' km/h'); item('رطوبت', N0.format(c.relative_humidity_2m) + '٪'); item('ابر', N0.format(c.cloud_cover) + '٪');
  item('فشار', N0.format(c.pressure_msl) + ' hPa'); item('بارش', N1.format(c.precipitation) + ' mm');
  if (d.daily) { item('شاخص UV', N0.format(d.daily.uv_index_max[0])); item('طلوع/غروب', hhmm(d.daily.sunrise[0]) + ' / ' + hhmm(d.daily.sunset[0])); }
  box.appendChild(grid);
  if (d.hourly) {
    let i0 = d.hourly.time.findIndex((t) => t >= c.time.slice(0, 13)); if (i0 < 0) i0 = 0; const idx = Array.from({ length: 24 }, (_, k) => i0 + k).filter((i) => i < d.hourly.time.length);
    box.appendChild(el('h4', { class: 'wx-h', text: 'ساعت‌به‌ساعت (۲۴ ساعت آینده)' }));
    const sp = el('div', { class: 'wx-spark' }); sp.innerHTML = spark(idx.map((i) => d.hourly.temperature_2m[i]), 240, 54); box.appendChild(sp);
    const strip = el('div', { class: 'wx-strip' });
    idx.forEach((i) => { const hw = wmo(d.hourly.weather_code[i]); const col = el('div', { class: 'wx-hr' }); col.innerHTML = `<small>${hhmm(d.hourly.time[i])}</small><span>${hw[0]}</span><b>${N0.format(d.hourly.temperature_2m[i])}°</b><small class="rain">${d.hourly.precipitation_probability[i] != null ? N0.format(d.hourly.precipitation_probability[i]) + '٪' : ''}</small>`; strip.appendChild(col); });
    box.appendChild(strip);
  }
  if (d.daily) {
    box.appendChild(el('h4', { class: 'wx-h', text: 'پیش‌بینی ۷ روز آینده' }));
    const list = el('div', { class: 'wx-days' });
    d.daily.time.forEach((t, i) => { const dw = wmo(d.daily.weather_code[i]); const r = el('div', { class: 'wx-day' }); r.innerHTML = `<span class="dn">${esc(dayName(t))}</span><span class="di" title="${esc(dw[1])}">${dw[0]}</span><span class="dt"><b>${N0.format(d.daily.temperature_2m_max[i])}°</b> <small>${N0.format(d.daily.temperature_2m_min[i])}°</small></span><span class="dr">${d.daily.precipitation_probability_max[i] != null ? N0.format(d.daily.precipitation_probability_max[i]) + '٪' : ''}${d.daily.precipitation_sum[i] ? ' · ' + N1.format(d.daily.precipitation_sum[i]) + ' mm' : ''}</span><span class="dw">${N0.format(d.daily.wind_speed_10m_max[i])} km/h</span>`; list.appendChild(r); });
    box.appendChild(list);
  }
  box.appendChild(el('p', { class: 'hint', text: 'داده‌ی هواشناسی: Open-Meteo' }));
}
async function openForecast(ll) {
  const box = el('div', { class: 'wx-box' }, [el('div', { class: 'rep-wait', text: 'در حال دریافت پیش‌بینی…' })]);
  const done = dialog({ title: 'هواشناسی و پیش‌بینی', body: box, focus: false, buttons: [{ label: 'بستن', primary: true, value: true }] });
  let title = FM.fmtCoord(ll.lat, ll.lng).short; if (FM.geocode) FM.geocode.reverse(ll.lat, ll.lng).then((r) => { if (r && (r.city || r.street)) { const t = box.querySelector('.pop-sub'); if (t) t.textContent = [r.city, r.neighbourhood].filter(Boolean).join('، ') || title; } }).catch(() => {});
  try { renderForecast(box, await forecast(ll.lat, ll.lng), title); } catch (e) { box.textContent = ''; box.appendChild(el('div', { class: 'rep-err', text: 'دریافت هواشناسی ممکن نشد (' + e.message + '). اینترنت را بررسی کنید؛ اگر VPN روشن است خاموش/روشنش کنید.' })); }
  return done;
}
let tapPopup = null;
async function showTap(ll) {
  const map = FM.map, w = el('div', { class: 'pop' }), t = el('div', { class: 'pop-desc wx', text: 'در حال دریافت هواشناسی…' });
  w.appendChild(el('div', { class: 'pop-title', text: 'هواشناسی این نقطه' })); w.appendChild(el('div', { class: 'pop-sub', dir: 'ltr', text: FM.fmtCoord(ll.lat, ll.lng).short })); w.appendChild(t);
  const b = el('div', { class: 'pop-btns' }, [el('button', { type: 'button', text: 'پیش‌بینی کامل', onclick: () => { map.closePopup(); openForecast(ll); } })]); w.appendChild(b);
  tapPopup = L.popup({ maxWidth: 300 }).setLatLng(ll).setContent(w).openOn(map);
  try { const d = await forecast(ll.lat, ll.lng), c = d.current, wm = wmo(c.weather_code); t.innerHTML = `<span class="wx-ic">${wm[0]}</span> <b>${N0.format(c.temperature_2m)}°</b> ${esc(wm[1])}<br><small>${esc(windText(c.wind_speed_10m, c.wind_direction_10m, c.wind_gusts_10m))}<br>رطوبت ${N0.format(c.relative_humidity_2m)}٪ · ابر ${N0.format(c.cloud_cover)}٪ · بارش ${N1.format(c.precipitation)} mm</small>`; }
  catch (e) { t.textContent = 'دریافت هواشناسی ممکن نشد (' + e.message + ')'; }
}

/* ───── لایه‌ها ───── */
let panel = null, layerKind = store.get('wxLayer', 'none'), active = false;
let tileLayer = null, frames = [], frameHost = '', frameIdx = 0, timer = null, framesKind = '';
let grid = null, tempLayer = L.layerGroup(), wind = null, gridTimer = null, gridSeq = 0;

async function loadFrames(kind) {
  const j = await getJson('https://api.rainviewer.com/public/weather-maps.json'); frameHost = j.host || 'https://tilecache.rainviewer.com';
  if (kind === 'radar') { const past = (j.radar && j.radar.past) || [], now = (j.radar && j.radar.nowcast) || []; frames = past.concat(now).map((f, i) => Object.assign({ future: i >= past.length }, f)); }
  else frames = (((j.satellite && j.satellite.infrared) || [])).map((f) => Object.assign({ future: false }, f));
  framesKind = kind; if (!frames.length) throw new Error('فریمی دریافت نشد'); return frames;
}
function tileUrlFor(f, kind) { return kind === 'radar' ? `${frameHost}${f.path}/256/{z}/{x}/{y}/2/1_1.png` : `${frameHost}${f.path}/256/{z}/{x}/{y}/0/0_0.png`; }
function showFrame(i) {
  if (!frames.length) return; frameIdx = Math.max(0, Math.min(frames.length - 1, i)); const f = frames[frameIdx];
  if (tileLayer) FM.map.removeLayer(tileLayer);
  tileLayer = L.tileLayer(tileUrlFor(f, framesKind), { opacity: 0.72, maxNativeZoom: 7, maxZoom: 22, zIndex: 8, className: 'wx-tiles' }).addTo(FM.map);
  const sl = panel.querySelector('#wx-slider'), lb = panel.querySelector('#wx-time'); if (sl) sl.value = String(frameIdx);
  if (lb) lb.textContent = new Intl.DateTimeFormat('fa-IR', { hour: '2-digit', minute: '2-digit' }).format(new Date(f.time * 1000)) + (f.future ? ' (پیش‌بینی)' : (frameIdx === frames.filter((x) => !x.future).length - 1 ? ' (اکنون)' : ''));
}
function stopPlay() { if (timer) { clearInterval(timer); timer = null; } const b = panel && panel.querySelector('#wx-play'); if (b) b.textContent = '▶'; }
function startPlay() { stopPlay(); const b = panel.querySelector('#wx-play'); if (b) b.textContent = '❚❚'; timer = setInterval(() => showFrame(frameIdx + 1 >= frames.length ? 0 : frameIdx + 1), 750); }

/* شبکه‌ی باد و دما (۸×۸ نقطه روی نمای فعلی) */
async function fetchGrid() {
  const map = FM.map, b = map.getBounds().pad(0.15), nx = 8, ny = 8, lats = [], lngs = [], my = ++gridSeq;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { lats.push((b.getNorth() - (b.getNorth() - b.getSouth()) * j / (ny - 1)).toFixed(3)); lngs.push((b.getWest() + (b.getEast() - b.getWest()) * i / (nx - 1)).toFixed(3)); }
  const j = await getJson(`https://api.open-meteo.com/v1/forecast?latitude=${lats.join(',')}&longitude=${lngs.join(',')}&current=temperature_2m,wind_speed_10m,wind_direction_10m&timezone=auto&wind_speed_unit=kmh`, 20000);
  if (my !== gridSeq) return null; const arr = Array.isArray(j) ? j : [j];
  grid = { b, nx, ny, pts: arr.map((o) => o.current || {}) }; return grid;
}
const tempColor = (t) => (t <= -10 ? '#7b3fe4' : t <= 0 ? '#2b6fe3' : t <= 10 ? '#2fa7d9' : t <= 20 ? '#46b36b' : t <= 28 ? '#f2b705' : t <= 35 ? '#f2791b' : '#d62728');
function drawTemps() {
  tempLayer.clearLayers(); if (layerKind !== 'temp' || !grid) return;
  for (let j = 0; j < grid.ny; j++) for (let i = 0; i < grid.nx; i++) {
    if (i % 2 !== 1 || j % 2 !== 1) continue; const p = grid.pts[j * grid.nx + i]; if (p.temperature_2m == null) continue;
    const lat = grid.b.getNorth() - (grid.b.getNorth() - grid.b.getSouth()) * j / (grid.ny - 1), lng = grid.b.getWest() + (grid.b.getEast() - grid.b.getWest()) * i / (grid.nx - 1);
    tempLayer.addLayer(L.marker([lat, lng], { interactive: false, keyboard: false, icon: L.divIcon({ className: 'wx-temp', html: `<span style="background:${tempColor(p.temperature_2m)}">${N0.format(p.temperature_2m)}°</span>`, iconSize: [0, 0] }) }));
  }
}
function windVec(lat, lng) {
  if (!grid) return [0, 0, 0]; const b = grid.b, fx = (lng - b.getWest()) / (b.getEast() - b.getWest()) * (grid.nx - 1), fy = (b.getNorth() - lat) / (b.getNorth() - b.getSouth()) * (grid.ny - 1);
  if (fx < 0 || fy < 0 || fx > grid.nx - 1 || fy > grid.ny - 1) return [0, 0, 0];
  const x0 = Math.min(grid.nx - 2, Math.floor(fx)), y0 = Math.min(grid.ny - 2, Math.floor(fy)), tx = fx - x0, ty = fy - y0; let u = 0, v = 0;
  [[0, 0, (1 - tx) * (1 - ty)], [1, 0, tx * (1 - ty)], [0, 1, (1 - tx) * ty], [1, 1, tx * ty]].forEach(([dx, dy, wt]) => { const p = grid.pts[(y0 + dy) * grid.nx + (x0 + dx)] || {}, s = p.wind_speed_10m || 0, a = (p.wind_direction_10m || 0) * Math.PI / 180; u += -s * Math.sin(a) * wt; v += -s * Math.cos(a) * wt; });
  return [u, v, Math.hypot(u, v)];
}
const windColor = (s) => (s < 8 ? 'rgba(255,255,255,' : s < 20 ? 'rgba(255,236,120,' : s < 35 ? 'rgba(255,170,70,' : 'rgba(255,90,70,');
function makeWind() {
  const map = FM.map, cv = document.createElement('canvas'); cv.className = 'wx-canvas'; map.getContainer().appendChild(cv);
  const ctx = cv.getContext('2d'); let parts = [], field = null, raf = 0, last = 0, W = 0, H = 0; const CELL = 24;
  function resize() { const s = map.getSize(); W = cv.width = s.x; H = cv.height = s.y; field = null; parts = []; }
  function build() {
    const cols = Math.ceil(W / CELL) + 1, rows = Math.ceil(H / CELL) + 1; field = { cols, rows, d: new Float32Array(cols * rows * 3) };
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const ll = map.containerPointToLatLng([c * CELL, r * CELL]), v = windVec(ll.lat, ll.lng), k = (r * cols + c) * 3; field.d[k] = v[0]; field.d[k + 1] = v[1]; field.d[k + 2] = v[2]; }
    const n = Math.min(1100, Math.max(250, Math.round(W * H / 900))); parts = Array.from({ length: n }, () => spawn());
  }
  const spawn = () => ({ x: Math.random() * W, y: Math.random() * H, age: Math.floor(Math.random() * 60) });
  function frame(t) {
    raf = requestAnimationFrame(frame); if (t - last < 40 || !field) return; last = t;
    ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = 'rgba(0,0,0,0.09)'; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-over'; ctx.lineWidth = 1.4;
    for (const p of parts) {
      const c = Math.max(0, Math.min(field.cols - 1, Math.round(p.x / CELL))), r = Math.max(0, Math.min(field.rows - 1, Math.round(p.y / CELL))), k = (r * field.cols + c) * 3, u = field.d[k], v = field.d[k + 1], s = field.d[k + 2];
      const nx = p.x + u * 0.05, ny = p.y - v * 0.05; ctx.strokeStyle = windColor(s) + '0.85)'; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(nx, ny); ctx.stroke();
      p.x = nx; p.y = ny; p.age++; if (p.age > 70 || p.x < 0 || p.y < 0 || p.x > W || p.y > H || s < 0.3) Object.assign(p, spawn(), { age: 0 });
    }
  }
  return { start() { resize(); cv.style.display = ''; if (grid) build(); if (!raf) raf = requestAnimationFrame(frame); }, rebuild() { resize(); if (grid) build(); }, clear() { ctx.clearRect(0, 0, W, H); }, stop() { cancelAnimationFrame(raf); raf = 0; cv.style.display = 'none'; ctx.clearRect(0, 0, W, H); }, canvas: cv, _t: { get parts() { return parts; }, get field() { return field; } } };
}
async function refreshGrid() {
  if (layerKind !== 'wind' && layerKind !== 'temp') return;
  try { if (!await fetchGrid()) return; drawTemps(); if (wind && layerKind === 'wind') wind.rebuild(); setNote(''); } catch (e) { setNote('دریافت داده‌ی باد/دما ممکن نشد (' + e.message + ')'); }
}
const onMoveStart = () => { if (wind && layerKind === 'wind') wind.clear(); };
const onMoveEnd = () => { if (layerKind !== 'wind' && layerKind !== 'temp') return; clearTimeout(gridTimer); gridTimer = setTimeout(refreshGrid, 700); };
function setNote(t) { const n = panel && panel.querySelector('#wx-note'); if (n) n.textContent = t || ''; }

async function setLayer(kind) {
  layerKind = kind; store.set('wxLayer', kind); stopPlay();
  if (tileLayer) { FM.map.removeLayer(tileLayer); tileLayer = null; } tempLayer.clearLayers(); if (FM.map.hasLayer(tempLayer)) FM.map.removeLayer(tempLayer); if (wind) wind.stop();
  FM.map.off('movestart', onMoveStart); FM.map.off('moveend', onMoveEnd);
  panel.querySelectorAll('.wx-chip').forEach((b) => b.classList.toggle('on', b.dataset.k === kind));
  const tl = panel.querySelector('#wx-tl'), lg = panel.querySelector('#wx-legend'); tl.hidden = !(kind === 'radar' || kind === 'cloud'); setNote('');
  lg.innerHTML = { radar: '<i class="lg rain"></i><small>بارش: ضعیف ← شدید</small>', cloud: '<i class="lg cloud"></i><small>ابر (ماهواره‌ی فروسرخ): کم‌ارتفاع ← مرتفع</small>', wind: '<i class="lg wind"></i><small>سرعت باد: آرام ← تند (کیلومتر بر ساعت: ۸ / ۲۰ / ۳۵)</small>', temp: '<i class="lg temp"></i><small>دما: سرد ← گرم</small>', none: '' }[kind] || '';
  if (kind === 'none') return;
  if (kind === 'radar' || kind === 'cloud') {
    setNote('در حال دریافت تصاویر…');
    try { await loadFrames(kind === 'radar' ? 'radar' : 'sat'); } catch (e) { setNote('دریافت تصویر ممکن نشد (' + e.message + ')'); return; } if (layerKind !== kind) return;
    const sl = panel.querySelector('#wx-slider'); sl.max = String(frames.length - 1); setNote(''); const nowIdx = Math.max(0, frames.filter((f) => !f.future).length - 1); showFrame(nowIdx); return;
  }
  FM.map.on('movestart', onMoveStart); FM.map.on('moveend', onMoveEnd);
  if (kind === 'temp') tempLayer.addTo(FM.map); if (kind === 'wind') { wind = wind || makeWind(); wind.start(); }
  setNote('در حال دریافت داده…'); await refreshGrid();
}

/* ───── پنل ───── */
function build() {
  panel = el('div', { id: 'wx-panel', hidden: true });
  panel.innerHTML = `<div class="wx-head"><b>هواشناسی</b><span class="wx-sub">روی نقشه بزنید تا هوای همان نقطه نشان داده شود</span><button type="button" id="wx-close" aria-label="بستن">✕</button></div>
  <div class="wx-chips"><button type="button" class="wx-chip" data-k="radar">🌧 بارش</button><button type="button" class="wx-chip" data-k="cloud">☁️ ابر</button><button type="button" class="wx-chip" data-k="wind">🌬 باد</button><button type="button" class="wx-chip" data-k="temp">🌡 دما</button><button type="button" class="wx-chip" data-k="none">بدون لایه</button></div>
  <div id="wx-tl" class="wx-tl" hidden><button type="button" id="wx-play" aria-label="پخش">▶</button><input id="wx-slider" type="range" min="0" max="0" value="0" step="1" dir="ltr"><span id="wx-time">—</span></div>
  <div id="wx-legend" class="wx-legend"></div><div id="wx-note" class="wx-note"></div>`;
  document.body.appendChild(panel);
  panel.querySelectorAll('.wx-chip').forEach((b) => b.addEventListener('click', () => setLayer(b.dataset.k)));
  panel.querySelector('#wx-close').addEventListener('click', close);
  panel.querySelector('#wx-play').addEventListener('click', () => (timer ? stopPlay() : startPlay()));
  panel.querySelector('#wx-slider').addEventListener('input', (e) => { stopPlay(); showFrame(+e.target.value); });
}
function open() { if (!panel) build(); if (FM.closeSheets) FM.closeSheets(); panel.hidden = false; active = true; document.body.classList.add('wx-on'); const f = document.getElementById('f-weather'); if (f) f.classList.add('on'); setLayer(layerKind === 'none' ? 'radar' : layerKind); }
function close() { if (!panel) return; stopPlay(); active = false; panel.hidden = true; document.body.classList.remove('wx-on'); const f = document.getElementById('f-weather'); if (f) f.classList.remove('on'); setLayer('none'); store.set('wxLayer', 'none'); layerKind = 'none'; if (tapPopup) FM.map.closePopup(); }
function init() {
  const fabs = document.getElementById('fabs'); if (!fabs || document.getElementById('f-weather')) return;
  const b = el('button', { type: 'button', class: 'fab', id: 'f-weather', 'aria-label': 'هواشناسی', html: '<svg class="ic" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M7 18h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7.2 9.3 4.4 4.4 0 0 0 7 18Z"/></svg>' });
  b.addEventListener('click', () => (active ? close() : open())); fabs.insertBefore(b, document.getElementById('f-traffic') || fabs.firstChild);
  FM.map.on('click', (e) => { if (!active) return; if (Date.now() - (FM.longPressAt ? FM.longPressAt() : 0) < 900) return; showTap(e.latlng); });
  store.set('wxLayer', 'none');
}
init();
FM.weather = { open, close, active: () => active, brief, forecast, openForecast, setLayer, showTap, wmo, dirName, _t: { windVec, getGrid: () => grid, setGrid: (g) => { grid = g; }, getWind: () => wind, fetchGrid, loadFrames, tileUrlFor, spark, renderForecast } };
})(window);
