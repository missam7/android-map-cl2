/* تنظیمات: نمایش (فونت و اندازه‌ها)، رفتار نقشه، ثبت نقطه، هدایت صوتی؛ کلیدها فقط در بخش «پیشرفته» */
(function (root) {
'use strict';
const FM = root.FM || (root.FM = {});
const { $, el, store, toast, dialog } = FM;
const FONTS = { vazir: ['وزیرمتن', '"Vazirmatn", Tahoma, sans-serif'], tahoma: ['تاهوما', 'Tahoma, "Segoe UI", sans-serif'], system: ['سیستم', 'system-ui, -apple-system, Roboto, sans-serif'] };
const SIZES = [[0.9, 'کوچک'], [1, 'معمولی'], [1.15, 'بزرگ'], [1.3, 'خیلی بزرگ']];
const SCALES = [[0.8, 'کوچک'], [1, 'معمولی'], [1.3, 'بزرگ'], [1.6, 'خیلی بزرگ']];
const get = (k, d) => store.get(k, d);

/* ───── اعمال تنظیمات ───── */
function apply() {
  const f = FONTS[get('ui.font', 'vazir')] || FONTS.vazir;
  document.documentElement.style.fontFamily = f[1]; document.body.style.fontFamily = f[1];
  document.documentElement.style.setProperty('--fs', String(get('ui.fs', 1)));
  document.documentElement.style.setProperty('--lbl', String(get('ui.lbl', 1)));
  const comp = $('#compass'); if (comp) comp.style.display = get('ui.compass', true) ? '' : 'none';
  const q = $('#d-quick'); if (q) q.checked = !!get('quickPoint', true);
  const cross = $('#crosshair'); if (cross) cross.style.display = get('crosshair', true) ? '' : 'none';
  const oc = $('#opt-cross'); if (oc) oc.checked = !!get('crosshair', true);
}
function rerenderSymbols() { if (FM.project && FM.project.current && FM.project.current()) FM.project.current().layers.forEach((l) => FM.project.renderLayer(l)); }

/* ───── رابط ───── */
function seg(options, current, onPick, fmtKey) {
  const box = el('div', { class: 'seg-switch set-seg' });
  options.forEach(([val, label]) => { const b = el('button', { type: 'button', text: label }); b.dataset.v = String(val); b.addEventListener('click', () => { box.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); onPick(val); }); if (String(val) === String(current)) b.classList.add('on'); box.appendChild(b); });
  return box;
}
function sw(label, key, def, onChange, hint) {
  const cb = el('input', { type: 'checkbox' }); cb.checked = !!get(key, def);
  cb.addEventListener('change', () => { store.set(key, cb.checked); if (onChange) onChange(cb.checked); });
  return el('label', { class: 'chk set-sw' }, [cb, el('span', { html: label + (hint ? `<small>${hint}</small>` : '') })]);
}
const row = (label, node) => el('div', { class: 'set-row' }, [el('div', { class: 'set-l', text: label }), node]);
const group = (title, ...kids) => { const g = el('div', { class: 'set-grp' }, [el('h4', { text: title })]); kids.forEach((k) => g.appendChild(k)); return g; };

async function open() {
  const body = el('div', { class: 'settings' });
  body.appendChild(group('نمایش',
    row('فونت', seg(Object.keys(FONTS).map((k) => [k, FONTS[k][0]]), get('ui.font', 'vazir'), (v) => { store.set('ui.font', v); apply(); })),
    row('اندازه‌ی نوشته‌های برنامه', seg(SIZES, get('ui.fs', 1), (v) => { store.set('ui.fs', v); apply(); })),
    row('اندازه‌ی برچسب‌های روی نقشه', seg(SCALES, get('ui.lbl', 1), (v) => { store.set('ui.lbl', v); apply(); })),
    row('اندازه‌ی نمادهای نقطه', seg(SCALES, get('ui.sym', 1), (v) => { store.set('ui.sym', v); rerenderSymbols(); })),
    sw('نمایش قطب‌نما', 'ui.compass', true, apply)));
  body.appendChild(group('نقشه',
    sw('اطلاعات با لمس نقشه', 'tapInfo', true, null, 'با یک لمس، استان و شهرستان و آدرس و کاربری‌های اطراف نشان داده می‌شود'),
    sw('کاربری‌ها و اماکن اطراف در اطلاعات', 'showPoi', true, null, 'پارک، داروخانه، فروشگاه و … از داده‌ی OpenStreetMap و لایه‌های شهرداری'),
    sw('نمایش علامت مرکز نقشه', 'crosshair', true, apply)));
  body.appendChild(group('ثبت نقطه',
    sw('ثبت سریع نقطه (نام خودکار P1، P2، …)', 'quickPoint', true, apply),
    sw('نوشتن خودکار آدرس در توضیحات نقطه', 'autoAddr', true)));
  const vl = FM.voice ? FM.voice.mode() : 'fa';
  body.appendChild(group('هدایت صوتی',
    sw('صدای هدایت', 'voice', true),
    row('زبان گوینده', seg([['fa', 'فارسی'], ['en', 'English'], ['both', 'هر دو']], vl, (v) => { if (FM.voice) FM.voice.setLang(v); }))));
  // پیشرفته: کلیدها (پیش‌فرض داخل برنامه فعال است)
  const det = el('details', { class: 'set-adv' }, [el('summary', { text: 'پیشرفته (کلیدهای سرویس‌ها)' })]);
  const fld = (label, key, area) => {
    const i = area ? el('textarea', { class: 'field', rows: 2, dir: 'ltr' }) : el('input', { type: 'text', class: 'field', dir: 'ltr' });
    i.value = store.hasOwn(key) ? store.get(key, '') : ''; if (root.FM_DEFAULTS && root.FM_DEFAULTS[key] && !store.hasOwn(key)) i.placeholder = 'مقدار پیش‌فرض داخل برنامه فعال است';
    i.addEventListener('change', () => store.set(key, i.value.trim())); return el('div', { class: 'frow col' }, [el('label', { text: label }), i]);
  };
  det.appendChild(el('p', { class: 'hint', text: 'فقط اگر کلید جدیدی دارید اینجا بنویسید؛ در غیر این صورت دست نزنید.' }));
  det.appendChild(fld('کلید سرویس نقشه و مسیر', 'neshanKey', false)); det.appendChild(fld('توکن پارسل مشهد', 'mashhadToken', true));
  det.appendChild(fld('کلید گوگل (اختیاری)', 'googleKey', false)); det.appendChild(fld('کوکی سحاک (اختیاری)', 'sahakCookie', true));
  body.appendChild(det);
  await dialog({ title: 'تنظیمات', body, focus: false, buttons: [{ label: 'بستن', primary: true, value: true }] });
  if (FM.vec && FM.vec.renderRefList) FM.vec.renderRefList();
}
function rebind() {
  const old = $('#open-settings'); if (!old || old.dataset.v6) return; const nu = old.cloneNode(true); nu.dataset.v6 = '1'; old.parentNode.replaceChild(nu, old);
  nu.addEventListener('click', open);
}
rebind(); apply();
const q = $('#d-quick'); if (q) q.addEventListener('change', () => store.set('quickPoint', q.checked));
FM.settings = { open, apply, get: get, symScale: () => +get('ui.sym', 1) || 1 };
})(window);
