/* کاربری‌ها و اماکن: جستجوی صنف/مکان در اطراف (نشانگر موقت روی نقشه مثل Google Maps)،
   کاربری‌های اطراف یک نقطه از OpenStreetMap و لایه‌های سرور شهرداری مشهد (پلاک، کاربری) و نقاط ذخیره‌شده */
(function (root) {
'use strict';
const FM = root.FM || (root.FM = {});
const { el, esc, store, toast } = FM;
const Lb = () => root.Lib || {};
const RAD = Math.PI / 180;
const UA = 'FieldMap/0.6 (Android field survey app)';
const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'];
const nz = (s) => String(s == null ? '' : s).replace(/[\u200c\u200e\u200f\u0640\s]+/g, '').replace(/ي/g, 'ی').replace(/ك/g, 'ک').toLowerCase();
const hav = (la1, lo1, la2, lo2) => { const a = Math.sin((la2 - la1) * RAD / 2) ** 2 + Math.cos(la1 * RAD) * Math.cos(la2 * RAD) * Math.sin((lo2 - lo1) * RAD / 2) ** 2; return 12742000 * Math.asin(Math.min(1, Math.sqrt(a))); };

/* ───── فرهنگ صنف‌ها: عبارت فارسی ← برچسب OSM ───── */
const C = (id, label, words, osm) => ({ id, label, words, osm });
const CATS = [
  C('florist', 'گل‌فروشی', ['گل فروشی', 'گلفروشی', 'گل', 'گل و گیاه'], [['shop', 'florist']]), C('pharmacy', 'داروخانه', ['داروخانه', 'دارو خانه', 'دارو'], [['amenity', 'pharmacy']]),
  C('bakery', 'نانوایی', ['نانوایی', 'نان', 'نانوائی'], [['shop', 'bakery']]), C('fuel', 'پمپ بنزین', ['پمپ بنزین', 'جایگاه سوخت', 'بنزین', 'پمپ گاز', 'جایگاه cng', 'cng', 'پمپبنزین'], [['amenity', 'fuel']]),
  C('restaurant', 'رستوران', ['رستوران', 'غذاخوری', 'چلوکبابی', 'کبابی', 'سفره خانه'], [['amenity', 'restaurant']]), C('fast_food', 'فست‌فود', ['فست فود', 'فستفود', 'ساندویچی', 'پیتزا', 'پیتزا فروشی'], [['amenity', 'fast_food']]),
  C('cafe', 'کافه', ['کافه', 'کافی شاپ', 'کافیشاپ', 'قهوه'], [['amenity', 'cafe']]), C('bank', 'بانک', ['بانک', 'شعبه بانک'], [['amenity', 'bank']]),
  C('atm', 'خودپرداز', ['خودپرداز', 'عابر بانک', 'عابربانک', 'atm'], [['amenity', 'atm']]), C('hospital', 'بیمارستان', ['بیمارستان'], [['amenity', 'hospital']]),
  C('clinic', 'درمانگاه/مطب', ['درمانگاه', 'کلینیک', 'مطب', 'پزشک', 'دکتر'], [['amenity', 'clinic'], ['amenity', 'doctors']]), C('dentist', 'دندانپزشکی', ['دندانپزشکی', 'دندان پزشک', 'دندانپزشک'], [['amenity', 'dentist']]),
  C('school', 'مدرسه', ['مدرسه', 'دبستان', 'دبیرستان', 'هنرستان'], [['amenity', 'school']]), C('university', 'دانشگاه', ['دانشگاه', 'دانشکده'], [['amenity', 'university'], ['amenity', 'college']]),
  C('kindergarten', 'مهدکودک', ['مهدکودک', 'مهد کودک', 'پیش دبستانی'], [['amenity', 'kindergarten']]), C('mosque', 'مسجد', ['مسجد', 'نمازخانه', 'حسینیه', 'امامزاده'], [['amenity', 'place_of_worship']]),
  C('supermarket', 'سوپرمارکت', ['سوپرمارکت', 'هایپرمارکت', 'فروشگاه زنجیره ای', 'فروشگاه'], [['shop', 'supermarket'], ['shop', 'mall'], ['shop', 'department_store']]), C('convenience', 'سوپری', ['سوپری', 'خواربار فروشی', 'بقالی', 'خواربارفروشی'], [['shop', 'convenience'], ['shop', 'general']]),
  C('greengrocer', 'میوه‌فروشی', ['میوه فروشی', 'میوه', 'سبزی فروشی', 'تره بار', 'میوه و تره بار', 'میوه‌فروشی'], [['shop', 'greengrocer'], ['shop', 'farm']]), C('butcher', 'قصابی', ['قصابی', 'گوشت فروشی', 'قصاب'], [['shop', 'butcher']]),
  C('sweets', 'شیرینی‌فروشی', ['شیرینی فروشی', 'قنادی', 'شیرینی'], [['shop', 'confectionery'], ['shop', 'pastry']]), C('clothes', 'پوشاک', ['لباس فروشی', 'پوشاک', 'بوتیک', 'لباس'], [['shop', 'clothes'], ['shop', 'boutique'], ['shop', 'fashion']]),
  C('shoes', 'کفش‌فروشی', ['کفش فروشی', 'کفش'], [['shop', 'shoes']]), C('hairdresser', 'آرایشگاه', ['آرایشگاه', 'سلمانی', 'سالن زیبایی', 'آرایشگاه زنانه', 'آرایشگاه مردانه'], [['shop', 'hairdresser'], ['shop', 'beauty']]),
  C('car_repair', 'تعمیرگاه خودرو', ['تعمیرگاه', 'مکانیکی', 'تعمیرگاه خودرو', 'تعمیرکار', 'مکانیک'], [['shop', 'car_repair']]), C('car_wash', 'کارواش', ['کارواش', 'کار واش'], [['amenity', 'car_wash']]),
  C('tyres', 'لاستیک‌فروشی', ['لاستیک فروشی', 'لاستیک', 'پنچرگیری'], [['shop', 'tyres']]), C('car_dealer', 'نمایشگاه خودرو', ['نمایشگاه ماشین', 'نمایشگاه خودرو', 'خودروفروشی'], [['shop', 'car']]),
  C('hotel', 'هتل/اقامتگاه', ['هتل', 'مهمانسرا', 'مهمان پذیر', 'هتل آپارتمان', 'اقامتگاه'], [['tourism', 'hotel'], ['tourism', 'guest_house'], ['tourism', 'motel'], ['tourism', 'hostel']]), C('parking', 'پارکینگ', ['پارکینگ'], [['amenity', 'parking']]),
  C('park', 'پارک', ['پارک', 'بوستان', 'فضای سبز'], [['leisure', 'park'], ['leisure', 'garden']]), C('police', 'پلیس', ['پلیس', 'کلانتری', 'پاسگاه'], [['amenity', 'police']]),
  C('post', 'اداره‌ی پست', ['اداره پست', 'پست', 'دفتر پست'], [['amenity', 'post_office']]), C('mobile', 'موبایل‌فروشی', ['موبایل فروشی', 'گوشی', 'موبایل'], [['shop', 'mobile_phone']]),
  C('electronics', 'لوازم برقی', ['لوازم برقی', 'الکترونیک', 'لوازم خانگی', 'کامپیوتر'], [['shop', 'electronics'], ['shop', 'computer'], ['shop', 'appliance']]), C('hardware', 'ابزار و یراق', ['ابزار فروشی', 'آهن آلات', 'یراق', 'ابزارفروشی', 'لوازم ساختمانی'], [['shop', 'hardware'], ['shop', 'doityourself'], ['shop', 'trade']]),
  C('stationery', 'لوازم تحریر', ['لوازم تحریر', 'نوشت افزار', 'کاغذ فروشی'], [['shop', 'stationery']]), C('books', 'کتاب‌فروشی', ['کتابفروشی', 'کتاب فروشی', 'کتاب'], [['shop', 'books']]),
  C('jewelry', 'طلافروشی', ['طلا فروشی', 'طلافروشی', 'جواهری', 'زرگری', 'طلا'], [['shop', 'jewelry']]), C('optician', 'عینک‌فروشی', ['عینک فروشی', 'عینک سازی', 'اپتیک'], [['shop', 'optician']]),
  C('laundry', 'خشکشویی', ['خشکشویی', 'خشک شویی', 'لباسشویی'], [['shop', 'laundry'], ['shop', 'dry_cleaning']]), C('gym', 'باشگاه ورزشی', ['باشگاه', 'باشگاه ورزشی', 'سالن ورزشی', 'بدنسازی', 'استخر'], [['leisure', 'fitness_centre'], ['leisure', 'sports_centre'], ['leisure', 'swimming_pool']]),
  C('cinema', 'سینما', ['سینما', 'تئاتر'], [['amenity', 'cinema'], ['amenity', 'theatre']]), C('library', 'کتابخانه', ['کتابخانه'], [['amenity', 'library']]),
  C('toilets', 'سرویس بهداشتی', ['سرویس بهداشتی', 'توالت', 'دستشویی'], [['amenity', 'toilets']]), C('bus_stop', 'ایستگاه اتوبوس', ['ایستگاه اتوبوس', 'ایستگاه brt', 'ایستگاه'], [['highway', 'bus_stop'], ['public_transport', 'platform']]),
  C('metro', 'ایستگاه مترو', ['ایستگاه مترو', 'مترو', 'ایستگاه قطار'], [['railway', 'station'], ['station', 'subway']]), C('taxi', 'تاکسی/آژانس', ['تاکسی', 'آژانس', 'تاکسی تلفنی'], [['amenity', 'taxi']]),
  C('charging', 'شارژر خودرو برقی', ['شارژر خودرو برقی', 'ایستگاه شارژ'], [['amenity', 'charging_station']]), C('vet', 'دامپزشکی', ['دامپزشکی', 'دامپزشک', 'پت شاپ'], [['amenity', 'veterinary'], ['shop', 'pet']]),
  C('lawyer', 'دفتر وکالت', ['وکیل', 'دفتر وکالت'], [['office', 'lawyer']]), C('notary', 'دفترخانه', ['دفترخانه', 'دفتر اسناد', 'دفتر اسناد رسمی', 'سردفتر'], [['office', 'notary']]),
  C('estate', 'مشاور املاک', ['مشاور املاک', 'بنگاه', 'املاک'], [['office', 'estate_agent']]), C('insurance', 'بیمه', ['بیمه', 'شعبه بیمه'], [['office', 'insurance']]),
  C('travel', 'آژانس مسافرتی', ['آژانس مسافرتی', 'مسافرتی'], [['shop', 'travel_agency']]), C('furniture', 'مبل‌فروشی', ['مبل فروشی', 'مبلمان', 'مبل'], [['shop', 'furniture']]), C('carpet', 'فرش‌فروشی', ['فرش فروشی', 'فرش'], [['shop', 'carpet']]),
  C('market', 'بازار/میدان', ['بازار', 'میدان میوه', 'بازارچه'], [['amenity', 'marketplace']]), C('government', 'اداره‌ی دولتی', ['اداره', 'ادارات', 'شهرداری', 'فرمانداری'], [['office', 'government'], ['amenity', 'townhall']])
];
const FILLER = /^(?:نزدیک(?:ترین)?|اطراف|دور?و?بر|بهترین|همین|اینجا|نزدیکی|در|به|ی|های|nearby|nearest|near|around|best|the|a)+/;
function matchCategory(q) {
  let t = nz(q); if (!t) return null;
  for (let i = 0; i < 3; i++) { const n = t.replace(FILLER, '').replace(/(?:هایاطراف|هااطراف|اطراف|نزدیکمن|نزدیک|هایی?|ها|های)$/, ''); if (n === t) break; t = n; }
  if (t.length < 2) return null;
  for (const c of CATS) for (const w of c.words) { if (nz(w) === t) return c; }
  return null;
}
function labelOf(tags) {
  tags = tags || {};
  for (const c of CATS) for (const [k, v] of c.osm) if (tags[k] === v) return c.label;
  const KEY = { amenity: 'اماکن عمومی', shop: 'فروشگاه', leisure: 'تفریحی/ورزشی', office: 'دفتر/اداره', tourism: 'گردشگری', craft: 'صنف', healthcare: 'درمانی', historic: 'تاریخی', landuse: 'کاربری زمین', building: 'ساختمان' };
  for (const k of Object.keys(KEY)) if (tags[k]) return KEY[k] + (tags[k] !== 'yes' ? ' (' + tags[k] + ')' : '');
  return 'مکان';
}

/* ───── شبکه ───── */
async function overpass(query) {
  const Http = Lb().Http; if (!Http) throw new Error('بدون شبکه‌ی بومی'); let last = null;
  for (const url of OVERPASS) {
    try { const r = await Http.post({ url, headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' }, data: 'data=' + encodeURIComponent(query), responseType: 'json', connectTimeout: 15000, readTimeout: 40000 }); if (r.status !== 200) throw new Error('HTTP ' + r.status); const j = typeof r.data === 'string' ? JSON.parse(r.data) : r.data; if (!j || !Array.isArray(j.elements)) throw new Error('پاسخ نامعتبر'); return j.elements; } catch (e) { last = e; }
  }
  throw last || new Error('بدون پاسخ');
}
async function getJson(url, headers, timeout) {
  const Http = Lb().Http; if (!Http) throw new Error('بدون شبکه‌ی بومی');
  const r = await Http.get({ url, headers: headers || {}, responseType: 'json', connectTimeout: timeout || 9000, readTimeout: timeout || 14000 }); if (r.status !== 200) throw new Error('HTTP ' + r.status);
  return typeof r.data === 'string' ? JSON.parse(r.data) : r.data;
}
const elCenter = (e) => (e.type === 'node' ? { lat: e.lat, lng: e.lon } : (e.center ? { lat: e.center.lat, lng: e.center.lon } : null));
function toItem(e, la, lo) {
  const c = elCenter(e); if (!c) return null; const t = e.tags || {};
  const name = t['name:fa'] || t.name || (t['addr:housenumber'] ? 'پلاک ' + t['addr:housenumber'] + (t['addr:street'] ? ' · ' + t['addr:street'] : '') : '');
  if (!name) return null;
  return { id: e.type + e.id, name, label: t['addr:housenumber'] && !t.shop && !t.amenity ? 'پلاک ساختمان' : labelOf(t), lat: c.lat, lng: c.lng, dist: la == null ? 0 : hav(la, lo, c.lat, c.lng), tags: t, src: 'OpenStreetMap', address: [t['addr:street'], t['addr:housenumber']].filter(Boolean).join(' ') };
}

/* ───── کاربری‌های اطراف یک نقطه ───── */
async function around(la, lo, radius) {
  const R = radius || 60, keys = ['amenity', 'shop', 'leisure', 'office', 'tourism', 'craft', 'healthcare', 'historic'];
  const q = '[out:json][timeout:25];(' + keys.map((k) => `nwr(around:${R},${la},${lo})["${k}"]["name"];`).join('') + `nwr(around:${R},${la},${lo})["landuse"]["name"];nwr(around:35,${la},${lo})["addr:housenumber"];);out center tags 60;`;
  const seen = new Set(), out = [];
  for (const e of await overpass(q)) { const it = toItem(e, la, lo); if (it && !seen.has(it.id)) { seen.add(it.id); out.push(it); } }
  return out.sort((a, b) => a.dist - b.dist);
}
function savedNear(la, lo, r) {
  const out = []; if (!FM.project || !FM.project.current()) return out;
  for (const layer of FM.project.current().layers) for (const f of layer.features) {
    if (!f.geometry || f.geometry.type !== 'Point') continue; const [x, y] = f.geometry.coordinates, d = hav(la, lo, y, x);
    if (d <= (r || 40)) out.push({ id: f.id, name: (f.properties && f.properties.name) || '(بدون نام)', label: 'نقطه‌ی ذخیره‌شده · ' + layer.name, lat: y, lng: x, dist: d, src: 'پروژه' });
  }
  return out.sort((a, b) => a.dist - b.dist);
}

/* ───── لایه‌های سرور شهرداری مشهد (پلاک ساختمان، کاربری …) ───── */
const WFS = ['https://sditile2.mashhad.ir/geoserver/wfs', 'https://basemap.mashhad.ir/geoserver/wfs'];
const WANT = /plak|pelak|plaq|plaque|پلاک|karbari|landuse|land_use|کاربری|building|ساختمان|sakhteman|bina|بنا|amlak|املاک|poi|park|پارک|school|مدرس|hospital|بیمارستان|mosque|مسجد|shop|تجاری|mahal|محله|nahie|ناحیه/i;
const SKIP = /marz_mantaghe|districts|subdistricts|geotajak/i;
let capsP = null; FM.mashhadLayers = FM.mashhadLayers || [];
async function capabilities() {
  if (capsP) return capsP;
  capsP = (async () => {
    const TC = FM.tiles && FM.tiles.TileCache, ck = 'wfs/__caps__', enc = new TextEncoder(), dec = new TextDecoder();
    try { const c = TC && await TC.get(ck); if (c && Date.now() - c.ts < 7 * 864e5) { const j = JSON.parse(dec.decode(c.buf)); FM.mashhadLayers = j; return j; } } catch (e) { /* ادامه */ }
    const Http = Lb().Http; const all = [];
    for (const server of WFS) {
      try {
        const r = await Http.get({ url: server + '?service=WFS&version=1.0.0&request=GetCapabilities', headers: { 'User-Agent': UA }, responseType: 'text', connectTimeout: 15000, readTimeout: 40000 });
        if (r.status !== 200) throw new Error('HTTP ' + r.status); const doc = new DOMParser().parseFromString(String(r.data), 'text/xml');
        Array.from(doc.getElementsByTagName('FeatureType')).forEach((ft) => { const g = (n) => { const e = ft.getElementsByTagName(n)[0]; return e ? e.textContent.trim() : ''; }; const name = g('Name'); if (name) all.push({ server, name, title: g('Title') }); });
        if (all.length) break;
      } catch (e) { /* سرور بعدی */ }
    }
    FM.mashhadLayers = all; if (all.length && TC) TC.put(ck, enc.encode(JSON.stringify(all)).buffer, 'application/json');
    if (!all.length) capsP = null; return all;
  })();
  return capsP;
}
async function mashhad(la, lo) {
  const caps = await capabilities(), picks = caps.filter((l) => WANT.test(l.name + ' ' + l.title) && !SKIP.test(l.name)).slice(0, 8), d = 0.00012, out = [];
  const ex = FM.vec && FM.vec._t && FM.vec._t.extractGeojson;
  await Promise.all(picks.map(async (l) => {
    try {
      const url = `${l.server}?service=WFS&version=1.0.0&request=GetFeature&typeName=${encodeURIComponent(l.name)}&srsname=EPSG:4326&outputFormat=application/json&maxFeatures=4&BBOX=${lo - d},${la - d},${lo + d},${la + d},EPSG:4326`;
      const r = await Lb().Http.get({ url, headers: { 'User-Agent': UA }, responseType: 'text', connectTimeout: 12000, readTimeout: 25000 }); if (r.status !== 200) return;
      const text = typeof r.data === 'string' ? r.data : JSON.stringify(r.data), fc = ex ? ex(text) : JSON.parse(text);
      (fc && fc.features || []).forEach((f) => { if (f.properties) out.push({ layer: l.title || l.name.split(':').pop(), props: f.properties }); });
    } catch (e) { /* لایه‌ی بعدی */ }
  }));
  return out;
}
function propsLine(p) {
  const NAME = ['name', 'Name', 'NAME', 'title', 'نام']; const pre = NAME.map((k) => p[k]).find((v) => v && String(v).trim());
  const parts = []; Object.keys(p).forEach((k) => { const v = p[k]; if (v == null || typeof v === 'object' || String(v).trim() === '' || NAME.includes(k) || /^(geom|the_geom|wkb_geometry|shape|objectid|fid|id)$/i.test(k)) return; if (parts.length < 4) parts.push(`${k}: ${String(v).trim()}`); });
  return (pre ? String(pre).trim() + ' — ' : '') + parts.join(' · ');
}
async function nearbyInfo(la, lo) {
  const [osm, mh] = await Promise.all([around(la, lo).catch(() => null), mashhad(la, lo).catch(() => null)]);
  return { osm: osm || [], mashhad: mh || [], saved: savedNear(la, lo), osmFailed: osm === null, mashhadFailed: mh === null };
}

/* ───── جستجوی صنف/مکان در اطراف + نشانگر موقت ───── */
const layer = L.layerGroup(); let chip = null, last = null;
function clear() { layer.clearLayers(); if (FM.map && FM.map.hasLayer(layer)) FM.map.removeLayer(layer); if (chip) { chip.remove(); chip = null; } last = null; }
function boundsBox() {
  const m = FM.map, b = m.getBounds(), c = m.getCenter();
  if (b.getNorth() - b.getSouth() > 0.3 || b.getEast() - b.getWest() > 0.4) { const d = 0.03; return { s: c.lat - d, n: c.lat + d, w: c.lng - d * 1.2, e: c.lng + d * 1.2, limited: true }; }
  return { s: b.getSouth(), n: b.getNorth(), w: b.getWest(), e: b.getEast(), limited: false };
}
async function neshanSearch(term, c) {
  const key = store.get('neshanKey', ''); if (!key || !navigator.onLine) return [];
  const j = await getJson(`https://api.neshan.org/v1/search?term=${encodeURIComponent(term)}&lat=${c.lat}&lng=${c.lng}`, { 'Api-Key': key });
  return ((j && j.items) || []).filter((it) => it.location).map((it) => ({ id: 'n' + it.location.x + it.location.y, name: it.title, label: it.category || it.type || 'مکان', lat: it.location.y, lng: it.location.x, dist: hav(c.lat, c.lng, it.location.y, it.location.x), src: 'نشان', address: [it.neighbourhood, it.region, it.address].filter(Boolean).join('، ') }));
}
async function nominatim(term, b) {
  if (!navigator.onLine) return [];
  const j = await getJson(`https://nominatim.openstreetmap.org/search?format=jsonv2&accept-language=fa&limit=30&bounded=1&viewbox=${b.w},${b.n},${b.e},${b.s}&q=${encodeURIComponent(term)}`, { 'User-Agent': UA }, 14000);
  const c = FM.map.getCenter(); return (j || []).map((it) => ({ id: 'm' + it.place_id, name: (it.display_name || '').split(',')[0], label: it.type || 'مکان', lat: +it.lat, lng: +it.lon, dist: hav(c.lat, c.lng, +it.lat, +it.lon), src: 'OpenStreetMap', address: it.display_name }));
}
async function searchNearby(term, cat) {
  const map = FM.map, c = map.getCenter(), b = boundsBox(), items = [], seen = [];
  const add = (arr) => arr.forEach((it) => { if (!seen.some((s) => s.name === it.name && hav(s.lat, s.lng, it.lat, it.lng) < 40)) { seen.push(it); items.push(it); } });
  const jobs = [];
  if (cat) { const q = `[out:json][timeout:30];(${cat.osm.map(([k, v]) => `nwr["${k}"="${v}"](${b.s},${b.w},${b.n},${b.e});`).join('')});out center tags 150;`; jobs.push(overpass(q).then((els) => els.map((e) => toItem(e, c.lat, c.lng)).filter(Boolean).map((it) => { it.label = cat.label; return it; })).catch(() => [])); }
  jobs.push(neshanSearch(cat ? cat.label : term, c).catch(() => []));
  if (!cat) jobs.push(nominatim(term, b).catch(() => []));
  const res = await Promise.all(jobs); res.forEach(add);
  items.sort((a, z) => a.dist - z.dist); return { items: items.slice(0, 80), limited: b.limited };
}
function popupFor(it) {
  const w = el('div', { class: 'pop' }); w.appendChild(el('div', { class: 'pop-title', text: it.name })); w.appendChild(el('div', { class: 'pop-sub', text: it.label + (it.src ? ' · ' + it.src : '') }));
  if (it.address) w.appendChild(el('div', { class: 'pop-desc', text: it.address }));
  w.appendChild(el('div', { class: 'pop-desc', text: 'فاصله از مرکز نقشه: ' + FM.fmtLen(it.dist) }));
  const b = el('div', { class: 'pop-btns' }), ll = { lat: it.lat, lng: it.lng };
  const add = (t, fn) => b.appendChild(el('button', { type: 'button', text: t, onclick: fn }));
  add('مقصد', () => { FM.route.setDest(ll); FM.map.closePopup(); }); add('مبدا', () => { FM.route.setOrigin(ll); FM.map.closePopup(); });
  add('ثبت نقطه', () => { const d = Object.assign({ symbol: 'circle', color: '#e8641b', size: 22 }, store.get('defSymbol', {})); const f = { type: 'Feature', properties: { name: it.name, description: [it.label, it.address].filter(Boolean).join('\n'), symbol: d.symbol, 'marker-color': d.color, size: d.size, noAddr: false }, geometry: { type: 'Point', coordinates: [+it.lng.toFixed(8), +it.lat.toFixed(8)] } }; FM.project.addFeature(f); toast('در پروژه ذخیره شد.'); FM.map.closePopup(); });
  if (FM.geocode) add('اطلاعات', () => { FM.map.closePopup(); FM.geocode.showInfo(L.latLng(it.lat, it.lng), { title: it.name }); });
  w.appendChild(b); return w;
}
function showMarkers(items, title, rerun) {
  clear(); const map = FM.map; layer.addTo(map); const many = items.length > 14;
  items.forEach((it) => {
    const m = L.marker([it.lat, it.lng], { icon: FM.symbolIcon('pin', '#d62728', 30), keyboard: false, zIndexOffset: 700 }).bindPopup(() => popupFor(it), { maxWidth: 280 });
    if (!many || map.getZoom() >= 16) m.bindTooltip(it.name, { permanent: true, direction: 'right', offset: [10, -8], className: 'pt-label' }); layer.addLayer(m);
  });
  last = { title, rerun };
  chip = el('div', { id: 'poi-chip' }, [el('span', { class: 'pc-t', text: `«${title}» · ${FM.nf(items.length)} نتیجه` })]);
  if (rerun) chip.appendChild(el('button', { type: 'button', text: 'جستجو در این محدوده', onclick: rerun }));
  chip.appendChild(el('button', { type: 'button', class: 'pc-x', 'aria-label': 'پاک کردن نتایج', text: '✕', onclick: clear })); document.body.appendChild(chip);
  if (items.length) { const bb = L.latLngBounds(items.map((i) => [i.lat, i.lng])); if (bb.isValid()) map.fitBounds(bb, { padding: [60, 60], maxZoom: 17 }); }
}
async function runNearby(term, cat) {
  toast(`در حال یافتن «${term}» در اطراف…`, 2500);
  const rerun = () => runNearby(term, cat);
  let r; try { r = await searchNearby(term, cat); } catch (e) { toast('جستجو ممکن نشد: ' + e.message, 5000); return []; }
  if (!r.items.length) { toast(`«${term}» در این محدوده پیدا نشد؛ نقشه را جابه‌جا یا کوچک‌نمایی کنید و دوباره بزنید.`, 5000); return []; }
  showMarkers(r.items, term, rerun); if (r.limited) toast('نقشه خیلی کوچک‌نمایی شده بود؛ فقط اطراف مرکز نقشه جستجو شد.', 4000);
  return r.items;
}
FM.poi = { CATS, matchCategory, labelOf, around, savedNear, mashhad, capabilities, propsLine, nearbyInfo, searchNearby, runNearby, showMarkers, clear, hav, _t: { nz, toItem, boundsBox } };
})(window);
