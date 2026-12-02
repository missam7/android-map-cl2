/* افزودن نقطه با وارد کردن دستی مختصات: جغرافیایی، UTM یا چسباندن متن */
(function (root) {
'use strict';
const FM = root.FM || (root.FM = {});
const { $, el, store, toast, dialog } = FM;
const FA = '۰۱۲۳۴۵۶۷۸۹', AR = '٠١٢٣٤٥٦٧٨٩';
const norm = (s) => String(s == null ? '' : s).replace(/[۰-۹]/g, (d) => FA.indexOf(d)).replace(/[٠-٩]/g, (d) => AR.indexOf(d)).replace(/٫/g, '.').replace(/[−–—]/g, '-').trim();
const num = (s) => { const t = norm(s).replace(',', '.'); return t === '' || !/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(t) ? NaN : parseFloat(t); };

async function open() {
  const body = el('div', { class: 'manual' });
  const tabs = el('div', { class: 'seg-switch' }), panes = {};
  const mkInput = (ph, mode) => el('input', { type: 'text', class: 'field', inputmode: mode || 'decimal', placeholder: ph, dir: 'ltr', autocomplete: 'off' });
  const field = (label, input) => el('div', { class: 'frow col' }, [el('label', { text: label }), input]);
  // جغرافیایی
  const lat = mkInput('مثلاً 36.297200'), lng = mkInput('مثلاً 59.605700');
  panes.geo = el('div', {}, [field('عرض جغرافیایی (Latitude)', lat), field('طول جغرافیایی (Longitude)', lng)]);
  // UTM
  const zone = el('input', { type: 'number', class: 'field', min: 1, max: 60, dir: 'ltr' }); zone.value = root.DataIO.CRS.utmZone(FM.map.getCenter().lng);
  const hemi = el('select', { class: 'field' }, [el('option', { value: 'N', text: 'شمالی (N)' }), el('option', { value: 'S', text: 'جنوبی (S)' })]);
  const E = mkInput('شرقی (Easting) مثلاً 733986.12'), N = mkInput('شمالی (Northing) مثلاً 4020064.55');
  panes.utm = el('div', {}, [el('div', { class: 'frow' }, [el('label', { text: 'زون' }), zone, hemi]), field('شرقی (X / Easting)', E), field('شمالی (Y / Northing)', N)]);
  // چسباندن
  const paste = mkInput('مثلاً 36.2972, 59.6057   یا   733986 4020064 40N', 'text');
  const clip = el('button', { type: 'button', text: 'چسباندن از کلیپ‌بورد', onclick: async () => { try { paste.value = await navigator.clipboard.readText(); } catch (e) { toast('اجازه‌ی خواندن کلیپ‌بورد داده نشد؛ متن را دستی بچسبانید.'); } } });
  panes.paste = el('div', {}, [field('مختصات (هر قالبی)', paste), clip]);
  let cur = store.get('manualTab', 'geo'); if (!panes[cur]) cur = 'geo';
  const show = () => { Object.keys(panes).forEach((k) => { panes[k].style.display = k === cur ? '' : 'none'; }); tabs.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.k === cur)); };
  [['geo', 'جغرافیایی'], ['utm', 'UTM'], ['paste', 'چسباندن']].forEach(([k, t]) => tabs.appendChild(el('button', { type: 'button', 'data-k': k, text: t, onclick: () => { cur = k; store.set('manualTab', k); show(); } })));
  body.appendChild(tabs); Object.values(panes).forEach((p) => body.appendChild(p));
  // مشترک
  const name = mkInput('نام نقطه', 'text'); name.dir = 'auto'; name.value = FM.project.nextName('P');
  const elev = mkInput('ارتفاع (اختیاری)');
  const desc = el('textarea', { class: 'field', rows: 2, placeholder: 'توضیحات (اختیاری؛ استان، شهرستان و آدرس خودکار افزوده می‌شود)' });
  body.appendChild(el('hr', { class: 'sep' })); body.appendChild(field('نام', name)); body.appendChild(field('ارتفاع', elev)); body.appendChild(desc);
  show();
  let parsed = null;
  const parse = () => {
    if (cur === 'geo') { const a = num(lat.value), b = num(lng.value); if (!isFinite(a) || !isFinite(b)) return 'عرض و طول را به‌صورت عدد وارد کنید.'; if (Math.abs(a) > 90 || Math.abs(b) > 180) return 'عرض باید بین ‎-۹۰ تا ۹۰ و طول بین ‎-۱۸۰ تا ۱۸۰ باشد.'; parsed = { lat: a, lng: b }; return ''; }
    if (cur === 'utm') {
      const x = num(E.value), y = num(N.value), z = Math.round(num(zone.value)); if (!isFinite(x) || !isFinite(y)) return 'مقدار شرقی و شمالی را وارد کنید.'; if (!(z >= 1 && z <= 60)) return 'شماره‌ی زون باید ۱ تا ۶۰ باشد.';
      if (!(x >= 1e5 && x <= 9e5)) return 'مقدار شرقی (X) باید بین ۱۰۰٬۰۰۰ تا ۹۰۰٬۰۰۰ باشد؛ شاید جای X و Y عوض شده است.'; if (!(y >= 0 && y <= 1e7)) return 'مقدار شمالی (Y) معتبر نیست.';
      const p = root.DataIO.CRS.toWgs(`utm:${z}${hemi.value}`)([x, y]); parsed = { lat: p[1], lng: p[0] }; return '';
    }
    const c = FM.search && FM.search.parseCoord(paste.value); if (!c) return 'قالب مختصات شناخته نشد (مثال: 36.2972, 59.6057 یا 733986 4020064).'; parsed = { lat: c.lat, lng: c.lng }; return '';
  };
  const r = await dialog({ title: 'افزودن نقطه با مختصات', body, focus: false, buttons: [{ label: 'انصراف', value: null }, {
    label: 'افزودن نقطه', primary: true,
    validate: () => { const err = parse(); if (err) { toast(err, 5000); return false; } if (elev.value.trim() && !isFinite(num(elev.value))) { toast('ارتفاع باید عدد باشد.'); return false; } return true; },
    value: () => ({ ll: parsed, name: name.value.trim(), z: elev.value.trim() ? num(elev.value) : null, desc: desc.value.trim() })
  }] });
  if (!r) return null;
  const d = Object.assign({ symbol: 'circle', color: '#e8641b', size: 22 }, store.get('defSymbol', {})), c = [+r.ll.lng.toFixed(8), +r.ll.lat.toFixed(8)]; if (r.z !== null) c.push(r.z);
  const f = { type: 'Feature', properties: { name: r.name || FM.project.nextName('P'), saved: new Date().toISOString(), symbol: d.symbol, 'marker-color': d.color, size: d.size, manual: true }, geometry: { type: 'Point', coordinates: c } };
  if (r.z !== null) f.properties.z = r.z;
  const adm = FM.geo ? FM.geo.withAdminText(r.ll.lat, r.ll.lng, r.desc) : r.desc; if (adm) f.properties.description = adm;
  FM.project.addFeature(f);
  if (FM.closeSheets) FM.closeSheets();
  FM.map.setView([r.ll.lat, r.ll.lng], Math.max(FM.map.getZoom(), 17)); setTimeout(() => FM.project.openFeaturePopup(f), 450);
  toast(`نقطه‌ی ${f.properties.name} ثبت شد — ${FM.fmtCoord(r.ll.lat, r.ll.lng).short}`, 4000);
  return f;
}
const btn = $('#d-manual'); if (btn) btn.addEventListener('click', open);
FM.manual = { open };
})(window);
