/* ===== ЭКРАН ИГРЫ ===== */
(function () {
  const S = window.Sim, Meta = window.Meta, N = S.N;
  let MONTHS = S.MONTHS, DAYS = S.DAYS, ENDL = MONTHS[N-1].label;
  function current() {
    const result = S.sim(st.s);
    ({ MONTHS, DAYS } = result.calendar);
    ENDL = MONTHS[N-1].label;
    return result;
  }
  const $ = id => document.getElementById(id);
  const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const clone = o => JSON.parse(JSON.stringify(o));
  const nf0 = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 }), nf1 = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const rub = v => nf0.format(Math.round(v)) + ' ₽', mln = v => nf1.format(v / 1e6) + ' млн ₽', pcs = v => nf0.format(Math.round(v));
  const short = v => { const a = Math.abs(v); return a >= 1e6 ? nf1.format(v / 1e6) + ' млн' : a >= 1e4 ? nf0.format(v / 1e3) + ' тыс.' : nf0.format(v); };
  const trim = (v, d) => String(+(+v).toFixed(d)).replace('.', ',');
  const show = (v, f) => v == null || v === '' ? '' : f === 'pct' ? trim(v * 100, 2) : f === 'pct1' ? trim(v * 100, 3) : (f === 'money' || f === 'int') ? nf0.format(v) : f === 'dec1' ? trim(v, 2) : f === 'dec2' ? trim(v, 3) : f === 'dec3' ? trim(v, 4) : String(v);
  const parse = (t, f) => { let x = parseFloat(String(t).replace(/[\s  ₽%]/g, '').replace(',', '.')); if (!isFinite(x)) return null; if (f === 'pct' || f === 'pct1') x /= 100; if (f === 'int' || f === 'month') x = Math.round(x); return x; };
  const mLabel = i => i >= 1 && i <= N ? MONTHS[i - 1].label : (() => { const d = new Date(Date.UTC(MONTHS[0].y, MONTHS[0].m + i - 1, 1)); return S.MON[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); })();
  const ord = n => n + '-м';
  const disp = (v, f) => f === 'month' ? mLabel(v) : (f === 'pct' || f === 'pct1') ? show(v, f) + ' %' : f === 'money' ? rub(v) : f === 'bool' ? (v ? 'да' : 'нет') : f === 'group' ? (v === 'office' ? 'офис' : 'производство') : show(v, f);
  const newId = () => 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const stamp = () => { const d = new Date(), z = n => String(n).padStart(2, '0'); return z(d.getDate()) + '.' + z(d.getMonth() + 1) + ' ' + z(d.getHours()) + ':' + z(d.getMinutes()); };

  /* ---------- тема: тёмная по умолчанию, выбор запоминается в браузере ---------- */
  const TKEY = 'vodaGame.theme'; let theme = 'light'; // при первом заходе — светлая; выбор посетителя запоминается
  try { const t = localStorage.getItem(TKEY); if (t === 'light' || t === 'dark') theme = t; } catch (e) { }
  const ICON = { dark: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.4M12 19.1v2.4M2.5 12h2.4M19.1 12h2.4M5.3 5.3l1.7 1.7M17 17l1.7 1.7M5.3 18.7 7 17M17 7l1.7-1.7"/></svg>', light: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M20 14.2A8 8 0 0 1 9.8 4a8 8 0 1 0 10.2 10.2z"/></svg>' };
  function applyTheme() { document.documentElement.setAttribute('data-theme', theme); const b = $('b-theme'); if (b) { b.innerHTML = ICON[theme]; b.setAttribute('aria-label', theme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему'); b.title = theme === 'dark' ? 'Светлая тема' : 'Тёмная тема'; } }
  applyTheme();
  /* ---------- состояние ---------- */
  // Технические значения нужны только для чтения старых форматов.
  const LS = 'vodaGame.v1', TEMPLATE = S.defaults();
  const snapshot = JSON.parse($('shared-snapshot').textContent);
  const referenceName = 'Scenario 150х30+50 уст. на 130л, Стекло-ПЭТ, старт 1 фев';
  const is150 = s => s?.utypes?.some(t => +t.start === 150 && +t.l === 30) &&
    s.batches?.some(b => +b.qty === 50 && s.utypes.some(t => t.id === b.type && +t.l === 130));
  const embeddedRef = snapshot.scenarios[referenceName] || Object.values(snapshot.scenarios).find(is150);
  let BASE_S = migrate(clone(embeddedRef)), BASE = S.sim(BASE_S);
  let st = { s: clone(BASE_S), journal: [], saved: {}, best: null, tab: 'charts', zoom: 'm', lev: {} }, undo = [];
  // В старом сценарии 150+50 перед февралем были три пустых месяца.
  // Сдвигаем только прежний вариант с этим префиксом и без более ранних обязательств.
  function migrateCalendar(s) {
    if (s.projectStart) { s.projectStart = S.calendar(s.projectStart).start; return; }
    s.projectStart = s.name === 'База' ? S.DEFAULT_START : '2026-11-01';
    if (!s.utypes.some(t => t.pilot && +t.start === 150 && +t.l === 30) ||
        +s.p.other_start !== 4 || +s.p.start_m !== 8 ||
        s.staff.some(t => t.from < 4) || s.capex.some(t => t.month < 4) ||
        s.plan.some(t => t.month < 4) || s.batches.some(t => t.month - s.p.lead < 4) ||
        Object.keys(s.contrib).some(i => i < 4 && +s.contrib[i])) return;
    s.projectStart = S.DEFAULT_START;
    s.salesChannels ||= ['Онлайн','Рестораны','Азбука Вкуса'];
    const shift = (obj, key) => { if (+obj[key] > 0) obj[key] = Math.max(1, obj[key] - 3); };
    for (const key of ['start_m','rent_start','maint_start','other_start','mkt_start','pilots_m','pet_m','idx_m']) shift(s.p,key);
    for (const item of [...s.capex,...s.plan,...s.batches]) shift(item,'month');
    for (const t of s.staff) { shift(t,'from'); if (t.to < N) shift(t,'to'); }
    for (const t of s.mats) { shift(t,'first'); shift(t,'arrive1'); }
    s.contrib = Object.fromEntries(Object.entries(s.contrib).filter(([i]) => i > 3).map(([i,v]) => [i-3,v]));
  }
  function migrate(s) { // сценарии, сохранённые прежней версией игры, приводим к новой структуре
    const old = s.p || {};
    if (!s.utypes) { s.utypes = clone(TEMPLATE.utypes); if (old.units0 != null) s.utypes[0].start = old.units0; if (old.l_unit) s.utypes[0].l = old.l_unit; if (old.unit_price) s.utypes[0].price = old.unit_price;
      (s.batches || []).forEach(b => { if (b.type) return; if (b.l === s.utypes[0].l) b.type = 'A'; else { b.type = 'B'; if (b.l) s.utypes[1].l = b.l; if (b.price) s.utypes[1].price = b.price; } delete b.l; delete b.price; }); }
    TEMPLATE.utypes.forEach(t => { if (!s.utypes.find(z => z.id === t.id)) s.utypes.push(clone(t)); });
    { const REN = { 'Линии': 'Линии розлива', 'Оборудование': 'Вспомогательное оборудование цеха' }; s.capex.forEach(c => { if (REN[c.cat]) c.cat = REN[c.cat]; }); } // разделы переименованы
    s.batches = s.batches || [];
    if (s.plan2) { /* прежняя версия вела два плана — стекла и ПЭТ. Теперь план один, с долей ПЭТ у каждого уровня: складываем их так, чтобы литры каждой тары остались теми же */
      if (old.mix && s.plan2.some(z => +z.liters > 0)) { const pm = +old.pet_m || TEMPLATE.p.pet_m, at = (pl, mo) => { let v = 0; pl.slice().sort((a, b) => a.month - b.month).forEach(z => { if (z.month <= mo) v = +z.liters || 0; }); return v; };
        const ms = Array.from(new Set(s.plan.map(z => +z.month).concat(s.plan2.map(z => Math.max(+z.month, pm)), [pm]))).filter(x => x >= 1 && x <= N).sort((a, b) => a - b), g0 = s.plan, t0 = s.plan2;
        s.plan = ms.map(mo => { const g = at(g0, mo), tt = mo >= pm ? at(t0, mo) : 0, tot = g + tt; return { id: newId(), month: mo, liters: Math.round(tot), pet: tot > 0 ? +(tt / tot).toFixed(6) : 0 }; }); }
      else if (old.mix) s.plan.forEach(z => { if (z.pet == null) z.pet = 0; }); // ПЭТ был включён, но с нулевым планом: оставляем весь план стеклу
      delete s.plan2; }
    s.p = Object.assign({}, TEMPLATE.p, old); ['units0', 'l_unit', 'unit_price'].forEach(k => { delete s.p[k]; });
    if (old.sh07 == null) { s.p.sh07 = 0; if (old.p05 != null && old.p10 != null) s.p.p07 = Math.round((+old.p05 + +old.p10) / 2); if (old.w05 != null && old.w10 != null) s.p.w07 = Math.round((+old.w05 + +old.w10) / 2); if (old.pk10 != null) s.p.pk07 = old.pk10; if (old.gpk10 != null) s.p.gpk07 = old.gpk10; }
    if (old.chz == null) { const lb = old.label == null ? TEMPLATE.p.label + TEMPLATE.p.chz : +old.label || 0, cz = lb > 0.6 ? 0.6 : 0; s.p.chz = cz; s.p.label = Math.round((lb - cz) * 1000) / 1000; } // раньше код «Честного знака» сидел в цене этикетки: выделяем 0,6 ₽ отдельной строкой, сумма та же
    TEMPLATE.mats.forEach(mt => { const x = s.mats.find(z => z.key === mt.key); if (!x) s.mats.push(clone(mt)); else if (!x.unit) x.unit = mt.unit; });
    const big = s.capex.findIndex(c => /^Ремонт, электрика/.test(c.name) && c.amount === 9620000);
    if (big >= 0) { const det = TEMPLATE.capex.filter(c => ['Ремонт', 'Вспомогательное оборудование цеха', 'Техника и мебель', 'Разрешения и бренд'].includes(c.cat) || /Спецодежда|Бренд-стойки|преформы у литейщика/.test(c.name)).map(c => Object.assign(clone(c), { id: newId() })); s.capex.splice(big, 1, ...det); }
    if (s.h !== N) { if (!s.h) s.staff.forEach(e => { if (e.to >= 26) e.to = N; }); s.h = N; } // прежний горизонт был 26 месяцев: «работает до конца» остаётся «до конца»
    s.capex.forEach(c => { if (!c.cat) { const b = TEMPLATE.capex.find(z => z.name === c.name); c.cat = b ? b.cat : /Лини/.test(c.name) ? 'Линии розлива' : /Установк/.test(c.name) ? 'Установки очистки' : /Пресс-форма/.test(c.name) ? 'Пресс-формы' : 'Прочее'; } });
    migrateCalendar(s);
    if (s.name === TEMPLATE.name) s.name = 'Рабочая копия';
    return s;
  }
  let fresh = !/^#(s|id)=/.test(location.hash || '');
  try {
    const o = JSON.parse(localStorage.getItem(LS) || 'null');
    if (o && o.s && o.s.p && o.s.staff && o.s.capex && o.s.mats) {
      const blank = !(o.journal || []).length && JSON.stringify(o.s) === JSON.stringify(TEMPLATE);
      Object.assign(st, o);
      if (blank) st.s = clone(BASE_S);
      else { migrate(st.s); fresh = false; }
      Object.values(st.saved || {}).forEach(migrate);
    }
  } catch (e) { st.s = clone(BASE_S); }
  const defShared = () => BASE_S.name;
  function setShared(file) {
    shared = readScnFile(file);
    const ref = shared[embeddedRef.name];
    BASE_S = migrate(clone(is150(ref) ? ref : embeddedRef));
    BASE = S.sim(BASE_S);
  }
  let res = current();
  /* что раскрыто на экране — хранится отдельно от сценариев */
  const UKEY = 'vodaGame.ui'; let ui = { mat: false, staff: false, miss: false, hint: false, last: {} };
  try { Object.assign(ui, JSON.parse(localStorage.getItem(UKEY) || '{}')); if (!ui.last || typeof ui.last !== 'object') ui.last = {}; } catch (e) { }
  const saveUi = () => { try { localStorage.setItem(UKEY, JSON.stringify(ui)); } catch (e) { } };
  const persist = () => { try { localStorage.setItem(LS, JSON.stringify({ s: st.s, journal: st.journal.slice(0, 200), saved: st.saved, best: st.best, tab: st.tab, zoom: st.zoom, lev: st.lev })); } catch (e) { } };
  function act(text, fn) {
    fresh = false;
    const before = res.k; undo.push(JSON.stringify({ s: st.s, journal: st.journal })); if (undo.length > 60) undo.shift();
    fn(st.s); res = current(); mv = { t: Date.now(), from: before };
    st.journal.unshift({ t: stamp(), text, dInv: res.k.invest - before.invest, dPb: (res.k.paybackEst && before.paybackEst) ? res.k.paybackEst - before.paybackEst : 0, pbNow: res.k.paybackEst, pbWas: before.paybackEst });
    afterChange();
  }
  /* ---------- движение: всё выключается системной настройкой «уменьшить движение» ---------- */
  const RM = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches), rafs = {};
  function tween(key, ms, draw, done, pw) { cancelAnimationFrame(rafs[key]); if (RM()) { done(); return; } const t0 = performance.now(); const step = now => { const t = Math.min(1, (now - t0) / ms); if (t < 1) { draw(1 - Math.pow(1 - t, pw || 3)); rafs[key] = requestAnimationFrame(step); } else done(); }; rafs[key] = requestAnimationFrame(step); }
  function closeThen(els, fn) { els = Array.prototype.filter.call(els || [], Boolean); if (!els.length || RM()) { fn(); return; } els.forEach(x => x.classList.add('closing')); setTimeout(fn, 180); }
  const dMoney = v => (v > 0 ? '+' : '−') + (Math.abs(v) >= 950000 ? nf1.format(Math.abs(v) / 1e6) + ' млн' : nf0.format(Math.abs(v) / 1e3) + ' тыс.');
  let shown = null, mv = null, mvT = 0, lastOk = null, reveal = null, FV = null, FVtab = '', CHn = null, CHp = null;
  function afterChange() {
    persist(); setTimeout(rerender, 0);
  }
  function rerender() { const a = document.activeElement, fid = focusId || (a && a.id), sel = !!focusId; focusId = ''; render(); if (fid) { const e = $(fid); if (e && e.focus) { e.focus(); if (sel && e.select) e.select(); } } }
  function rerenderTab() { const fid = focusId; focusId = ''; renderTabs(); if (fid) { const e = $(fid); if (e && e.focus) e.focus({ preventScroll: true }); } } // перерисовать только вкладку и вернуть фокус на нажатую кнопку
  /* ---------- общие сценарии: файл scenarios.json рядом со страницей видят все, кто открыл ссылку ---------- */
  let shared = readScnFile(snapshot), sharedAt = snapshot.updated || '', shareUrl = '';
  let scnEdit = '', scnArm = ''; // «my:Имя» или «pub:Имя»: строка в режиме переименования / ждёт подтверждения удаления
  const renKey = (map, from, to) => { const out = {}; Object.keys(map).forEach(n => { out[n === from ? to : n] = map[n]; }); return out; }; // переименование с сохранением порядка
  const IN_CLAUDE = !!(window.claude && window.claude.use), TOKKEY = 'vodaGame.ghToken';
  const GH = (() => { const m = /^([^.]+)\.github\.io$/.exec(location.hostname), seg = location.pathname.split('/').filter(Boolean)[0]; return (m && seg) ? { owner: m[1], repo: seg } : { owner: 'aka-sergey', repo: 'Arktika' }; })();
  const getTok = () => { try { return localStorage.getItem(TOKKEY) || ''; } catch (e) { return ''; } };
  const b64 = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s); };
  const unb64 = t => { const s = atob(t), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; };
  const scnFile = map => JSON.stringify({ version: 1, updated: new Date().toISOString(), scenarios: map }, null, 1);
  function readScnFile(j) { const out = {}; const src = j && j.scenarios ? j.scenarios : {}; Object.keys(src).forEach(n => { const s = src[n]; if (s && s.p && s.staff && s.capex && s.mats) { try { out[n] = migrate(clone(s)); out[n].name = n; } catch (e) { } } }); return out; }
  function loadShared() {
    const embedded = $('shared-snapshot');
    const fallback = () => embedded ? JSON.parse(embedded.textContent) : null;
    const source = location.protocol === 'file:' ? Promise.resolve(fallback()) :
      fetch('scenarios.json?t=' + Date.now()).then(r => r.ok ? r.json() : fallback()).catch(fallback);
    source.then(j => { if (!j) return; setShared(j); sharedAt = j.updated || '';
      if (fresh) { fresh = false; st.s = clone(BASE_S); st.journal = []; undo = []; res = current(); afterChange(); return; }
      fresh = false; render(); }).catch(() => { fresh = false; }); }
  async function publish(map, msg) { // запись scenarios.json в репозиторий через GitHub API; токен хранится только в браузере владельца
    const tok = getTok(); if (!tok) { toast('Сначала вставьте токен GitHub в поле ниже и нажмите «Запомнить»'); return false; }
    const api = `https://api.github.com/repos/${GH.owner}/${GH.repo}/contents/scenarios.json`, H = { Authorization: 'Bearer ' + tok, Accept: 'application/vnd.github+json' };
    try { let sha; const g = await fetch(api, { headers: H }); if (g.status === 200) sha = (await g.json()).sha; else if (g.status === 401 || g.status === 403) { toast('GitHub не принял токен: проверьте срок действия и право Contents: Read and write'); return false; }
      const body = { message: msg, content: b64(new TextEncoder().encode(scnFile(map))) }; if (sha) body.sha = sha;
      const r = await fetch(api, { method: 'PUT', headers: H, body: JSON.stringify(body) }); if (!r.ok) { toast('Не удалось опубликовать: GitHub ответил ' + r.status); return false; }
      setShared({ scenarios: map }); sharedAt = new Date().toISOString(); return true;
    } catch (e) { toast('Нет связи с GitHub'); return false; }
  }
  /* ---------- сценарии участников: сервер сайта (Netlify) хранит их для всех ---------- */
  const API = '/api/scenarios'; let remote = { on: false, needCode: false, canHide: false, items: [] }, pubUrl = '';
  const lsGet = k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }, lsSet = (k, v) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) { } };
  function loadRemote(then) { if (IN_CLAUDE || location.protocol === 'file:') return;
    fetch(API, { headers: { accept: 'application/json' } }).then(r => (r.ok && /json/.test(r.headers.get('content-type') || '')) ? r.json() : null).then(j => { if (!j || !j.ok) return; remote = { on: true, needCode: !!j.needCode, canHide: !!j.canHide, items: j.items || [] }; renderHeader(); if (st.tab === 'scn') renderTabs(); if (then) then(); }).catch(() => { }); }
  function openWeb(id) { fetch(API + '?id=' + encodeURIComponent(id)).then(r => r.ok ? r.json() : null).then(j => { if (!(j && j.scenario && j.scenario.p)) { toast('Этот сценарий не найден на сайте'); return; }
    undo.push(JSON.stringify({ s: st.s, journal: st.journal })); st.s = migrate(j.scenario); st.s.web = id; st.journal = []; res = current(); afterChange(); toast('Открыт сценарий с сайта: «' + st.s.name + '»'); }).catch(() => toast('Нет связи с сайтом')); }
  function webPublish(name, code, btn) { if (code) lsSet('vodaGame.team', code); btn.disabled = true;
    const sc = clone(st.s); sc.name = name; delete sc.web;
    fetch(API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, author: '', code, scenario: sc, kpi: { invest: res.k.invest, pb: res.k.paybackM, est: res.k.paybackEst, profit28: (res.k.years.find(y => y.y === 2028) || { profit: 0 }).profit } }) })
      .then(r => r.json().then(j => [r.status, j])).then(a => { btn.disabled = false; const j = a[1];
        if (!j.ok) { toast(j.error === 'bad_code' ? 'Неверный код команды' : j.error === 'too_large' ? 'Сценарий слишком большой' : 'Не удалось опубликовать (' + (j.error || a[0]) + ')'); return; }
        st.s.web = j.id; pubUrl = location.origin + location.pathname + '#id=' + j.id; st.tab = 'scn'; persist(); $('savebox').hidden = true; $('b-save').hidden = false;
        loadRemote(() => { render(); const i = $('puburl'); if (i) { i.scrollIntoView({ block: 'center' }); selText(i); } }); toast('Опубликовано. Сценарий «' + name + '» теперь видят все.'); })
      .catch(() => { btn.disabled = false; toast('Нет связи с сайтом'); }); }
  function webHide(id, btn) { const adm = lsGet('vodaGame.admin'); if (!adm) { toast('Впишите код владельца ниже'); return; } btn.disabled = true;
    fetch(API + '?id=' + encodeURIComponent(id), { method: 'DELETE', headers: { 'x-admin-code': encodeURIComponent(adm) } }).then(r => r.json()).then(j => { if (j.ok) { loadRemote(); toast('Сценарий убран с сайта'); } else { btn.disabled = false; toast('Код владельца не подошёл'); } }).catch(() => { btn.disabled = false; toast('Нет связи с сайтом'); }); }
  async function pack(s) { const bytes = new TextEncoder().encode(JSON.stringify(s)); if (window.CompressionStream) { const z = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()); return 'z' + b64(z).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); } return 'j' + b64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  async function unpack(t) { const bytes = unb64(t.slice(1).replace(/-/g, '+').replace(/_/g, '/')); if (t[0] === 'z') return JSON.parse(new TextDecoder().decode(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer())); return JSON.parse(new TextDecoder().decode(bytes)); }
  async function saveFile(filename, blob) { // вне Claude — обычное скачивание, внутри — через разрешение на сохранение
    if (!IN_CLAUDE) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); return true; }
    const dl = await window.claude.use('downloads'); if (!dl) { toast('Скачивание недоступно в этом окне'); return false; } await dl.save({ filename, data: blob }); return true; }
  function openFromHash() { const h = location.hash || ''; if (h.indexOf('#id=') === 0) { const id = h.slice(4); try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { } openWeb(id); return; } if (h.indexOf('#s=') !== 0) return; unpack(h.slice(3)).then(s => { if (!(s && s.p && s.staff && s.capex && s.mats)) throw 0; undo.push(JSON.stringify({ s: st.s, journal: st.journal })); st.s = migrate(s); st.journal = []; res = current(); try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { } afterChange(); toast('Открыт сценарий из ссылки: «' + st.s.name + '». Чтобы оставить его у себя — «Сохранить сценарий».'); }).catch(() => toast('Ссылка на сценарий повреждена')); }
  const selText = el => { try { const r = document.createRange(); r.selectNodeContents(el); const sl = window.getSelection(); sl.removeAllRanges(); sl.addRange(r); } catch (e) { } };
  let toastT = 0; const toast = t => { const e = $('toast'); e.textContent = t; e.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { e.hidden = true; }, 3600); };

  /* ---------- цвета «тепловой карты»: зелёный → жёлтый → красный ---------- */
  const HG = [22, 199, 132], HY = [240, 185, 11], HR = [234, 57, 67], HNeutral = () => theme === 'light' ? [212, 217, 225] : [38, 45, 56];
  const mix = (a, b, t) => a.map((x, i) => Math.round(x + (b[i] - x) * t)), rgb = c => 'rgb(' + c.join(',') + ')';
  const SZ = () => theme === 'light' ? [[206, 232, 240], [6, 84, 106]] : [[22, 52, 62], [40, 196, 228]]; // плитки «размер траты»: от светлого к насыщенному
  const heatC = t => { t = clamp(t, 0, 1); return t < 0.5 ? mix(HG, HY, t * 2) : mix(HY, HR, (t - 0.5) * 2); }, heat = t => rgb(heatC(t));
  const relL = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const inkOn = c => { const l = relL(c); return (l + 0.05) / 0.05 >= 1.05 / (l + 0.05) ? '#000000' : '#FFFFFF'; }; // тот из двух, с которым контраст выше (всегда не ниже 4,5)
  const star = (cx, cy, r) => { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; d += (i ? 'L' : 'M') + (cx + q * Math.cos(a)).toFixed(1) + ',' + (cy + q * Math.sin(a)).toFixed(1); } return d + 'Z'; };
  /* ---------- табло ---------- */
  function renderScore() {
    const k = res.k, b = BASE.k;
    const dInv = k.invest - b.invest, dPb = (k.paybackEst && b.paybackEst) ? k.paybackEst - b.paybackEst : 0;
    const back = k.invest > 0 ? clamp((k.cashEnd + k.payout) / k.invest, 0, 1) : 1;
    const status = k.paybackM ? mLabel(k.paybackM) + ' — ' + k.paybackM + '-й месяц из ' + N : 'За 5 лет не хватает ' + mln(-k.cumEnd);
    const hint = k.paybackM ? 'Теперь снижайте бюджет' : k.paybackEst ? 'По текущему темпу окупится в ' + mLabel(k.paybackEst) : 'Проект не выходит в плюс';
    const d = (v, good, txt) => `<span class="delta ${Math.abs(v) < 1e-9 ? '' : good ? 'good' : 'bad'}">${txt}</span>`;
    const md = Math.abs(dInv) < 0.01 ? '' : (dInv > 0 ? '+' : '−') + mln(Math.abs(dInv)) + ' к 150+50';
    const pd = !dPb ? '' : 'на ' + Math.abs(dPb) + ' мес. ' + (dPb < 0 ? 'раньше' : 'позже') + ' 150+50';
    const verdict = k.paybackM ? 'Окупается' : 'Не окупается', backT = 'Деньги на счёте в конце расчёта (' + ENDL + ') плюс выплаты инвестору — к сумме вложений' + (k.payout > 0 ? '. Инвестору выплачено ' + mln(k.payout) : '');
    const pbN = k.paybackM || k.paybackEst || 0, vals = [k.invest, pbN, k.minCash, k.profitTotal];
    const fm = [v => `${nf1.format(v / 1e6)} <small>млн ₽</small>`, v => v ? (k.paybackM ? '' : '≈ ') + esc(mLabel(Math.round(v))) : 'нет', v => { const t = short(v), sp = t.indexOf(' '); return sp > 0 ? `${t.slice(0, sp)} <small>${t.slice(sp + 1)} ₽</small>` : `${t} <small>₽</small>`; }, v => `${nf1.format(v / 1e6)} <small>млн ₽</small>`];
    const tiles = [
      ['Вносит инвестор', fm[0](vals[0]), d(0, false, k.lastInvM ? 'последний взнос — ' + esc(mLabel(k.lastInvM)) : 'взносы не нужны') + (md ? d(dInv, dInv < 0, md) : '')],
      ['Окупаемость', fm[1](vals[1]), d(0, false, k.paybackM ? 'на ' + ord(k.paybackM) + ' месяце' : k.paybackEst ? 'за пределами 5 лет' : 'проект не выходит в плюс') + (pd ? d(dPb, dPb < 0, pd) : '')],
      ['Минимум на счёте', fm[2](vals[2]), d(k.minCash < 0 ? 1 : 0, false, esc(res.calendar.dateOf(k.minCashDay).text))],
      ['Прибыль за 5 лет', fm[3](vals[3]), d(0, false, 'после налогов<br>EBITDA ' + mln(k.ebitdaTotal).replace(/ (?=млн|₽)/g, ' '))]];
    const aM = v => Math.abs(v) >= 950000 ? nf1.format(Math.abs(v) / 1e6) + ' млн ₽' : nf0.format(Math.abs(v) / 1e3) + ' тыс. ₽', sM = v => (v < 0 ? '−' : '+') + aM(v);
    const mA = res.m, sA = arr => arr.reduce((q, v) => q + (v || 0), 0), fM = v => (v < 0 ? '−' : '') + aM(v);
    const cfA = k.cumEnd, gap = cfA - k.profitTotal, parts = [['вложения в оборудование и ремонт', -sA(mA.capex)], ['запас материалов', -sA(mA.wc)], ['отсрочка покупателей', sA(mA.receipts) - sA(mA.rev)]].filter(x => Math.abs(x[1]) >= 50000);
    const why = 'Прибыль считает выручку по отгрузке и материалы по расходу, вложения в неё не входят. Денежный поток — это прибыль минус вложения, минус деньги, которые лежат в запасе материалов, и минус то, что покупатели ещё не оплатили.';
    const pTitle = `Прибыль после налогов за 5 лет: ${fM(k.profitTotal)}. Денежный поток за 5 лет: ${fM(cfA)}. ${why}`;
    const qd = `<details class="qd"><summary aria-label="Чем прибыль отличается от денежного потока" title="Чем прибыль отличается от денежного потока">?</summary><div class="pop"><dl><dt>Прибыль после налогов за 5 лет</dt><dd>${fM(k.profitTotal)}</dd><dt>Денежный поток за 5 лет</dt><dd>${fM(cfA)}</dd><dt>Разница</dt><dd>${Math.abs(gap) < 500 ? '0' : sM(gap)}</dd></dl>${parts.length ? `<p class="pp">${parts.map(x => x[0] + ' ' + sM(x[1])).join('<br>')}</p>` : ''}<p>${why}</p></div></details>`;
    const chips = ['', '', '', ''];
    if (mv && Date.now() - mv.t < 1500) { const f = mv.from, fpb = f.paybackM || f.paybackEst || 0, chip = (txt, good) => `<span class="mv ${good ? 'good' : 'bad'}">${txt}</span>`;
      const dI = k.invest - f.invest, dM = (pbN && fpb) ? pbN - fpb : 0, dC = k.minCash - f.minCash, dR = k.profitTotal - (f.profitTotal || 0);
      if (Math.abs(dI) >= 500) chips[0] = chip(dMoney(dI), dI < 0);
      if (dM) chips[1] = chip((dM > 0 ? '+' : '−') + Math.abs(dM) + ' мес.', dM < 0); else if (!!pbN !== !!fpb) chips[1] = chip(pbN ? 'окупается' : 'не окупается', !!pbN);
      if (Math.abs(dC) >= 500) chips[2] = chip(dMoney(dC), dC > 0);
      if (Math.abs(dR) >= 500) chips[3] = chip(dMoney(dR), dR > 0);
      clearTimeout(mvT); mvT = setTimeout(() => { mv = null; document.querySelectorAll('.mv').forEach(x => x.remove()); document.querySelectorAll('.sb-c.moved').forEach(x => x.classList.remove('moved')); }, Math.max(30, 1500 - (Date.now() - mv.t))); }
    const okNow = !!k.paybackM, flip = lastOk !== null && lastOk !== okNow; lastOk = okNow;
    $('score').innerHTML = `
      <div class="goal ${k.paybackM ? 'ok' : ''}${flip ? ' flip' : ''}"><span class="verdict"><i class="led"></i>${verdict}</span><b>Окупить вложения с минимальным бюджетом</b><span class="status">${esc(status)}</span><span class="hint">${esc(hint)}</span>
        <div class="debtrow" title="${esc(backT)}"><div class="debt"><i style="width:${(back * 100).toFixed(1)}%;background:${heat(1 - back)}"></i></div><span>возврат ${Math.round(back * 100)} %</span></div></div>` +
      tiles.map((t, i) => `<div class="metric"${i === 3 ? ` title="${esc(pTitle)}"` : ''}><span class="lab">${t[0]}</span><span class="val">${t[1]}</span>${t[2]}${chips[i]}${i === 3 ? qd : ''}</div>`).join('');
    $('sbar-in').innerHTML = `<span class="sb-st ${k.paybackM ? 'ok' : ''}"><i class="led"></i><span>${verdict}</span></span>` +
      tiles.map((t, i) => `<span class="sb-c${chips[i] ? ' moved' : ''}" title="${i === 3 ? esc(pTitle) : t[0]}"><small><span class="l">${t[0]}</span>${chips[i]}</small><b>${t[1]}</b></span>`).join('') +
      `<button class="btn sm" data-act="undo" id="b-undo2"${undo.length ? '' : ' disabled'} title="Отменить ход" aria-label="Отменить ход"><span aria-hidden="true">↶</span><span class="t">Отменить ход</span></button>`;
    if (shown && shown.some((v, i) => v !== vals[i])) { const from = shown, M = document.querySelectorAll('#score .metric .val'), B = document.querySelectorAll('#sbar-in .sb-c b'), put = (i, h) => { if (M[i]) M[i].innerHTML = h; if (B[i]) B[i].innerHTML = h; };
      tween('score', 380, e => vals.forEach((v, i) => { if (from[i] !== v && !(i === 1 && !(from[i] && v))) put(i, fm[i](from[i] + (v - from[i]) * e)); }), () => vals.forEach((v, i) => put(i, fm[i](v))), 1.5); }
    shown = vals;
    const ms = [
      ['Проект окупается за 5 лет', k.paybackM > 0], ['EBITDA в плюсе в первые 3 месяца продаж', k.ebitdaM > 0 && k.ebitdaM <= st.s.p.start_m + 2],
      ['Склад материалов без дефицита', !res.alerts.some(a => a.lvl === 'err' && /закончились/.test(a.text))], ['Без кассовых разрывов', k.minCash >= 0],
      ['Продано всё по плану', k.lostL <= 1], ['Линия успевает', k.maxUtil <= 1.0001], ['Инвестору возвращено всё вложенное', k.payout >= k.invest && k.invest > 0]];
    const done = ms.filter(a => a[1]).length;
    $('missions').innerHTML = `<div class="missrow"><button type="button" class="missbtn" data-act="ui:miss" aria-expanded="${!!ui.miss}"><span class="chev">${ui.miss ? '▾' : '▸'}</span>Задания: <b>${done} из ${ms.length}</b><span class="pips" aria-hidden="true">${ms.map(a => `<i class="${a[1] ? 'on' : ''}"></i>`).join('')}</span></button>` +
      `</div>` +
      (ui.miss ? `<div class="misslist${reveal === 'miss' ? ' rv' : ''}">${ms.map(a => `<span class="chip ${a[1] ? 'done' : ''}"><i>${a[1] ? '✓' : ''}</i>${esc(a[0])}</span>`).join('')}</div>` : '');
    $('alerts').innerHTML = res.alerts.map(a => `<div class="alert ${a.lvl === 'err' ? 'err' : ''}"><b>${a.lvl === 'err' ? 'Ошибка' : 'Внимание'}</b><span>${esc(a.text)}</span></div>`).join('');
  }

  /* ---------- лента времени ---------- */
  let PPD = 1, curDay = null, evByDay = {}, playT = 0, drag = null, LAY = [];
  function stepPath(arr, y0, h, mn, mx, close) {
    const sy = v => (y0 + h - (v - mn) / ((mx - mn) || 1) * h).toFixed(1); let d = '', last = null;
    for (let i = 0; i < arr.length; i++) { const y = sy(arr[i]); if (y !== last) { d += (d ? 'L' : 'M') + (i * PPD).toFixed(1) + ',' + (last === null ? y : last) + 'L' + (i * PPD).toFixed(1) + ',' + y; last = y; } }
    d += 'L' + (arr.length * PPD).toFixed(1) + ',' + last;
    if (close) { const b = sy(Math.max(mn, 0)); d += 'L' + (arr.length * PPD).toFixed(1) + ',' + b + 'L0,' + b + 'Z'; }
    return d;
  }
  const amax = a => { let m = -Infinity; for (let i = 0; i < a.length; i++) if (a[i] > m) m = a[i]; return m; }, amin = a => { let m = Infinity; for (let i = 0; i < a.length; i++) if (a[i] < m) m = a[i]; return m; };
  function renderTimeline() {
    const sc = $('tl-scroll'), avail = sc.clientWidth || 900, s = st.s, m = res.m, d = res.d;
    PPD = st.zoom === 'm' ? Math.max(0.55, avail / DAYS) : st.zoom === 'w' ? 7 : 24;
    const tight = st.zoom === 'm' && PPD * 30 < 34; // месяц уже 34 px — подписываем кварталы, а январь — годом
    const W = Math.ceil(DAYS * PPD), X = x => x * PPD;
    const allZero = arr => { for (let i = 0; i < arr.length; i++) if (Math.abs(arr[i]) > 1e-9) return false; return true; };
    const lanes = [{ k: 'axis', h: 40 }, { k: 'cash', h: 80, t: 'Деньги на счёте', s: 'с учётом взносов инвестора', tip: 'Остаток по дням вместе с деньгами, которые внёс инвестор. Максимум за период: ' + short(amax(d.cash)) + ' ₽' }, { k: 'pays', h: 46, t: 'Крупные платежи', s: 'техника и сырьё' }];
    if (!allZero(d.fg)) lanes.push({ k: 'fg', h: 46, t: 'Готовая вода', s: 'до ' + short(amax(d.fg)) + ' бут.' });
    lanes.push({ k: 'units', h: 48, t: 'Очистка воды', s: 'до ' + pcs(amax(m.startL.map((u, i) => u + m.newL[i]))) + ' л/сут' });
    if (ui.mat) { lanes.push({ k: 'hdr', h: 36, t: 'Склад материалов', s: 'остаток и партии в пути', tog: 'mat', open: true });
      matsOn(s).forEach((mt, q) => { if (!(allZero(d[mt.key]) && allZero(d[mt.key + '_way']))) lanes.push({ k: 'mat', mt, h: q < 3 ? 54 : 40, t: mt.name, s: 'до ' + short(amax(d[mt.key])) + ' ' + (mt.unit || 'шт') }); }); }
    else lanes.push({ k: 'matsum', h: 38, t: 'Склад материалов', s: 'приход партий, дефицит', tog: 'mat' });
    if (ui.staff) lanes.push({ k: 'hdr', h: 36, t: 'Люди', s: 'до ' + res.k.headMax + ' чел.', tog: 'staff', open: true }, { k: 'staff', h: Math.max(40, s.staff.length * 15 + 8) });
    else lanes.push({ k: 'staffsum', h: 36, t: 'Люди', s: 'до ' + res.k.headMax + ' чел.', tog: 'staff' });
    let y = 0; lanes.forEach(l => { l.y = y; y += l.h + (l.k === 'hdr' ? 0 : 8); }); const H = y; LAY = lanes;
    const g = [];
    // сетка и ось
    MONTHS.forEach(mm => { const x = X(mm.d0).toFixed(1), yr = mm.m === 0 || mm.i === 1;
      g.push(`<line x1="${x}" x2="${x}" y1="${yr ? 0 : 18}" y2="${H}" stroke="var(--line)" stroke-width="${yr ? 1.4 : 0.7}"/>`);
      if (!tight) g.push(`<text x="${+x + 3}" y="13" class="${yr ? 't-ink t-b' : ''}">${st.zoom === 'm' ? mm.short + (yr ? ' ' + String(mm.y).slice(2) : '') : mm.label}</text>`);
      else if (mm.m % 3 === 0) g.push(`<text x="${+x + 3}" y="13" class="${mm.m === 0 ? 't-ink t-b' : ''}">${mm.m === 0 ? mm.y : mm.short}</text>`); });
    if (st.zoom !== 'm') for (let x = 0; x < DAYS; x++) { const dt = res.calendar.dateOf(x); if (st.zoom === 'd') g.push(`<text x="${X(x) + PPD / 2}" y="27" text-anchor="middle" style="font-size:9px">${dt.dom}</text>`); else if ((x % 7) === 0) g.push(`<line x1="${X(x)}" x2="${X(x)}" y1="18" y2="24" stroke="var(--line)"/>`); }
    const dia = (day, col, title) => { const x = X(day) + PPD / 2, yy = 36; return `<path d="M${x},${yy - 6}l6,6l-6,6l-6,-6z" fill="${col}"><title>${esc(title)}</title></path>`; };
    const starAt = (day, title) => `<path d="${star(X(day) + PPD / 2, 35.5, 8)}" fill="var(--brand)" stroke="var(--surface)" stroke-width="1"><title>${esc(title)}</title></path>`;
    g.push(dia(res.calendar.dayOf(s.p.start_m, 1), 'var(--ink)', 'Старт продаж: ' + mLabel(s.p.start_m)));
    if (res.k.ebitdaM) g.push(dia(res.calendar.dayOf(res.k.ebitdaM, 15), 'var(--brand)', 'EBITDA в плюсе с ' + mLabel(res.k.ebitdaM)));
    if (res.k.paybackM) g.push(starAt(res.calendar.dayOf(res.k.paybackM, 28), 'Окупаемость: ' + mLabel(res.k.paybackM)));
    evByDay = {}; res.ev.forEach(e => { (evByDay[e.day] = evByDay[e.day] || []).push(e); });
    res.arrivals.forEach(a => { (evByDay[a.day] = evByDay[a.day] || []).push({ kind: 'arr', label: a.name + ': пришла партия', qty: a.qty }); });
    lanes.forEach(l => {
      const y0 = l.y, h = l.h; if (l.k === 'axis' || l.k === 'hdr') return;
      g.push(`<line x1="0" x2="${W}" y1="${y0 + h + 4}" y2="${y0 + h + 4}" stroke="var(--line)" stroke-width=".7"/>`);
      if (l.k === 'matsum') {
        MONTHS.forEach(mm => { const bad = matsOn(s).filter(mt => { const arr = d[mt.key]; for (let x = mm.d0; x < mm.d0 + mm.nd; x++) if (arr[x] < -0.5) return true; return false; });
          if (bad.length) g.push(`<rect x="${(X(mm.d0) + 1).toFixed(1)}" y="${y0 + 1}" width="${Math.max(3, X(mm.nd) - 2).toFixed(1)}" height="${h - 2}" rx="2" fill="var(--red-soft)" stroke="var(--red)" stroke-width="1"><title>Дефицит в ${esc(mm.label)}: ${esc(bad.map(mt => mt.name).join(', '))}</title></rect>`); });
        matsOn(s).forEach((mt, q) => { const yy = y0 + 6 + q * 6.5; res.arrivals.forEach(ar => { if (ar.key === mt.key) g.push(`<circle cx="${(X(ar.day) + PPD / 2).toFixed(1)}" cy="${yy}" r="2.4" fill="var(--water)"><title>${esc(ar.name)}: пришло ${pcs(ar.qty)} ${mt.unit || 'шт'}</title></circle>`); }); });
      }
      if (l.k === 'staffsum') { const mx = Math.max(1, amax(m.headcount)), dd = new Float64Array(DAYS); MONTHS.forEach((mm, i) => dd.fill(m.headcount[i], mm.d0, mm.d0 + mm.nd));
        g.push(`<path d="${stepPath(dd, y0 + 5, h - 6, 0, mx, true)}" fill="var(--office-soft)"/><path d="${stepPath(dd, y0 + 5, h - 6, 0, mx, false)}" fill="none" stroke="var(--office)" stroke-width="1.4"/>`); }
      if (l.k === 'cash') {
        const mx = Math.max(1, amax(d.cash)), mn = Math.min(0, amin(d.cash)), top = y0 + 18, hh = h - 18;
        g.push(`<path d="${stepPath(d.cash, top, hh, mn, mx, true)}" fill="var(--brand-soft)" stroke="none"/><path d="${stepPath(d.cash, top, hh, mn, mx, false)}" fill="none" stroke="var(--brand)" stroke-width="1.6"/>`);
        if (mn < 0) { const zy = top + hh - (0 - mn) / (mx - mn) * hh; g.push(`<line x1="0" x2="${W}" y1="${zy}" y2="${zy}" stroke="var(--red)" stroke-dasharray="4 3"/>`); }
        { // взносы: когда треугольники стоят тесно, подписываем не каждый, а сумму группы
          const inv = res.ev.filter(e => e.kind === 'invest').sort((p, q) => p.day - q.day), grp = []; inv.forEach(e => { const x = X(e.day) + PPD / 2, lastG = grp[grp.length - 1]; if (lastG && x - lastG.x1 < 34) { lastG.x1 = x; lastG.sum += e.amt; lastG.n++; } else grp.push({ x1: x, sum: e.amt, n: 1 }); });
          inv.forEach(e => { const x = X(e.day) + PPD / 2; g.push(`<path d="M${x},${y0 + 3}l5,9h-10z" fill="var(--brand)"><title>Взнос инвестора ${rub(e.amt)} — ${res.calendar.dateOf(e.day).text}</title></path>`); });
          grp.forEach(q => g.push(`<text x="${q.x1 + 7}" y="${y0 + 12}" class="t-ink t-b">${q.n > 1 ? 'всего ' : ''}${nf1.format(q.sum / 1e6)}${q.n > 1 ? '<title>' + q.n + ' ' + plur(q.n, 'взнос', 'взноса', 'взносов') + ' подряд на ' + rub(q.sum) + '. Наведите на треугольник, чтобы увидеть каждый</title>' : ''}</text>`)); }
        res.ev.forEach(e => { const x = X(e.day) + PPD / 2;
          if (e.kind === 'payout') g.push(`<path d="M${x},${y0 + 12}l5,-9h-10z" fill="var(--ink)"><title>Возврат инвестору ${rub(-e.amt)}</title></path>`); });
      }
      if (l.k === 'pays') {
        const big = res.ev.filter(e => e.kind === 'capex' || e.kind === 'buy'), mx = Math.max(1, ...big.map(e => -e.amt)), bw = clamp(PPD, 3, 10), seen = {};
        big.forEach(e => { const n = seen[e.day] = (seen[e.day] || 0) + 1, bh = Math.max(3, Math.sqrt(-e.amt / mx) * (h - 4)), x = X(e.day) + (PPD - bw) / 2 + (n - 1) * 3;
          const dr = e.kind === 'capex' && s.capex.some(c => c.id === e.ref) ? ` data-drag="capex:${e.ref}"` : '';
          g.push(`<rect x="${x.toFixed(1)}" y="${(y0 + h - bh).toFixed(1)}" width="${bw}" height="${bh.toFixed(1)}" rx="1.5" fill="${e.kind === 'capex' ? 'var(--capex)' : 'var(--water)'}"${dr}><title>${esc(e.label)} — ${rub(-e.amt)}${dr ? '\nпотяните, чтобы перенести оплату' : ''}</title></rect>`);
          if (dr) g.push(`<circle cx="${(x + bw / 2).toFixed(1)}" cy="${Math.max(y0 + 4.5, y0 + h - bh).toFixed(1)}" r="3.6" class="hdl" fill="var(--surface)" stroke="var(--capex)" stroke-width="1.6"${dr}><title>${esc(e.label)} — ${rub(-e.amt)}\nпотяните, чтобы перенести оплату</title></circle>`); });
      }
      if (l.k === 'fg') { const mx = Math.max(1, amax(d.fg)); g.push(`<path d="${stepPath(d.fg, y0 + 4, h - 4, 0, mx, true)}" fill="var(--water-soft)"/><path d="${stepPath(d.fg, y0 + 4, h - 4, 0, mx, false)}" fill="none" stroke="var(--water)" stroke-width="1.4"/>`); }
      if (l.k === 'mat') { const a = d[l.mt.key], wy = d[l.mt.key + '_way'], mx = Math.max(1, amax(a), amax(wy)), mn = Math.min(0, amin(a));
        g.push(`<path d="${stepPath(a, y0 + 6, h - 6, mn, mx, true)}" fill="${mn < 0 ? 'var(--red-soft)' : 'var(--water-soft)'}"/><path d="${stepPath(a, y0 + 6, h - 6, mn, mx, false)}" fill="none" stroke="${mn < 0 ? 'var(--red)' : 'var(--water)'}" stroke-width="1.4"/>`);
        g.push(`<path d="${stepPath(wy, y0 + 6, h - 6, mn, mx, false)}" fill="none" stroke="var(--muted)" stroke-width="1" stroke-dasharray="3 3"/>`);
        res.arrivals.forEach(ar => { if (ar.key === l.mt.key) g.push(`<circle cx="${X(ar.day) + PPD / 2}" cy="${y0 + 3}" r="2.6" fill="var(--water)"><title>${esc(ar.name)}: пришло ${pcs(ar.qty)} ${l.mt.unit || 'шт'}</title></circle>`); }); }
      if (l.k === 'units') { const v = m.startL.map((u, i) => u + m.newL[i]), mx = Math.max(1, amax(v)), dd = new Float64Array(DAYS); MONTHS.forEach((mm, i) => dd.fill(v[i], mm.d0, mm.d0 + mm.nd));
        g.push(`<path d="${stepPath(dd, y0 + 14, h - 14, 0, mx, true)}" fill="var(--brand-soft)"/><path d="${stepPath(dd, y0 + 14, h - 14, 0, mx, false)}" fill="none" stroke="var(--brand)" stroke-width="1.4"/>`);
        g.push(`<text x="${X(res.calendar.dayOf(s.p.start_m, 1)) + 4}" y="${y0 + h - 4}" class="t-ink">${esc(s.utypes.filter(u => u.start > 0).map(u => u.start + ' × ' + tShort(u)).join(' + ') || 'нет стартовых установок')}</text>`);
        const seenB = {}; s.batches.forEach(b => { const u = tOf(s, b.type), n = seenB[b.month] = (seenB[b.month] || 0) + 1, x = X(res.calendar.dayOf(clamp(b.month, 1, N), 1)) + (n - 1) * 24; g.push(`<g data-drag="batch:${b.id}"><circle cx="${x}" cy="${y0 + 12}" r="10.5" fill="var(--brand)" stroke="var(--surface)" stroke-width="1.5"/><text x="${x}" y="${y0 + 15.5}" text-anchor="middle" class="t-on t-b" style="pointer-events:none">+${b.qty}</text><text x="${x + 14}" y="${y0 + 15.5}" class="t-ink" style="font-size:9.5px;pointer-events:none">${esc(tShort(u))}</text><title>Партия ${esc(u.name)}: ${b.qty} шт по ${u.l} л, запуск ${mLabel(b.month)}\nпотяните, чтобы перенести</title></g>`); }); }
      if (l.k === 'staff') s.staff.forEach((e, i) => { const x1 = X(MONTHS[clamp(e.from, 1, N) - 1].d0), mt = MONTHS[clamp(e.to, 1, N) - 1], x2 = X(mt.d0 + mt.nd), yy = y0 + 2 + i * 15, off = e.group === 'office';
        g.push(`<rect x="${x1}" y="${yy}" width="${Math.max(4, x2 - x1)}" height="11" rx="3" fill="${off ? 'var(--office-soft)' : 'var(--brand-soft)'}" stroke="${off ? 'var(--office)' : 'var(--brand)'}" stroke-width=".8" data-drag="staff:${e.id}:from"><title>${esc(e.name)} — ${rub(e.salary)} в месяц\nпотяните, чтобы сдвинуть выход</title></rect>`);
        g.push(`<circle cx="${x1 + 5}" cy="${yy + 5.5}" r="4.2" class="hdl" fill="var(--surface)" stroke="${off ? 'var(--office)' : 'var(--brand)'}" stroke-width="1.6" data-drag="staff:${e.id}:from"><title>Потяните, чтобы сдвинуть выход на работу</title></circle>`);
        g.push(`<circle cx="${x2 - 5}" cy="${yy + 5.5}" r="4.2" class="hdl" fill="${off ? 'var(--office)' : 'var(--brand)'}" stroke="var(--surface)" stroke-width="1.2" data-drag="staff:${e.id}:to" style="cursor:ew-resize"><title>Потяните, чтобы изменить последний месяц работы</title></circle>`);
        g.push(`<text x="${x1 + 13}" y="${yy + 8.6}" class="t-ink" style="font-size:9.5px;pointer-events:none">${esc(e.name)}</text>`); });
    });
    g.push(`<line id="cur" x1="0" x2="0" y1="18" y2="${H}" stroke="var(--ink)" stroke-width="1" opacity="0" style="pointer-events:none"/>`);
    $('tl-svg').innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Лента времени: деньги, склад, мощность и люди по дням">${g.join('')}</svg>`;
    $('tl-labels').style.height = H + 'px'; $('tl-svg').style.height = H + 'px';
    $('tl-labels').innerHTML = lanes.filter(l => l.t).map(l => l.tog
      ? `<button type="button" class="lanebtn" style="top:${l.y + 2}px" data-act="ui:${l.tog}" aria-expanded="${!!l.open}" title="${l.open ? 'Свернуть в одну дорожку' : 'Раскрыть подробно'}"><b><span class="chev">${l.open ? '▾' : '▸'}</span>${esc(l.t)}</b><span>${esc(l.s)}</span></button>`
      : `<div style="top:${l.y + 2}px"${l.tip ? ` title="${esc(l.tip)}"` : ''}><b>${esc(l.t)}</b><span>${esc(l.s)}</span></div>`).join('');
    $('draghint').hidden = !!ui.hint;
    $('legend').innerHTML = [['var(--brand)', 'деньги и мощность'], ['var(--capex)', 'оплата оборудования'], ['var(--water)', 'материалы и оплата партий'], ['var(--office)', ui.staff ? 'офис' : 'люди']].map(a => `<span><i style="background:${a[0]}"></i>${a[1]}</span>`).join('') +
      [['var(--ink)', '◆', 'старт продаж'], ['var(--brand)', '◆', 'EBITDA в плюсе'], ['var(--brand)', '★', 'окупаемость'], ['var(--brand)', '▲', 'взнос инвестора, млн ₽'], ['var(--ink)', '▼', 'возврат инвестору']].map(a => `<span><b style="color:${a[0]}">${a[1]}</b>${a[2]}</span>`).join('') + (!ui.mat && matsOn(s).some(mt => amin(d[mt.key]) < -0.5) ? '<span><i style="background:var(--red)"></i>месяц с дефицитом</span>' : '') + (ui.mat ? '<span>пунктир — материалы в пути</span>' : '');
    ['m', 'w', 'd'].forEach(z => $('z-' + z).setAttribute('aria-pressed', String(st.zoom === z)));
    const canScroll = W > avail + 2; $('b-left').hidden = $('b-right').hidden = !canScroll; $('tl-svg').classList.toggle('scrollable', canScroll);
    if (curDay != null) showTip(curDay);
  }
  function showTip(day, follow) {
    curDay = day; const cur = $('cur'), tip = $('tip'), sc = $('tl-scroll'); if (!cur) return;
    const x = day * PPD + PPD / 2; cur.setAttribute('x1', x); cur.setAttribute('x2', x); cur.setAttribute('opacity', '.55');
    const dt = res.calendar.dateOf(day), k = dt.i - 1, m = res.m, d = res.d;
    const evs = (evByDay[day] || []).map(e => `<li><span>${esc(e.label)}</span><span>${e.kind === 'arr' ? '+' + pcs(e.qty) + ' шт' : (e.amt > 0 ? '+' : '−') + short(Math.abs(e.amt)) + ' ₽'}</span></li>`).join('');
    tip.innerHTML = `<h4>${esc(dt.text)} <span style="color:var(--muted);font-weight:400">(${dt.i}-й месяц)</span></h4><dl><dt>На счёте</dt><dd>${rub(d.cash[day])}</dd><dt>Готовая вода</dt><dd>${pcs(d.fg[day])} бут.</dd>` +
      matsOn(st.s).map(mt => `<dt>${esc(mt.name)}</dt><dd>${pcs(d[mt.key][day])}${d[mt.key + '_way'][day] > 0.5 ? ' <span style="color:var(--muted)">+' + short(d[mt.key + '_way'][day]) + ' в пути</span>' : ''}</dd>`).join('') +
      `<dt>Установки</dt><dd>${st.s.utypes.map(u => esc(tShort(u)) + ': ' + res.cnt[u.id][k]).join(', ')}</dd><dt>Людей</dt><dd>${m.headcount[k]}</dd><dt>Выручка месяца</dt><dd>${short(m.rev[k])} ₽</dd><dt>Поток месяца</dt><dd>${m.cf[k] < 0 ? '−' : '+'}${short(Math.abs(m.cf[k]))} ₽</dd></dl>` + (evs ? '<ul>' + evs + '</ul>' : '');
    tip.hidden = false;
    if (follow) { if (x > sc.scrollLeft + sc.clientWidth - 60 || x < sc.scrollLeft) sc.scrollLeft = Math.max(0, x - sc.clientWidth / 2); }
    let left = x + 14; if (left + 262 > sc.scrollLeft + sc.clientWidth) left = x - 264; tip.style.left = Math.max(sc.scrollLeft + 4, left) + 'px';
  }
  function stopPlay() { clearInterval(playT); playT = 0; $('b-play').textContent = '► Проиграть'; }
  function play() { if (playT) { stopPlay(); return; } let day = (curDay == null || curDay >= DAYS - 2) ? 0 : curDay; const step = st.zoom === 'd' ? 1 : st.zoom === 'w' ? 2 : 8;
    $('b-play').textContent = '❚❚ Пауза'; playT = setInterval(() => { day += step; if (day >= DAYS) { stopPlay(); return; } showTip(day, true); }, 45); }
  function dayAt(e) { const svg = $('tl-svg').firstChild; return clamp(Math.floor((e.clientX - svg.getBoundingClientRect().left) / PPD), 0, DAYS - 1); }
  function initTimelineEvents() {
    const host = $('tl-svg');
    const sc = $('tl-scroll'); let pan = null;
    host.addEventListener('pointerdown', e => { const t = e.target.closest('[data-drag]');
      if (!t) { if (e.pointerType !== 'touch' && e.button === 0 && sc.scrollWidth > sc.clientWidth + 2) { pan = { x0: e.clientX, sl: sc.scrollLeft, moved: false }; try { host.setPointerCapture(e.pointerId); } catch (x) { } stopPlay(); } return; } const a = t.dataset.drag.split(':'); drag = { kind: a[0], id: a[1], part: a[2], m0: res.calendar.dateOf(dayAt(e)).i, month: null }; try { host.setPointerCapture(e.pointerId); } catch (x) { } e.preventDefault(); stopPlay(); });
    host.addEventListener('pointermove', e => { if (!host.firstChild) return;
      if (pan) { const dx = e.clientX - pan.x0; if (Math.abs(dx) > 3) { pan.moved = true; host.classList.add('panning'); $('tip').hidden = true; } if (pan.moved) sc.scrollLeft = pan.sl - dx; return; }
      const day = dayAt(e);
      if (drag) { drag.month = res.calendar.dateOf(day).i; const cur = $('cur'), x = MONTHS[drag.month - 1].d0 * PPD; cur.setAttribute('x1', x); cur.setAttribute('x2', x); cur.setAttribute('opacity', '1'); const tip = $('tip'); tip.innerHTML = '<h4>Перенести на ' + esc(mLabel(drag.month)) + '</h4>'; tip.hidden = false; tip.style.left = Math.max($('tl-scroll').scrollLeft + 4, x + 12) + 'px'; }
      else if (!playT) showTip(day); });
    const end = () => { if (pan) { pan = null; host.classList.remove('panning'); return; } if (!drag) return; const dg = drag; drag = null; if (dg.month && dg.month !== dg.m0) applyDrag(dg); else $('tip').hidden = true; };
    host.addEventListener('pointerup', end); host.addEventListener('pointercancel', () => { drag = null; pan = null; host.classList.remove('panning'); });
    host.addEventListener('pointerleave', () => { if (!playT && !drag) { $('tip').hidden = true; const c = $('cur'); if (c) c.setAttribute('opacity', '0'); curDay = null; } });
    let rt = 0; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(renderTimeline, 150); });
  }
  function applyDrag(dg) {
    const s = st.s, mo = dg.month;
    if (dg.kind === 'capex') { const c = s.capex.find(x => x.id === dg.id); if (c && c.month !== mo) act(`«${c.name}»: оплата перенесена с ${mLabel(c.month)} на ${mLabel(mo)}`, () => { c.month = mo; }); }
    if (dg.kind === 'batch') { const b = s.batches.find(x => x.id === dg.id); if (b && b.month !== mo) act(`Партия ${tOf(s, b.type).name} ×${b.qty}: запуск перенесён с ${mLabel(b.month)} на ${mLabel(mo)}`, () => { b.month = mo; }); }
    if (dg.kind === 'staff') { const e = s.staff.find(x => x.id === dg.id); if (!e) return;
      if (dg.part === 'to') { const v = Math.max(mo, e.from); if (v !== e.to) act(`${e.name}: работает по ${mLabel(v)} (было по ${mLabel(e.to)})`, () => { e.to = v; }); }
      else { const v = Math.min(mo, e.to); if (v !== e.from) act(`${e.name}: выходит с ${mLabel(v)} (было с ${mLabel(e.from)})`, () => { e.from = v; }); } }
  }

  /* ---------- вкладки ---------- */
  const TABS = [['summary', 'Резюме'], ['charts', 'Графики'], ['price', 'Структура цены'], ['stress', 'Стресс-тест'], ['people', 'Люди'], ['capex', 'Вложения'], ['units', 'Установки и линия'], ['sales', 'Продажи и цены'], ['bottle', 'Бутылка и упаковка'], ['stock', 'Склад и паллеты'], ['costs', 'Расходы'], ['money', 'Налоги и инвестор'], ['levers', 'Рычаги'], ['scn', 'Сценарии'], ['journal', 'Журнал'], ['rules', 'Правила игры']];
  const CATS = ['Линии розлива', 'Установки очистки', 'Ремонт', 'Вспомогательное оборудование цеха', 'Пресс-формы', 'Техника и мебель', 'Разрешения и бренд', 'Прочее'];
  const BT = S.FMT.map(f => [f[0], f[2], f[1]]); // форматы бутылки: ключ, подпись, литров
  const byF = (p, pre) => BT.map(b => +p[pre + b[0]] || 0), sumA = a => a.reduce((q, v) => q + v, 0), notSold = '<span class="tag">не продаётся</span>';
  /* маркер отличия от 150+50: точка у поля; щелчок возвращает базовое значение.
     Выключено по решению владельца: базовый сценарий — просто шаблон, отличия от него у полей не подсвечиваются */
  const MARKS = false;
  let DIFF = null; const FIRSTF = { staff: 'name', capex: 'name', plan: 'month', batch: 'type' };
  function buildDiff() { const s = st.s, d = { staff: new Map(), capex: new Map(), plan: new Map(), removed: { staff: [], capex: [], plan: [] } };
    ['staff', 'capex', 'plan'].forEach(L => pairUp(BASE_S[L], s[L]).forEach(pr => { if (pr[1]) d[L].set(pr[1].id, pr[0] || null); else d.removed[L].push(pr[0]); })); DIFF = d; }
  const dvP = (k, x) => { const mt = Meta.by[k]; return k === 'payout_on' ? (x ? 'да' : 'нет') : mt.opts ? ((mt.opts.find(o => o[0] === x) || [0, x])[1]) : disp(x, mt.fmt); };
  const dot = (act, title) => `<button type="button" class="dm" data-act="${act}" title="${esc(title)}" aria-label="${esc(title)}"></button>`;
  const backTo = v => 'Отличается от 150+50. Щёлкните, чтобы вернуть: ' + v;
  function baseOf(kind, id, field) { // значение этого поля в базовом сценарии; undefined — сравнивать не с чем
    const s = st.s;
    if (kind === 'p') return { cur: s.p[id], base: BASE_S.p[id] };
    if (kind === 'ut') { const b = BASE_S.utypes.find(x => x.id === id), c = s.utypes.find(x => x.id === id); return b && c ? { cur: c[field], base: b[field] } : null; }
    if (kind === 'mat') { const b = BASE_S.mats.find(x => x.key === id), c = s.mats.find(x => x.key === id); return b && c ? { cur: +c[field] || 0, base: +b[field] || 0 } : null; }
    if (kind === 'contrib') return { cur: +s.contrib[id] || 0, base: 0 };
    if (kind === 'batch') {
      const b = BASE_S.batches.find(x => x.id === id), c = s.batches.find(x => x.id === id);
      return b && c ? { cur: c[field], base: b[field] } : { added: true };
    }
    if (DIFF && DIFF[kind]) { const c = s[kind].find(x => x.id === id), b = DIFF[kind].get(id); if (!c) return null; if (!b) return { added: true }; if (kind === 'capex' && field === 'amount' && c.auto) return null;
      const norm = v => field === 'reserve' ? !!v : field === 'cat' ? (v || 'Прочее') : (field === 'amount' || field === 'salary' || field === 'liters') ? (+v || 0) : field === 'day' ? (v || 10) : v; return { cur: norm(c[field]), base: norm(b[field]) }; }
    return null; }
  function markFor(bind, f) { if (!MARKS) return ''; const a = bind.split(':'), kind = a[0], id = a[1], field = a[2], r = baseOf(kind, id, field); if (!r) return '';
    if (r.added) return field === FIRSTF[kind] ? dot('revadd:' + kind + ':' + id, 'Этой строки нет в 150+50. Щёлкните, чтобы убрать её') : '';
    if (r.cur === r.base) return '';
    const shown = kind === 'p' ? dvP(id, r.base) : field === 'type' ? tOf(BASE_S, r.base).name : field === 'reserve' ? (r.base ? 'с резервом' : 'без резерва') : field === 'cat' || field === 'name' ? r.base : disp(r.base, f);
    return dot('rev:' + bind, backTo(shown)); }
  const wrapM = (bind, f, html) => `<span class="in">${markFor(bind, f)}${html}</span>`;
  const monthSel = (id, bind, v) => wrapM(bind, 'month', `<select id="${id}" data-bind="${bind}" data-fmt="month">${MONTHS.map(mm => `<option value="${mm.i}"${mm.i === v ? ' selected' : ''}>${mm.label}</option>`).join('')}</select>`);
  const num = (id, bind, v, f) => wrapM(bind, f, `<input class="num" id="${id}" data-bind="${bind}" data-fmt="${f}" inputmode="decimal" autocomplete="off" value="${esc(show(v, f))}">`);
  /* вводная строка вкладки: одна строка, остальное по «Подробнее» (держится, пока открыта страница) */
  const infoOpen = new Set(), cxOpen = new Set();
  const intro = (lead, more) => { const on = infoOpen.has(st.tab); return `<div class="intro"><p>${lead}${more ? ` <button type="button" class="lnk" data-act="info" aria-expanded="${on}">${on ? 'Свернуть' : 'Подробнее'}</button>` : ''}</p>${more && on ? `<div class="more${reveal === 'info' ? ' rv' : ''}">${more}</div>` : ''}</div>`; };
  const matsOn = s => s.mats.filter(mt => S.matOn(s.p, mt.key)); // материалы выбранной тары
  /* две тары (стекло + ПЭТ): какую из них показывают вкладки «Продажи и цены», «Бутылка и упаковка», «Склад и паллеты» */
  let TV = 'g';
  function tv() { const p = st.s.p, mix = S.mixOn(p), pet = mix && TV === 'p', c = res.k.cost, m = res.m;
    return { mix, pet, G: pet ? false : !!p.glass, sh: pet ? 'psh' : 'sh', pk: pet ? 'pp' : 'p', b: pet ? 'q' : 'b', c: pet ? c.pet : c, nm: pet ? 'ПЭТ' : p.glass ? 'стекло' : 'ПЭТ',
      soldL: mix ? m[pet ? 'sold2_l' : 'sold1_l'] : m.sold_l, prodL: mix ? m[pet ? 'prod2_l' : 'prod1_l'] : m.prod_l }; }
  const tvSwitch = () => { const p = st.s.p; if (!S.mixOn(p)) return ''; return `<div class="row tvsw"><span class="tnote">Тары две. Показаны бутылки:</span><span class="seg" role="group" aria-label="Какую тару показать"><button type="button" id="tv-g" data-act="tv:g" aria-pressed="${TV !== 'p'}">Стекло</button><button type="button" id="tv-p" data-act="tv:p" aria-pressed="${TV === 'p'}">ПЭТ — с ${mLabel(p.pet_m)}</button></span></div>`; };
  const petHint = () => { const p = st.s.p; return S.mixOn(p) ? `<div class="alert warn"><b>Тары две</b><span>С ${mLabel(p.pet_m)} часть общего плана продаж уходит в ПЭТ. Долю ПЭТ в плане, его форматы и цены проверьте на вкладке <button type="button" class="lnk" data-act="gopet">«Продажи и цены»</button>: цены ПЭТ по умолчанию условные.</span></div>` : ''; };
  let focusId = '';
  const plur = (n, a, b, c3) => { const d = n % 10, h = n % 100; return d === 1 && h !== 11 ? a : d >= 2 && d <= 4 && (h < 12 || h > 14) ? b : c3; };
  const capCats = s => CATS.concat(s.capex.map(x => x.cat || 'Прочее').filter(x => !CATS.includes(x)).filter((x, i, a) => a.indexOf(x) === i));
  const removedChip = L => (MARKS && DIFF && DIFF.removed[L].length) ? `<span class="rmchip">${dot('revdel:' + L, 'Вернуть убранные строки 150+50: ' + DIFF.removed[L].map(b => b.name || mLabel(b.month)).join('; '))}убрано ${DIFF.removed[L].length}</span>` : '';
  function pIn(k) { const mt = Meta.by[k], f = mt.fmt, v = st.s.p[k];
    if (f === 'month') return monthSel('p-' + k, 'p:' + k, v);
    if (f === 'opt') return wrapM('p:' + k, f, `<select id="p-${k}" data-bind="p:${k}" data-fmt="int">${mt.opts.map(o => `<option value="${o[0]}"${o[0] === v ? ' selected' : ''}>${o[1]}</option>`).join('')}</select>`);
    if (k === 'payout_on') return wrapM('p:' + k, f, `<select id="p-${k}" data-bind="p:${k}" data-fmt="int"><option value="0"${!v ? ' selected' : ''}>Нет</option><option value="1"${v ? ' selected' : ''}>Да</option></select>`);
    return num('p-' + k, 'p:' + k, v, f); }
  const pUnitFull = k => { const mt = Meta.by[k], f = mt.fmt; return (f === 'pct' || f === 'pct1') ? '%' : (f === 'month' || f === 'opt' || k === 'payout_on') ? '' : mt.unit; };
  const pUnit = k => { const x = pUnitFull(k); return x.length > 6 ? '' : x; }, pUnitLong = k => { const x = pUnitFull(k); return x.length > 6 ? x : ''; };
  function fields(gid, notes) { // параметры группы: карточки-столбики по подгруппам
    const items = Meta.groups.find(g => g.id === gid).items.map(it => Meta.by[it[0]]).filter(mt => mt.sub !== 'Бутылки' && (!mt.tara || (mt.tara === 'glass') === tv().G)), subs = []; items.forEach(mt => { if (!subs.includes(mt.sub)) subs.push(mt.sub); });
    return '<div class="grps">' + subs.map(sb => `<section class="grp"><h4>${esc(sb)}${notes && notes[sb] ? `<span>${esc(notes[sb])}</span>` : ''}</h4>` + items.filter(mt => mt.sub === sb).map(mt => { const u = pUnit(mt.key);
      const ul = pUnitLong(mt.key), hint = [ul ? 'Единица: ' + ul : '', mt.hint || ''].filter(Boolean).join('. ');
      return `<div class="fr"><label for="p-${mt.key}">${esc(mt.short)}${hint ? `<small>${esc(hint)}</small>` : ''}</label><div class="in">${pIn(mt.key)}${u ? `<span class="u">${esc(u)}</span>` : ''}</div></div>`; }).join('') + '</section>').join('') + '</div>';
  }
  function colSvg(segs, hpx, cap) { // столбик-диаграмма: сегменты снизу вверх [доля, цвет, подпись]
    return `<div class="col" style="height:${hpx}px">${cap ? `<span class="colcap">${cap}</span>` : ''}<div class="colbar">${segs.map(g => `<i style="height:${(clamp(g[0], 0, 1) * 100).toFixed(2)}%;background:${g[1]}" title="${esc(g[2] || '')}">${g[0] * hpx >= 15 && g[3] ? `<em>${g[3]}</em>` : ''}</i>`).join('')}</div></div>`;
  }
  const brow = (lab, val, dot) => `<div class="br"><span>${dot ? `<i style="background:${dot}"></i>` : ''}${lab}</span><span>${val}</span></div>`;
  const bin = (k) => `<span class="in">${pIn(k)}<span class="u">${esc(pUnit(k))}</span></span>`;
  const tOf = (s, id) => s.utypes.find(t => t.id === id) || { name: '?', l: 0, price: 0 };
  const tShort = t => String(t.name).replace(/^ТИП-/i, '');
  const capAt = (s, mo) => (s.utypes.reduce((a, t) => a + t.start * t.l, 0) + s.batches.reduce((a, b) => a + (b.month <= mo ? b.qty * tOf(s, b.type).l : 0), 0)) * s.p.k_use * s.p.days;
  const scale = (s, k, v) => { s.p[k] = +(s.p[k] * (1 + v / 100)).toFixed(4); };
  const addUnits = (id) => (s, v) => { v = Math.round(v); if (v <= 0) return; s.batches.push({ id: newId(), type: id, qty: v, month: 10 }); const cap = Math.round(capAt(s, 10)), ex = s.plan.find(q => q.month === 10); if (ex) ex.liters = cap; else s.plan.push({ id: newId(), month: 10, liters: cap }); };
  const LEVERS = [
    { a: () => 'Отпускные цены', u: '%', d: 10, f: (s, v) => { (S.mixOn(s.p) ? ['p', 'pp'] : ['p']).forEach(pre => BT.forEach(b => { const k = pre + b[0]; s.p[k] = Math.round(s.p[k] * (1 + v / 100)); })); } },
    { a: () => 'Продажи к плану', u: '%', d: -10, f: (s, v) => scale(s, 'caution', v) },
    { a: () => 'Цена крышки', u: '%', d: -30, f: (s, v) => { if (s.p.glass) s.p.gcap = +(s.p.gcap * (1 + v / 100)).toFixed(2); if (!s.p.glass || S.mixOn(s.p)) scale(s, 'cap_usd', v); } },
    { a: s => S.mixOn(s.p) ? 'Цена стеклянной бутылки и преформы' : s.p.glass ? 'Цена стеклянной бутылки' : 'Цена преформы', u: '%', d: -30, f: (s, v) => { if (s.p.glass) BT.forEach(b => { const q = 'gb' + b[0]; s.p[q] = +(s.p[q] * (1 + v / 100)).toFixed(2); }); if (!s.p.glass || S.mixOn(s.p)) s.p.pf_kg = Math.round(s.p.pf_kg * (1 + v / 100)); } },
    { a: () => 'Цена этикетки', u: '%', d: -50, f: (s, v) => scale(s, 'label', v) },
    { a: () => 'Оклады всем', u: '%', d: -10, f: (s, v) => { s.staff.forEach(e => { e.salary = Math.round(e.salary * (1 + v / 100)); }); } },
    { a: () => 'Логистика и бонусы сетям', u: 'п.п.', d: -2, f: (s, v) => { s.p.logist = Math.max(0, +(s.p.logist + v / 100).toFixed(4)); } },
    { a: () => 'Аренда', u: '%', d: -20, f: (s, v) => { s.p.rent = Math.round(s.p.rent * (1 + v / 100)); } },
    { a: () => 'Маркетинг запуска', u: '%', d: -50, f: (s, v) => { s.p.mkt_launch = Math.round(s.p.mkt_launch * (1 + v / 100)); } },
    { a: () => 'Оборудование и ремонт', u: '%', d: -10, f: (s, v) => { s.capex.forEach(c => { if (!c.auto) c.amount = Math.round(c.amount * (1 + v / 100)); }); } },
    { a: s => 'Докупить ' + tOf(s, 'B').name + ' с 10-го месяца (' + mLabel(10) + ') и поднять план продаж', u: 'шт', d: 10, f: addUnits('B'), abs: true },
    { a: s => 'Докупить ' + tOf(s, 'A').name + ' с 10-го месяца (' + mLabel(10) + ') и поднять план продаж', u: 'шт', d: 10, f: addUnits('A'), abs: true }
  ];
  let LEVMX = 1;
  const levCalc = (i, v, s, k) => { const z = clone(s); LEVERS[i].f(z, v); const r = S.sim(z).k; return { i, lv: LEVERS[i], dCum: r.cumEnd - k.cumEnd, dInv: r.invest - k.invest, pb: r.paybackM, est: r.paybackEst }; };
  const levCells = r => { const am = v => Math.abs(v) >= 950000 ? nf1.format(Math.abs(v) / 1e6) + ' млн' : nf0.format(Math.abs(v) / 1e3) + ' тыс.', flat = Math.abs(r.dCum) < 500, pos = r.dCum >= 0;
    return { bar: `<span class="track"><i style="${pos ? 'left:50%' : 'right:50%'};width:${flat ? 0 : Math.max(0.8, Math.min(50, Math.abs(r.dCum) / LEVMX * 50)).toFixed(1)}%;background:${pos ? 'var(--brand)' : 'var(--red)'}"></i></span><span class="lnum">${flat ? '0' : (pos ? '+' : '−') + am(r.dCum)}</span>`,
      inv: r.dInv < -500 ? `<span class="good">экономия ${am(r.dInv)}</span>` : r.dInv > 500 ? `+${am(r.dInv)} вложений` : `<span class="calc">без изменений</span>`,
      pb: r.pb ? esc(mLabel(r.pb)) : r.est ? '≈ ' + esc(mLabel(r.est)) : 'нет' }; };
  const levVal = i => (st.lev && st.lev[i] != null) ? st.lev[i] : LEVERS[i].d;
  const levText = (i, s) => { const lv = LEVERS[i], v = levVal(i); return lv.abs ? lv.a(s) + ': ' + v + ' ' + lv.u : lv.a(s) + ' ' + (v > 0 ? '+' : '−') + trim(Math.abs(v), 2) + ' ' + lv.u; };
  /* ---------- разбор отличий от 150+50 (для рычагов и карты трат); в «Резюме» не показывается ---------- */
  function pairUp(bl, sl) { const used = new Set(), out = []; bl.forEach(b => { let m = sl.find(x => x.id === b.id && !used.has(x)); if (!m) m = sl.find(x => x.name === b.name && !used.has(x)); if (m) used.add(m); out.push([b, m || null]); }); sl.forEach(x => { if (!used.has(x)) out.push([null, x]); }); return out; }
  function diffScenario(s) {
    const B = BASE_S, out = [], add = (g, text, fn) => out.push({ g, text, fn });
    Meta.groups.forEach(gr => gr.items.forEach(it => { const k = it[0], mt = Meta.by[k]; if (B.p[k] === s.p[k]) return; const dv = x => k === 'payout_on' ? (x ? 'да' : 'нет') : mt.opts ? ((mt.opts.find(o => o[0] === x) || [0, x])[1]) : disp(x, mt.fmt); add(gr.title, `${mt.label}: ${dv(B.p[k])} → ${dv(s.p[k])}`, z => { z.p[k] = s.p[k]; }); }));
    s.utypes.forEach(un => { const b = B.utypes.find(x => x.id === un.id); if (!b) return; [['l', 'литров в сутки', 'int'], ['price', 'цена одной', 'money'], ['start', 'штук на старте', 'int']].forEach(f => { if (b[f[0]] !== un[f[0]]) add('Установки', `${un.name}, ${f[1]}: ${disp(b[f[0]], f[2])} → ${disp(un[f[0]], f[2])}`, z => { z.utypes.find(x => x.id === un.id)[f[0]] = un[f[0]]; }); }); });
    const orders = list => list.map(t => [t.type,t.qty,t.month].join('/')).sort().join('|');
    if (orders(B.batches) !== orders(s.batches)) add('Установки', 'Изменён план докупки установок', z => { z.batches = clone(s.batches); });
    if (B.projectStart !== s.projectStart) add('Календарь', 'Изменён старт проекта', z => { z.projectStart = s.projectStart; });
    const pk = pl => pl.slice().sort((a, b) => a.month - b.month).map(q => q.month + ':' + q.liters + (q.pet != null ? ':' + q.pet : '')).join('|'), pt = pl => pl.slice().sort((a, b) => a.month - b.month).map(q => 'с ' + mLabel(q.month) + ' — ' + pcs(q.liters) + ' л' + (q.pet != null && S.mixOn(s.p) ? ', ПЭТ ' + Math.round(q.pet * 100) + ' %' : '')).join(', ');
    if (pk(B.plan) !== pk(s.plan)) add('Продажи и цены', `План продаж: ${pt(B.plan)} → ${pt(s.plan)}`, z => { z.plan = clone(s.plan); });
    pairUp(B.staff, s.staff).forEach(pr => { const b = pr[0], x = pr[1];
      if (b && !x) add('Люди', `Убран: ${b.name} (${rub(b.salary)} в месяц)`, z => { z.staff = z.staff.filter(e => e.id !== b.id); });
      else if (!b && x) add('Люди', `Добавлен: ${x.name}, ${rub(x.salary)} в месяц, с ${mLabel(x.from)}`, z => { z.staff.push(clone(x)); });
      else { const ch = []; if (b.salary !== x.salary) ch.push(`оклад ${rub(b.salary)} → ${rub(x.salary)}`); if (b.from !== x.from) ch.push(`выходит ${mLabel(b.from)} → ${mLabel(x.from)}`); if (b.to !== x.to) ch.push(`работает по ${mLabel(b.to)} → ${mLabel(x.to)}`); if (b.group !== x.group) ch.push('группа: ' + disp(x.group, 'group'));
        if (ch.length) add('Люди', `${x.name}: ${ch.join('; ')}`, z => { Object.assign(z.staff.find(e => e.id === b.id), { salary: x.salary, from: x.from, to: x.to, group: x.group }); }); } });
    const startB = B.utypes.reduce((a, t) => a + t.start * t.price, 0), amtB = c => c.auto ? startB * 0.5 : (+c.amount || 0);
    const resOff = [], resOn = [];
    pairUp(B.capex, s.capex).forEach(pr => { const b = pr[0], x = pr[1];
      if (b && x && !!b.reserve !== !!x.reserve && (x.auto || (+b.amount || 0) === (+x.amount || 0)) && b.month === x.month) { (x.reserve ? resOn : resOff).push(b); return; }
      if (b && !x) { if (amtB(b) > 0) add('Вложения', `Убрано: «${b.name}» (${rub(amtB(b))})`, z => { z.capex = z.capex.filter(e => e.id !== b.id); }); }
      else if (!b && x) { if ((+x.amount || 0) > 0) add('Вложения', `Добавлено: «${x.name}», ${rub(x.amount)}, ${mLabel(x.month)}`, z => { z.capex.push(clone(x)); }); }
      else { const ch = []; if (!x.auto && (+b.amount || 0) !== (+x.amount || 0)) ch.push(`${rub(b.amount)} → ${rub(x.amount)}`); if (b.month !== x.month) ch.push(`оплата ${mLabel(b.month)} → ${mLabel(x.month)}`); if (!!b.reserve !== !!x.reserve) ch.push(x.reserve ? 'с резервом' : 'без резерва');
        if (ch.length) add('Вложения', `«${x.name}»: ${ch.join('; ')}`, z => { const e = z.capex.find(q => q.id === b.id); if (!x.auto) e.amount = x.amount; e.month = x.month; e.reserve = x.reserve; }); } });
    [[resOff, false, 'снят с'], [resOn, true, 'добавлен к']].forEach(a => { if (!a[0].length) return; const ids = a[0].map(b => b.id), sum = a[0].reduce((q, b) => q + amtB(b), 0);
      add('Вложения', `Резерв на непредвиденное ${a[2]} ${ids.length} ${ids.length === 1 ? 'строки' : 'строк'} вложений (на ${rub(sum)})`, z => { z.capex.forEach(e => { if (ids.includes(e.id)) e.reserve = a[1]; }); }); });
    s.mats.forEach(mt => { const b = B.mats.find(x => x.key === mt.key); if (!b) return; const ch = []; if (b.moq !== mt.moq) ch.push(`партия ${pcs(b.moq)} → ${pcs(mt.moq)} ${mt.unit}`); if (b.lead !== mt.lead) ch.push(`заказ за ${b.lead} → ${mt.lead} мес.`); if (b.first !== mt.first) ch.push(`первый заказ ${mLabel(b.first)} → ${mLabel(mt.first)}`); if ((+b.ship || 0) !== (+mt.ship || 0)) ch.push(`транспорт ${rub(+b.ship || 0)} → ${rub(+mt.ship || 0)}`);
      if (ch.length) add('Склад материалов', `${mt.name}: ${ch.join('; ')}`, z => { Object.assign(z.mats.find(x => x.key === mt.key), { moq: mt.moq, lead: mt.lead, first: mt.first, ship: mt.ship }); }); });
    const b0 = BASE.k; out.forEach(d => { const z = clone(B); d.fn(z); const kk = S.sim(z).k; d.dInv = kk.invest - b0.invest; d.dCum = kk.cumEnd - b0.cumEnd; });
    const groups = []; out.forEach(d => { let g = groups.find(x => x.name === d.g); if (!g) { g = { name: d.g, items: [] }; groups.push(g); } g.items.push(d); });
    groups.forEach(g => { const z = clone(B); g.items.forEach(d => d.fn(z)); const kk = S.sim(z).k; g.dInv = kk.invest - b0.invest; g.dCum = kk.cumEnd - b0.cumEnd; g.items.sort((a, b) => Math.abs(b.dInv) + Math.abs(b.dCum) / 3 - Math.abs(a.dInv) - Math.abs(a.dCum) / 3); });
    groups.sort((a, b) => Math.abs(b.dInv) + Math.abs(b.dCum) / 3 - Math.abs(a.dInv) - Math.abs(a.dCum) / 3);
    return { all: out, groups };
  }
  const pbTxt = kk => kk.paybackM ? mLabel(kk.paybackM) : kk.paybackEst ? '≈ ' + mLabel(kk.paybackEst) : 'нет';
  function summaryData() { const k = res.k, sp = S.investSplit(st.s, res);
    // показатель: [название, значение, вид ('pct' — проценты)]
    const kpi = [['Вносит инвестор, ₽', k.invest], ['Полная мощность', k.fullM ? mLabel(k.fullM) : 'не достигнута'], ['Первая выплата', k.firstPayoutM ? mLabel(k.firstPayoutM) : '—'], ['Возврат всех взносов', k.investorM ? mLabel(k.investorM) : '—'], ['Последний взнос инвестора', k.lastInvM ? mLabel(k.lastInvM) : 'не требуется'], ['Окупаемость', pbTxt(k)], ['Окупаемость, на каком месяце', k.paybackM ? k.paybackM : 'за пределами 5 лет'], ['IRR проекта за 5 лет, годовых', k.irr, 'pct'], ['Пиковая потребность в деньгах, ₽', k.peak], ['Накопленный поток за 5 лет, ₽', k.cumEnd],
      ['EBITDA за 5 лет, ₽', k.ebitdaTotal], ['Маржинальность по EBITDA за 5 лет', k.ebm, 'pct'], ['Прибыль после налогов за 5 лет, ₽', k.profitTotal],
      ['Вложения в основные средства с резервом за 5 лет, ₽', k.capexTotal], ['Зарплаты с взносами за 5 лет, ₽', k.fotTotal], ['Минимум на счёте, ₽', k.minCash], ['Людей в штате, максимум', k.headMax]];
    // по годам: [год, месяцев, выручка без НДС, EBITDA, маржа, прибыль, поток, накопленный поток]
    let acc = 0; const years = k.years.map(y => { acc += y.cf; return [y.y, y.n, y.rev, y.ebitda, y.ebm, y.profit, y.cf, acc]; });
    // вложения инвестора: [статья, сумма, уровень 0–2, пояснение]
    const inv = []; if (sp) { const tl = mLabel(sp.T);
      inv.push(['Вносит инвестор', k.invest, 0, 'Все взносы инвестора по ' + tl]);
      inv.push(['Капитальные вложения (CAPEX)', sp.capT, 1, 'Оплачено по ' + tl + ', с резервом на непредвиденное']);
      S.CAP_MAIN.forEach(q => inv.push([q + (q === 'Установки очистки' && sp.np > 0 ? ' (в том числе докупка ' + mln(sp.np) + ')' : ''), sp.cap[q], 2]));
      inv.push(['Прочее: пресс-формы, техника и мебель, разрешения и бренд, депозит', sp.cap['Прочее'], 2]);
      inv.push(['Операционные расходы (OPEX) до самоокупаемости', sp.opx, 1, 'Расходы по ' + tl + ' за вычетом денег, которые уже пришли от покупателей']);
      inv.push(['Тара и материалы', sp.tara, 2, 'Оплачено поставщикам, вместе с запасом на складе'], ['ФОТ с взносами', sp.fot, 2], ['Прочее: аренда, энергия, обслуживание, маркетинг, логистика, налоги', sp.oth, 2], ['Минус поступления от покупателей', -sp.rec, 2, 'Эту часть расходов проект уже оплатил сам']);
      inv.push(['Остаток на счёте на конец ' + tl, sp.cash, 1, 'Эти деньги не потрачены — они лежат на счёте проекта']);
      if (sp.pay > 0) inv.push(['Возвращено инвестору за это время', sp.pay, 1]); }
    return { kpi, inv, sp, years }; }
  function summaryPanel() {
    const sd = summaryData(), k = res.k, sp = sd.sp, pc = v => v === null ? 'нет' : nf1.format(v * 100) + ' %';
    const pbS = k.paybackM ? 'Проект окупается в ' + mLabel(k.paybackM) + ' — на ' + ord(k.paybackM) + ' месяце.' : k.paybackEst ? 'За 5 лет вложения не возвращаются; по текущему темпу это ' + mLabel(k.paybackEst) + '.' : 'Проект не выходит в плюс.';
    const lead = !sp ? `Взносы инвестора в этом сценарии не нужны. ${pbS}` : sp.T >= N ? `Инвестор вносит ${mln(k.invest)} и доплачивает до конца расчёта: за 5 лет проект не начинает покрывать расходы сам. ${pbS}` : `Инвестор вносит ${mln(k.invest)}; последний взнос — ${mLabel(sp.T)}, дальше проект покрывает расходы сам. ${pbS}`;
    const share = v => k.invest > 0 ? nf1.format(v / k.invest * 100) + ' %' : '';
    const invTable = !sp ? '' : `<h3>На что идут деньги инвестора</h3>
      <div class="tbl"><table class="invt"><thead><tr><th>Статья</th><th class="r">Сумма</th><th class="r">Доля взносов</th></tr></thead><tbody>` +
        sd.inv.map(r => `<tr class="l${r[2]}"><td${r[3] ? ` title="${esc(r[3])}"` : ''}>${esc(r[0])}${r[2] === 1 && r[3] ? `<small>${esc(r[3])}</small>` : ''}</td><td class="r">${rub(r[1]).replace('-', '−')}</td><td class="r calc">${share(r[1]).replace('-', '−')}</td></tr>`).join('') + `</tbody></table></div>
      <p class="tnote2">Срок взят по месяц последнего взноса — ${mLabel(sp.T)}. За это время инвестор оплачивает вложения и операционные расходы; часть расходов проект закрывает сам деньгами покупателей, поэтому они вычтены. CAPEX, OPEX и остаток на счёте${sp.pay > 0 ? ', а также возвращённое инвестору,' : ''} вместе дают сумму взносов. ${sp.capAfter > 500 ? 'Вложения после этого срока — ' + mln(sp.capAfter) + ' — оплачиваются из денег самого проекта и сюда не входят.' : ''}</p>`;
    const kpiTable = `<h3>Показатели сценария</h3><div class="tbl"><table class="kpit"><thead><tr><th>Показатель</th><th class="r">Значение</th></tr></thead><tbody>` +
        sd.kpi.map(r => { const pct = r[2] === 'pct', num = typeof r[1] === 'number', money = /₽/.test(r[0]);
          return `<tr><td>${esc(r[0].replace(', ₽', ''))}</td><td class="r">${(pct ? pc(r[1]) : money ? mln(r[1]) : num ? pcs(r[1]) : esc(r[1])).replace('-', '−')}</td></tr>`; }).join('') + `</tbody></table></div>
      <p class="tnote2">Расчёт идёт 5 лет — ${N} месяцев, с ${MONTHS[0].label} по ${ENDL}. IRR — годовая доходность проекта по денежному потоку всех ${N} месяцев. EBITDA — выручка без НДС минус операционные расходы, до налога (УСН, а на общем режиме — налога на прибыль). Маржинальность — EBITDA к выручке без НДС.</p>`;
    const sg = v => mln(v).replace('-', '−');
    const yearTable = `<h3>По годам</h3><div class="tbl"><table class="yrt"><thead><tr><th>Год</th><th class="r">Месяцев</th><th class="r">Выручка без НДС</th><th class="r">EBITDA</th><th class="r">Маржа</th><th class="r">Прибыль после налогов</th><th class="r">Денежный поток</th><th class="r">Накопленный поток</th></tr></thead><tbody>` +
        sd.years.map(y => `<tr${k.paybackM && MONTHS[k.paybackM - 1].y === y[0] ? ' class="pb"' : ''}><td><b>${y[0]}</b>${k.paybackM && MONTHS[k.paybackM - 1].y === y[0] ? ' <small>окупаемость</small>' : ''}</td><td class="r calc">${y[1]}</td><td class="r">${sg(y[2])}</td><td class="r">${sg(y[3])}</td><td class="r calc">${y[2] > 0 ? pc(y[4]).replace('-', '−') : '—'}</td><td class="r">${sg(y[5])}</td><td class="r">${sg(y[6])}</td><td class="r">${sg(y[7])}</td></tr>`).join('') +
        `</tbody><tfoot><tr><td>Итого</td><td class="r">${N}</td><td class="r">${sg(k.revTotal)}</td><td class="r">${sg(k.ebitdaTotal)}</td><td class="r">${pc(k.ebm).replace('-', '−')}</td><td class="r">${sg(k.profitTotal)}</td><td class="r">${sg(k.cumEnd)}</td><td class="r">${sg(k.cumEnd)}</td></tr></tfoot></table></div>
      <p class="tnote2">Расчёт за период с ${MONTHS[0].label} по ${ENDL}. Денежный поток — без денег инвестора: поступления минус расходы, налоги, вложения и запас материалов.</p>`;
    return `<h3>Резюме сценария «${esc(st.s.name)}»</h3>
      <p style="color:var(--ink);font-size:16px;max-width:72ch">${esc(lead)}</p>${Array.isArray(st.s.salesChannels) ? '<p><b>Плановые каналы продаж</b> · ' + esc(st.s.salesChannels.join(' · ')) + '. Объём продаж задан суммарно по всем каналам.</p>' : ''}${invTable}${yearTable}${kpiTable}`;
  }
  function squarify(items, x, y, w, h) { // раскладка «квадратами» (treemap): площади пропорциональны суммам
    const out = [], tot = items.reduce((a, b) => a + b.v, 0); if (!tot || w <= 0 || h <= 0) return out;
    let rest = items.map(it => ({ it, a: it.v / tot * w * h })), X = x, Y = y, Wd = w, Hd = h;
    const worst = (row, side) => { const s = row.reduce((a, b) => a + b.a, 0), mx = Math.max(...row.map(r => r.a)), mn = Math.min(...row.map(r => r.a)); return Math.max(side * side * mx / (s * s), s * s / (side * side * mn)); };
    while (rest.length) { const side = Math.min(Wd, Hd); let row = [rest[0]], k = 1;
      while (k < rest.length && worst(row.concat([rest[k]]), side) <= worst(row, side)) { row.push(rest[k]); k++; }
      const s = row.reduce((a, b) => a + b.a, 0), th = s / side; let off = 0;
      row.forEach(r => { const len = r.a / th; if (Wd >= Hd) out.push({ it: r.it, x: X, y: Y + off, w: th, h: len }); else out.push({ it: r.it, x: X + off, y: Y, w: len, h: th }); off += len; });
      if (Wd >= Hd) { X += th; Wd -= th; } else { Y += th; Hd -= th; } rest = rest.slice(k); }
    return out;
  }
  function spend(upto, s, res) { // куда ушли деньги за месяцы 1..upto: [название, группа, сумма]
    const p = s.p, m = res.m, c = res.k.cost, ic = i => S.idxC(p, i), sumTo = a => a.slice(0, upto).reduce((x, y) => x + y, 0), out = [];
    const startCost = s.utypes.reduce((a, x) => a + x.start * x.price, 0), byCat = {};
    s.capex.forEach(x => { if (x.month >= 1 && x.month <= upto) byCat[x.cat || 'Прочее'] = (byCat[x.cat || 'Прочее'] || 0) + (x.auto ? startCost * 0.5 : (+x.amount || 0)); });
    Object.keys(byCat).forEach(k => out.push([k === 'Прочее' ? 'Депозит и вход в сети' : k, 'Вложения', byCat[k]]));
    out.push(['Докупка установок', 'Вложения', sumTo(m.new_pay)], ['Резерв на непредвиденное', 'Вложения', sumTo(m.contingency)]);
    let off = 0, prd = 0; for (let i = 1; i <= upto; i++) s.staff.forEach(e => { if (i >= e.from && i <= e.to) { const v = e.salary * p.tax_k * ic(i); if (e.group === 'office') off += v; else prd += v; } });
    out.push(['Зарплаты офиса', 'Люди', off], ['Зарплаты производства', 'Люди', prd]);
    const use = (key, price) => { let v = 0; for (let i = 1; i <= upto; i++) v += res.useBy[key][i - 1] * price * ic(i); return v; };
    const trayAvg = c.bpl ? BT.reduce((q, b, i) => q + (+p['sh' + b[0]] || 0) / b[2] * c.tray[i], 0) / c.bpl : 0;
    let pack = 0; for (let i = 1; i <= upto; i++) pack += m.use_pcs[i - 1] * (p.pack + trayAvg) * ic(i);
    out.push(['Крышки', 'Материалы', use('cap', c.mat.cap) + use('gcap', c.mat.gcap)], [S.mixOn(p) ? 'Бутылки и преформы' : p.glass ? 'Бутылки стеклянные' : 'Преформы', 'Материалы', use('pf', c.mat.pf) + use('gb', c.mat.gb)], ['Этикетки', 'Материалы', use('label', c.mat.label)], ['Упаковка, лотки, паллеты, стрейч', 'Материалы', pack + use('pallet', c.mat.pallet) + use('stretch', c.mat.stretch) + (upto >= p.pilots_m ? p.pilots : 0)]);
    out.push(['Запас материалов на складе', 'Материалы', Math.max(0, sumTo(m.wc))]);
    out.push(['Логистика и бонусы сетям', 'Продажи', sumTo(m.logist)], ['Маркетинг', 'Продажи', sumTo(m.mkt)], ['Возвраты и списания', 'Продажи', sumTo(m.returns)]);
    out.push(['Аренда', 'Постоянные', sumTo(m.rent)], ['Электричество и вода', 'Постоянные', sumTo(m.energy)], ['Обслуживание производства', 'Постоянные', sumTo(m.maint)], ['Прочие расходы', 'Постоянные', sumTo(m.other)]);
    out.push(['Налоги', 'Налоги', sumTo(m.vat) - sumTo(m.vat_in) + sumTo(m.usn)]);
    return out.filter(a => a[2] > 0.5).sort((a, b) => b[2] - a[2]);
  }
  function chartsPanel() {
    const m = res.m, k = res.k, W = 960, H = 330, L = 64, R = 18, T = 26, B = 34, pw = W - L - R, ph = H - T - B;
    const cum = m.cum_cf, cf = m.cf, lo = Math.min(0, ...cum, ...cf), hi = Math.max(0, ...cum, ...cf), span = (hi - lo) || 1;
    const X = i => L + (i + 0.5) * pw / N, Y = v => T + (hi - v) / span * ph, y0 = Y(0), bw = pw / N * 0.5;
    const stepv = (() => { const raw = span / 6, e = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / e; return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * e; })();
    let g = ''; for (let v = Math.ceil(lo / stepv) * stepv; v <= hi + 1; v += stepv) g += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="${Math.abs(v) < 1 ? 'var(--muted)' : 'var(--line)'}" stroke-width="${Math.abs(v) < 1 ? 1 : 0.8}" stroke-dasharray="${Math.abs(v) < 1 ? '' : '2 5'}"/><text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end">${nf0.format(v / 1e6)}</text>`;
    MONTHS.forEach((mm, i) => { if (mm.m === 0) g += `<line x1="${X(i) - pw / N / 2}" x2="${X(i) - pw / N / 2}" y1="${T}" y2="${T + ph}" stroke="var(--line)" stroke-width="1"/>`; if (mm.m % 3 === 0) g += `<text x="${X(i)}" y="${H - 12}" text-anchor="middle" class="${mm.m === 0 ? 't-ink t-b' : ''}">${mm.m === 0 ? mm.y : mm.short}</text>`; });
    const pts = cum.map((v, i) => X(i).toFixed(1) + ',' + Y(v).toFixed(1)), line = 'M' + pts.join('L'), area = line + `L${X(N - 1)},${y0}L${X(0)},${y0}Z`;
    CHn = { pts: cum.map((v, i) => [X(i), Y(v)]), y0, x0: X(0), x1: X(N - 1) };
    g += `<defs><clipPath id="cpos"><rect x="0" y="0" width="${W}" height="${y0}"/></clipPath><clipPath id="cneg"><rect x="0" y="${y0}" width="${W}" height="${H}"/></clipPath>
      <linearGradient id="gneg" gradientUnits="userSpaceOnUse" x1="0" y1="${y0}" x2="0" y2="${T + ph}"><stop offset="0" stop-color="#F6465D" stop-opacity=".05"/><stop offset="1" stop-color="#F6465D" stop-opacity=".42"/></linearGradient>
      <linearGradient id="gpos" gradientUnits="userSpaceOnUse" x1="0" y1="${y0}" x2="0" y2="${T}"><stop offset="0" stop-color="#16C784" stop-opacity=".05"/><stop offset="1" stop-color="#16C784" stop-opacity=".42"/></linearGradient>
      <filter id="glow" x="-10%" y="-30%" width="120%" height="160%"><feGaussianBlur stdDeviation="3.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>`;
    g += `<path class="pa" d="${area}" fill="url(#gpos)" clip-path="url(#cpos)"/><path class="pa" d="${area}" fill="url(#gneg)" clip-path="url(#cneg)"/>`;
    cf.forEach((v, i) => { g += `<rect x="${X(i) - bw / 2}" y="${Math.min(Y(v), y0)}" width="${bw}" height="${Math.max(1, Math.abs(Y(v) - y0))}" fill="${v >= 0 ? 'var(--brand)' : 'var(--red)'}" opacity=".5"/>`; });
    g += `<g filter="url(#glow)"><path class="pl" d="${line}" fill="none" stroke="var(--brand)" stroke-width="2.4" stroke-linejoin="round" clip-path="url(#cpos)"/><path class="pl" d="${line}" fill="none" stroke="var(--red)" stroke-width="2.4" stroke-linejoin="round" clip-path="url(#cneg)"/></g>`;
    const pi = cum.indexOf(Math.min(...cum)); if (cum[pi] < 0) g += `<circle cx="${X(pi)}" cy="${Y(cum[pi])}" r="5" fill="var(--red)"/><text x="${X(pi) + 12}" y="${Y(cum[pi]) - 12}" class="t-ink t-b">Дно: −${mln(-cum[pi])}, ${mLabel(pi + 1)}</text>`;
    if (k.paybackM) { const i = k.paybackM - 1; g += `<path d="${star(X(i), y0, 11)}" fill="var(--brand)" stroke="var(--ink)" stroke-width="1.2"/><text x="${X(i)}" y="${y0 - 16}" text-anchor="middle" class="t-ink t-b">Окупаемость: ${mLabel(k.paybackM)}</text>`; }
    else g += `<text x="${W - R - 4}" y="${Y(cum[N - 1]) - 10}" text-anchor="end" class="t-ink t-b">${ENDL}: −${mln(-cum[N - 1])}${k.paybackEst ? '; по темпу окупится ≈ ' + mLabel(k.paybackEst) : ''}</text>`;
    cum.forEach((v, i) => { g += `<rect x="${X(i) - pw / N / 2}" y="${T}" width="${pw / N}" height="${ph}" fill="transparent"><title>${mm_(i)}: накоплено ${v < 0 ? '−' : '+'}${mln(Math.abs(v))}, за месяц ${cf[i] < 0 ? '−' : '+'}${mln(Math.abs(cf[i]))}</title></rect>`; });
    const upto = (st.tmAll || !k.lastInvM) ? N : k.lastInvM, items = spend(upto, st.s, res), tot = items.reduce((a, b) => a + b[2], 0);
    const colOf = a => mix(SZ()[0], SZ()[1], clamp(Math.log10(Math.max(1, a[2] / tot * 100)) / Math.log10(25), 0, 1));
    const boxes = squarify(items.map(a => ({ n: a[0], g: a[1], v: a[2], a })), 0, 0, 100, 26);
    const groups = {}; items.forEach(a => { groups[a[1]] = (groups[a[1]] || 0) + a[2]; });
    const TMH = 26;
    return `<h3>Окупаемость: накопленный денежный поток без денег инвестора</h3>
      ` + intro(`Проект окупается, когда накопленный поток выходит в плюс и до конца расчёта остаётся неотрицательным.`, `<p>Красная зона показывает накопленный дефицит проекта. Срок возврата инвестору указан отдельно над графиком. Столбики — денежный поток каждого месяца; наведите на месяц, чтобы увидеть цифры.</p>`) + `
      <div class="chartbox"><svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="График окупаемости"><text x="${L - 8}" y="14" text-anchor="end">млн ₽</text>${g}</svg></div>
      <h3>Куда уходят деньги</h3>
      <p>Площадь плитки — доля в общих тратах. Цвет — размер траты: чем больше денег съедает статья, тем насыщеннее плитка.</p>
      <div class="row"><div class="seg" role="group" aria-label="Период"><button data-act="tm:0" aria-pressed="${!st.tmAll}">Пока вносит инвестор: ${MONTHS[0].label} — ${mLabel(k.lastInvM || N)}</button><button data-act="tm:1" aria-pressed="${!!st.tmAll}">Все ${N} месяцев</button></div>
        <span class="heatleg">мало<i style="background:linear-gradient(90deg,${rgb(SZ()[0])},${rgb(SZ()[1])})"></i>много</span></div>
      <p class="total">Всего за период: <b>${mln(tot)}</b></p>
      <div class="treemap">` + boxes.map(b => { const big = b.w > 11 && b.h > 7.2, mid = b.w > 5.5 && b.h > 3.6, col = colOf(b.it.a);
        return `<div class="tm ${big ? 'big' : mid ? 'mid' : 'tiny'}" style="left:${b.x.toFixed(3)}%;top:${(b.y / TMH * 100).toFixed(3)}%;width:${Math.min(b.w, 100 - b.x).toFixed(3)}%;height:${(Math.min(b.h, TMH - b.y) / TMH * 100).toFixed(3)}%;background:${rgb(col)};color:${inkOn(col)}" title="${esc(b.it.n)} — ${mln(b.it.v)} (${(b.it.v / tot * 100).toFixed(1)} % всех трат)">${big || mid ? `<b>${esc(b.it.n)}</b><em style="font-size:min(${big ? 30 : 13}px,${(b.w * 0.19).toFixed(2)}cqw)">${nf1.format(b.it.v / 1e6)} млн</em><span>${Math.round(b.it.v / tot * 100)} %</span>` : ''}</div>`; }).join('') + `</div>
      <ul class="grpsum">${Object.keys(groups).sort((a, b) => groups[b] - groups[a]).map(n => `<li><b>${n.charAt(0).toUpperCase() + n.slice(1)}</b><span>${nf1.format(groups[n] / 1e6)} млн ₽ (${Math.round(groups[n] / tot * 100)} %)</span></li>`).join('')}</ul>
      <div class="row"><button type="button" class="btn sm" data-act="tmtbl" aria-expanded="${!!st.tmTbl}">${st.tmTbl ? 'Скрыть таблицу' : 'Показать таблицу — ' + items.length + ' ' + plur(items.length, 'статья', 'статьи', 'статей')}</button></div>` + (!st.tmTbl ? '' : `
      <div class="tbl"><table><thead><tr><th>№</th><th>Статья</th><th>Группа</th><th class="r">Сумма</th><th class="r">Доля</th><th class="r">Накоплено</th></tr></thead><tbody>` +
        (() => { let acc = 0; return items.map((a, i) => { acc += a[2]; return `<tr><td class="calc">${i + 1}</td><td>${esc(a[0])}</td><td class="calc">${a[1]}</td><td class="r">${mln(a[2])}</td><td class="r calc">${(a[2] / tot * 100).toFixed(1).replace('.', ',')} %</td><td class="r calc">${Math.round(acc / tot * 100)} %</td></tr>`; }).join(''); })() + `</tbody></table></div>`);
  }
  const mm_ = i => MONTHS[i].label;
  /* ---------- структура цены одной бутылки: «Итог → Структура цены» ---------- */
  const PU = { per: 'y5', view: 'b', sel: '', tbl: false }; // период, единицы, какая бутылка разобрана по шагам, раскрыта ли полная таблица (держится, пока открыта страница)
  const PUPER = [['y1', 'Первый год продаж'], ['y5', 'Пятый год'], ['all', 'Все 5 лет']], PUVIEW = [['b', '₽ на бутылку'], ['l', '₽ на литр'], ['pct', '% от цены']];
  const PUSEG = [['tare', 'Тара и упаковка'], ['energy', 'Вода и энергия'], ['staff', 'ФОТ'], ['rent', 'Аренда и обслуживание'], ['dep', 'Амортизация'], ['sell', 'Логистика и маркетинг'], ['tax', 'Налоги'], ['profit', 'Наша прибыль']];
  const nf2 = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  function pricePanel() {
    const s = st.s, p = s.p, G = !!p.glass, per = S.unitPeriods(res)[PU.per] || [N - 11, N], u = S.unit(s, res, per[0], per[1]), fm = u.mix ? u.fm.filter(f => f.share > 0) : u.fm, view = PU.view; // при двух тарах показаны только бутылки с долей
    const f1 = v => nf1.format(Math.abs(v) < 0.05 ? 0 : v).replace('-', '−'), f2 = v => nf2.format(Math.abs(v) < 0.005 ? 0 : v).replace('-', '−'), pc1 = v => f1(v * 100) + ' %', pc0 = v => Math.round(v * 100) + ' %';
    const un = view === 'l' ? '₽ на литр' : view === 'pct' ? '% отпускной цены' : '₽ на бутылку';
    const V = (x, f) => view === 'l' ? x / f.vol : view === 'pct' ? (f.price > 0 ? x / f.price * 100 : 0) : x; // значение в выбранных единицах
    const M = (x, f) => view === 'l' ? x / f.vol : x, mt = (x, f) => f1(M(x, f)) + (view === 'l' ? ' ₽/л' : ' ₽'); // деньги: на бутылку или на литр
    fm.forEach(f => { f.name = f.name.replace(' ', '\u00a0') + (u.mix ? (f.pet ? ' ПЭТ' : ' стекло') : ''); }); // «1,0 л» не разрывается на переносе; при двух тарах к имени добавляется тара
    fm.forEach(f => { f.on = f.share > 0 && (!u.mix || f.sold > 0); }); // продаётся ли бутылка в этом периоде
    const sold = fm.filter(f => f.on), best = sold.length > 1 ? sold.reduce((a, f) => f.profitPct > a.profitPct ? f : a, sold[0]) : null;
    if (!fm.find(f => f.key === PU.sel)) PU.sel = (sold.slice().sort((a, b) => b.sold - a.sold)[0] || fm[0]).key;
    const sel = fm.find(f => f.key === PU.sel);
    const seg = f => ({ tare: f.tare.total, energy: f.energy, staff: f.staffP + f.staffO, rent: f.rent + f.maint, dep: f.dep, sell: f.logist + f.returns + f.mkt, tax: f.vat + f.tax, profit: Math.max(0, f.profit) });
    const tot = f => { const g = seg(f); return PUSEG.reduce((q, x) => q + Math.max(0, g[x[0]]), 0); }; // вся полоса: при прибыли равна отпускной цене, при убытке — больше неё
    const taxName = u.osn ? 'НДС и налог на прибыль' : 'НДС и УСН';
    const head = `<h3>Из чего складывается цена бутылки</h3>` + intro(`Цена каждой бутылки разложена по статьям: тара, расходы завода, налоги, наша прибыль и наценка сети.`,
      `<p>Отпускная цена и цена на полке вписываются прямо в карточках. Отпускная цена — та же, что на вкладке «Продажи и цены»: меняете здесь — пересчитывается весь сценарий. Цена на полке нужна только этой вкладке: по ней видно, сколько накручивает сеть.</p><p>Цены тары — на вкладке «Бутылка и упаковка», сроки амортизации — внизу этой страницы.</p>`);
    const ctl = `<div class="row puctl"><div class="seg" role="group" aria-label="Период">${PUPER.map(x => `<button type="button" id="pu-per-${x[0]}" data-act="pu:per:${x[0]}" aria-pressed="${PU.per === x[0]}">${x[1]}</button>`).join('')}</div>
      <div class="seg" role="group" aria-label="Единицы">${PUVIEW.map(x => `<button type="button" id="pu-view-${x[0]}" data-act="pu:view:${x[0]}" aria-pressed="${view === x[0]}">${x[1]}</button>`).join('')}</div>
      <span class="tnote">${mLabel(u.a)} — ${mLabel(u.b)}, ${u.mix ? 'стекло и ПЭТ' : G ? 'стекло' : 'ПЭТ'}. Продано ${pcs(u.B)} ${plur(Math.round(u.B), 'бутылка', 'бутылки', 'бутылок')}</span></div>`;
    if (!(u.B > 0)) return head + ctl + `<div class="alert warn"><b>Продаж нет</b><span>В выбранном периоде ни одной бутылки не продано — раскладывать нечего. Выберите другой период.</span></div>`;
    // --- карточки форматов: ввод цен и главные числа
    const rrIn = k => { const v = +p[k] || 0; return `<span class="in"><input class="num" id="p-${k}" data-bind="p:${k}" data-fmt="int" inputmode="decimal" autocomplete="off" placeholder="не задана" value="${v ? esc(show(v, 'int')) : ''}"><span class="u">₽</span></span>`; };
    const rw = (a, b) => `<div><span>${a}</span><span>${b}</span></div>`, idx = Math.abs(u.ip - 1) > 5e-4;
    const cards = `<div class="pcards">` + fm.map(f => { const on = f.on, loss = f.profit < 0, cur = f.key === PU.sel;
      const note = !on ? ['', u.mix ? 'В этом периоде не продаётся. Расчёт условный' : 'Доля в продажах 0 %. Расчёт условный: если бы продавали'] : loss ? ['bad', 'Убыток ' + f1(-f.profit) + ' ₽ с каждой бутылки'] : f.profitPct < 0.05 ? ['bad', 'Почти не зарабатывает: запас ' + pc1(f.profitPct) + ' цены'] : f === best ? ['good', 'Самая прибыльная: запас ' + pc1(f.profitPct) + ' цены'] : ['', 'Запас ' + pc1(f.profitPct) + ' отпускной цены'];
      return `<article class="pcard${cur ? ' sel' : ''}${on ? '' : ' off'}"><header><b>${f.name}</b><span>${on ? pc0(f.share) + ' литров' + (u.mix ? (f.pet ? ' ПЭТ' : ' стекла') : '') : 'не продаётся'}</span></header>
        <div class="pcin"><label for="p-${f.pk}">Отпускная цена с НДС${bin(f.pk)}</label><label for="p-${f.rk}">Цена на полке (РРЦ)${rrIn(f.rk)}</label></div>
        ${idx ? `<p class="pcidx">За период, с индексацией: ${f1(f.price)} ₽${f.rrp > 0 ? ' и ' + f1(f.rrp) + ' ₽' : ''}</p>` : ''}
        <div class="pcrows">${rw('Себестоимость производства', mt(f.cogs, f))}${rw('Валовая маржа', mt(f.gross, f) + ' / ' + pc1(f.grossPct))}${rw('Наценка на себестоимость', mt(f.gross, f) + ' / ' + pc1(f.markup))}${rw('Полная себестоимость', mt(f.cost, f))}${rw('Наценка сети', f.rrp > 0 ? mt(f.retail, f) + ' / ' + pc1(f.retailPct) : '<span class="calc">цена на полке не задана</span>')}</div>
        <div class="pcnet"><span>Чистая прибыль</span><b class="${loss ? 'neg' : on ? 'pos' : ''}">${mt(f.profit, f)}</b></div>
        <p class="pcnote ${note[0]}">${note[1]}</p>
        <button type="button" class="lnk pcsel" id="pu-sel-${f.key}" data-act="pusel:${f.key}" aria-pressed="${cur}">${cur ? 'Разобрана по шагам ниже' : 'Разобрать по шагам'}</button></article>`; }).join('') + `</div>`;
    // --- сравнение форматов: полосы (в рублях) или столбцы одной высоты (в долях цены)
    const fixSame = f => f.staffP + f.staffO + f.rent + f.maint + f.dep, byPr = sold.slice().sort((x, y) => x.price - y.price), lo = u.mix ? byPr[0] : sold[0], hi = u.mix ? byPr[byPr.length - 1] : sold[sold.length - 1]; // при двух тарах сравниваем самую дешёвую бутылку с самой дорогой
    const insight = sold.length > 1 ? `Люди, аренда, обслуживание и амортизация делятся поровну на каждую бутылку — по ${f1(fixSame(lo))} ₽. У ${lo.name} это ${pc0(fixSame(lo) / lo.price)} отпускной цены, у ${hi.name} — ${pc0(fixSame(hi) / hi.price)}.` : `Люди, аренда, обслуживание и амортизация — ${f1(fixSame(fm[0]))} ₽ на каждую бутылку.`;
    const tip = (x, v, f) => `${x[0] === 'tax' ? taxName : x[1]}: ${f1(v)} ₽ на бутылку — ${pc1(f.price > 0 ? v / f.price : 0)} отпускной цены`;
    const legend = rev => { const a = PUSEG.map(x => `<span><i class="ps-${x[0]}"></i>${x[0] === 'tax' ? 'Налоги: ' + taxName : x[1]}</span>`); if (rev) a.reverse(); return a.join(''); };
    let chart;
    if (view === 'pct') {
      chart = `<div class="pvert"><div class="pcols">` + fm.map(f => { const g = seg(f), T = tot(f), on = f.on, loss = f.profit < 0;
        const sg = PUSEG.map(x => { const v = g[x[0]]; if (!(v > 0)) return ''; const h = v / T * 100, big = h >= 5 || (x[0] === 'profit' && h >= 3.8), pre = x[0] === 'tare' ? 'тара ' : x[0] === 'staff' ? 'ФОТ ' : x[0] === 'profit' && h >= 9 ? 'прибыль ' : '';
          return `<i class="ps-${x[0]}" style="height:${h.toFixed(3)}%" title="${esc(tip(x, v, f))}">${big ? (pre ? `<em>${pre}</em>` : '') + pc0(v / f.price) : ''}</i>`; }).join('');
        return `<div class="pcol${on ? '' : ' off'}"><span class="top">${f1(f.price)} ₽</span><div class="pcolbar" role="img" aria-label="${f.name}: доли статей в отпускной цене">${sg}</div><b>${f.name}</b><span class="sub ${!on ? '' : loss ? 'neg' : 'pos'}">${on ? (loss ? 'убыток ' : 'прибыль ') + f1(Math.abs(f.profit)) + ' ₽' : 'не продаётся'}</span></div>`; }).join('') +
        `</div><div class="legend pvleg">${legend(true)}</div></div>`;
    } else {
      const ext = f => Math.max(tot(f), f.profit >= 0 && f.rrp > f.price ? f.rrp : 0), scale = Math.max(1e-9, ...fm.map(f => M(ext(f), f)));
      chart = `<div class="legend pleg">${legend(false)}<span><i class="ps-net"></i>Наценка сети до цены на полке</span></div><div class="pbars${u.mix ? ' wide' : ''}">` + fm.map(f => { const g = seg(f), on = f.on, loss = f.profit < 0, net = !loss && f.rrp > f.price ? f.rrp - f.price : 0;
        const sg = PUSEG.map(x => { const v = g[x[0]]; if (!(v > 0)) return ''; const w = M(v, f) / scale * 100;
          return `<i class="ps-${x[0]}" style="width:${w.toFixed(3)}%" title="${esc(tip(x, v, f))}">${w >= 4.2 ? (x[0] === 'profit' && w >= 13 ? 'прибыль ' : '') + nf0.format(Math.round(M(v, f))) : ''}</i>`; }).join('');
        const nw = M(net, f) / scale * 100, nt = net > 0 ? `<i class="ps-net" style="width:${nw.toFixed(3)}%" title="Наценка сети: ${f1(net)} ₽ на бутылку — ${pc1(f.retailPct)} к отпускной цене">${nw >= 9 ? 'сеть ' + nf0.format(Math.round(M(net, f))) : ''}</i>` : '';
        return `<div class="pbrow${on ? '' : ' off'}"><b>${f.name}</b><div class="pbar" role="img" aria-label="${f.name}: статьи цены">${sg}${nt}</div><div class="pbend">отпускная <b>${mt(f.price, f)}</b><br>${loss ? `<span class="neg">убыток <b>${mt(-f.profit, f)}</b></span>` : f.rrp > 0 ? `на полке <b>${mt(f.rrp, f)}</b>` : 'цена на полке не задана'}</div></div>`; }).join('') + `</div>`;
    }
    // --- одна бутылка по шагам: от цены на полке до чистой прибыли
    const rows = []; let cur = 0;
    const T = (lab, v, cls, note) => { rows.push({ lab, v, a: Math.min(0, v), b: Math.max(0, v), cls: cls || 'ink', tot: true, note }); cur = v; };
    const D = (lab, v, cls) => { if (Math.abs(v) < 0.005) return; rows.push({ lab, v: -v, a: Math.min(cur, cur - v), b: Math.max(cur, cur - v), cls }); cur -= v; };
    { const f = sel; if (f.rrp > f.price) { T('Цена на полке', f.rrp); D('Наценка сети', f.retail, 'ps-net'); }
      T('Отпускная цена с НДС', f.price); D(u.osn ? 'НДС к уплате' : 'НДС', f.vat, 'ps-tax'); T('Выручка без НДС', f.net);
      D('Тара и упаковка', f.tare.total, 'ps-tare'); D('Вода и энергия', f.energy, 'ps-energy'); D('ФОТ производства', f.staffP, 'ps-staff'); D('Аренда и обслуживание', f.rent + f.maint, 'ps-rent'); D('Амортизация', f.dep, 'ps-dep');
      T('Валовая прибыль', f.gross, f.gross < 0 ? 'neg' : 'gross', pc1(f.grossPct) + ' выручки');
      D('Логистика и маркетинг', f.logist + f.returns + f.mkt, 'ps-sell'); D('ФОТ офиса', f.staffO, 'ps-staff'); D(u.osn ? 'Налог на прибыль' : 'Налог УСН', f.tax, 'ps-tax');
      T('Чистая прибыль', f.profit, f.profit < 0 ? 'neg' : 'ps-profit', pc1(f.profitPct) + ' отпускной цены'); }
    const wlo = Math.min(0, ...rows.map(r => r.a)), whi = Math.max(1e-9, ...rows.map(r => r.b)), X = v => (v - wlo) / (whi - wlo) * 100;
    const wf = `<div class="pwf">` + rows.map(r => `<div class="pwr${r.tot ? ' tot' : ''}"><span>${r.lab}</span><span class="t"><i class="${r.cls}" style="left:${X(r.a).toFixed(3)}%;width:${Math.max(0.5, X(r.b) - X(r.a)).toFixed(3)}%"></i>${r.note ? `<em style="left:calc(${X(r.b).toFixed(3)}% + 8px)">${r.note}</em>` : ''}</span><span class="v">${(r.v < 0 ? '−' : '') + f1(Math.abs(V(r.v, sel)))}</span></div>`).join('') + `</div>`;
    const wfLead = sel.rrp > sel.price ? `Из ${f1(sel.rrp)} ₽ на полке нам остаётся ${f1(sel.profit)} ₽.` : `Из ${f1(sel.price)} ₽ отпускной цены нам остаётся ${f1(sel.profit)} ₽. Впишите цену на полке — появится наценка сети.`;
    // --- тара подробно
    const fv = (x, f) => view === 'pct' ? f1(V(x, f)) : f2(V(x, f));
    const tr = (lab, fn, cls) => `<tr${cls ? ` class="${cls}"` : ''}><td>${lab}</td>${fm.map(f => `<td class="r${f.on ? '' : ' calc'}">${fn(f)}</td>`).join('')}</tr>`, th = fm.map(f => `<th class="r">${f.name}</th>`).join('');
    const tareT = `<div class="tbl"><table class="put"><thead><tr><th>Статья, ${un}</th>${th}</tr></thead><tbody>` +
      tr(u.mix ? 'Бутылка или преформа' : G ? 'Бутылка, стекло' : 'Бутылка: ПЭТ-преформа', f => fv(f.tare.bottle, f)) + tr('Пробка', f => fv(f.tare.cap, f)) + tr('Этикетка', f => fv(f.tare.label, f)) + tr('Код «Честного знака»', f => fv(f.tare.chz, f)) +
      tr('Плёнка и лоток', f => fv(f.tare.pack + f.tare.tray, f)) + tr('Паллета и стрейч-плёнка', f => fv(f.tare.pallet, f)) + `</tbody><tfoot>` + tr('Тара всего', f => fv(f.tare.total, f)) + tr('Доля в отпускной цене', f => pc0(f.price > 0 ? f.tare.total / f.price : 0), 'sub') + `</tfoot></table></div>`;
    const same = f => f.tare.cap + f.tare.label + f.tare.chz;
    const tareNote = sold.length > 1 && !u.mix ? `Пробка, этикетка и «Честный знак» стоят одинаково для любой бутылки — ${f1(same(lo))} ₽. У ${lo.name} это ${pc0(same(lo) / lo.price)} отпускной цены, у ${hi.name} — ${pc0(same(hi) / hi.price)}.` : '';
    // --- все статьи таблицей
    const line = (lab, fn, cls) => tr(lab, f => f1(V(fn(f), f)), cls);
    const full = !PU.tbl ? '' : `<div class="tbl"><table class="put"><thead><tr><th>Статья, ${un}</th>${th}</tr></thead><tbody>` +
      (fm.some(f => f.rrp > 0) ? tr('Цена на полке', f => f.rrp > 0 ? f1(V(f.rrp, f)) : '—') + tr('Наценка сети', f => f.rrp > 0 ? f1(V(f.retail, f)) : '—') : '') +
      line('Отпускная цена с НДС', f => f.price, 'sum') + line(u.osn ? 'НДС к уплате' : 'НДС', f => f.vat) + line('Выручка без НДС', f => f.net, 'sum') +
      line('Тара и упаковка', f => f.tare.total) + line('Вода и энергия', f => f.energy) + line('ФОТ производства', f => f.staffP) + line('Аренда', f => f.rent) + line('Обслуживание и прочие расходы', f => f.maint) + line('Амортизация', f => f.dep) +
      line('Себестоимость производства', f => f.cogs, 'sum') + line('Валовая прибыль', f => f.gross, 'sum') +
      line('Логистика и бонусы сетям', f => f.logist) + line('Возвраты и списания', f => f.returns) + line('Маркетинг', f => f.mkt) + line('ФОТ офиса', f => f.staffO) +
      line('Полная себестоимость', f => f.cost, 'sum') + line(u.osn ? 'Налог на прибыль' : 'Налог УСН', f => f.tax) + line('Чистая прибыль', f => f.profit, 'sum') +
      `</tbody><tfoot>` + tr('Продано за период, бутылок', f => f.on ? pcs(f.sold) : '—') + `</tfoot></table></div>`;
    // --- как посчитано
    const d = u.dep, Y = d.years, yr = n => n + ' ' + plur(n, 'год', 'года', 'лет');
    const depTxt = [[d.base.eq, 'оборудование', Y.eq], [d.base.rep, 'ремонт', Y.rep], [d.base.mold, 'пресс-формы', Y.mold]].filter(x => x[0] > 0).map(x => x[1] + ' ' + mln(x[0]) + ' на ' + yr(x[2])).join(', ');
    const notes = `<div class="notes"><p><b class="lead">Как делятся расходы.</b> Тара — по ценам каждой бутылки, с браком ${show(p.waste, 'pct')} %. Вода и энергия — по литрам. НДС, логистика, возвраты и маркетинг — по цене. Люди, аренда, обслуживание и амортизация — поровну на каждую проданную бутылку, сколько бы литров в ней ни было. Налог — по доле бутылки в прибыли.</p>
      <p><b class="lead">Амортизация.</b> Вложение делится на срок службы, начиная с первого месяца продаж. ${depTxt ? 'В расчёте: ' + depTxt + '.' : 'Вложений с амортизацией в сценарии нет.'}${d.base.none > 0 ? ' Разрешения, бренд, депозит и вход в сети (' + mln(d.base.none) + ') не амортизируются.' : ''} За период — ${mln(u.depSum)}. В деньгах сценария амортизации нет: там вложения учтены платежами, поэтому прибыль в «Резюме» больше.</p>
      <p><b class="lead">Проверка.</b> EBITDA за период по сценарию — ${mln(u.ebitdaModel)}; по раскладке на бутылки — ${mln(u.ebitdaUnit)}.${idx ? ' Цены в карточках вписываются в уровне цен на старте; в расчёте за период они уже с индексацией +' + f1((u.ip - 1) * 100) + ' %.' : ''}${u.osn ? ' В этом периоде общий режим налогов: НДС показан за вычетом входящего, вместо УСН — налог на прибыль.' : ''}</p></div>`;
    return head + ctl + cards + `
      <h3>Что входит в цену каждой бутылки</h3><p>${view === 'pct' ? 'Столбцы одной высоты: каждая бутылка — 100 % своей отпускной цены. ' : 'Длина полосы — ' + (view === 'l' ? 'цена литра воды в этой бутылке' : 'цена бутылки') + ': от тары до цены на полке. '}${insight}</p>${chart}
      <div class="pu2"><section><h3>Бутылка ${sel.name}: ${sel.rrp > sel.price ? 'путь от полки до нашей прибыли' : 'от отпускной цены до нашей прибыли'}</h3><p>${wfLead} Суммы — ${un}. Другую бутылку выбирают кнопкой в её карточке.</p>${wf}</section>
        <section><h3>Тара подробно</h3><p>С браком${Math.abs(u.F - 1) > 5e-4 ? ' и индексацией затрат' : ''}. Цены вписываются на вкладке <button type="button" class="lnk" data-act="tab:bottle">«Бутылка и упаковка»</button>.</p>${tareT}${tareNote ? `<p class="tnote2">${tareNote}</p>` : ''}</section></div>
      <div class="row"><button type="button" class="btn sm" id="pu-tbl" data-act="putbl" aria-expanded="${!!PU.tbl}">${PU.tbl ? 'Скрыть таблицу' : 'Все статьи таблицей'}</button></div>${full}
      <h3>Как посчитано</h3>${notes}${fields('unit')}`;
  }
  /* ---------- стресс-тест: обратный счёт от цены на полке — «Итог → Стресс-тест». Вводные лежат в сценарии (s.stress), на его деньги не влияют ---------- */
  let STC = { res: null, key: '' }; // пороги считаются один раз на набор вводных и сценарий
  const SXK = [30, 130]; // границы шкалы уровня цен, % от максимальных
  function stx() { const s = st.s, d = S.stressDefaults(s), o = s.stress || {}, nv = (v, dv) => v == null || v === '' || isNaN(+v) ? dv : +v;
    const r = { k: nv(o.k, 1) > 0 ? nv(o.k, 1) : 1, T: clamp(Math.round(nv(o.T, 36)), 6, N), rvat: d.rvat, mg: clamp(nv(o.mg, d.mg), 0, 0.9), mp: clamp(nv(o.mp, d.mp), 0, 0.9), gcap: nv(o.gcap, d.gcap), gb: {}, pf_kg: nv(o.pf_kg, d.pf_kg), pcap: nv(o.pcap, d.pcap), rr: {} };
    BT.forEach(b => { r.gb[b[0]] = nv(o.gb && o.gb[b[0]], d.gb[b[0]]); }); S.skus(s.p).forEach(z => { const v = o.rr ? +o.rr[z.id] : 0; r.rr[z.id] = v > 0 ? v : d.rr[z.id]; }); return r; }
  function stxSet(path, v) { const s = st.s, o = s.stress = s.stress || {}, a = path.split(':'); if (a.length === 2) (o[a[0]] = o[a[0]] || {})[a[1]] = v; else o[a[0]] = v; persist(); }
  function stxCalc(o) { const key = JSON.stringify([o.T, o.mg, o.mp, o.gcap, o.gb, o.pf_kg, o.pcap, o.rr]);
    if (STC.res !== res || STC.key !== key) STC = { res, key, lim: S.stressLimits(st.s, o), zero: S.stressZeroRR(st.s, o), grid: null, gridOn: !!STC.gridOn };
    return STC; }
  const sxP = v => trim(v * 100, 1) + ' %', sxR = v => nf0.format(Math.round(v)) + ' ₽', sx1 = v => nf1.format(Math.abs(v) < 0.05 ? 0 : v).replace('-', '−');
  const sxName = (z, mixed) => z.f[2].replace(' ', ' ') + (mixed ? (z.pet ? ' ПЭТ' : ' стекло') : '');
  /* всё, что меняется при движении шкалы: вывод, итоги, бутылки. Перерисовывается на каждом шаге, сама шкала остаётся на месте */
  function stxOut(o) {
    const s = st.s, C = stxCalc(o), lim = C.lim, cur = S.stress(s, o), k = cur.k, bk = res.k, P = S.unitPeriods(cur.res).y5, u = S.unit(cur.z, cur.res, P[0], P[1]), mixed = u.mix, T = lim.T;
    const fm = u.fm.filter(f => f.share > 0), pb = k.paybackM, room = lim.kT != null ? 1 - lim.kT / o.k : null;
    const verdict = pb && pb <= T ? ['good', `Окупается на ${ord(pb)} месяце, ${mLabel(pb)} — в пределах ${T} месяцев.`, lim.kT != null && room > 0.0005 ? `Запас: цены на полке можно опустить ещё на ${sxP(room)} — до ${sxP(lim.kT)} от максимальных.` : 'Запаса нет: это и есть порог.']
      : pb ? ['warn', `Окупается на ${ord(pb)} месяце, ${mLabel(pb)} — позже цели в ${T} ${plur(T, 'месяц', 'месяца', 'месяцев')}.`, lim.kT != null ? `Чтобы уложиться, нужны цены на полке не ниже ${sxP(lim.kT)} от максимальных.` : 'Уложиться в срок не получается ни при каких ценах.']
      : ['bad', 'За 5 лет вложения не возвращаются.', lim.k0 != null ? `Проект выходит в ноль при ценах на полке от ${sxP(lim.k0)} от максимальных${lim.kT != null ? ', окупается за ' + T + ' ' + plur(T, 'месяц', 'месяца', 'месяцев') + ' — от ' + sxP(lim.kT) : ''}.` : 'Проект не выходит в ноль ни при каких ценах.'];
    const was = t => `<small>в сценарии: ${t}</small>`, pbT = x => x.paybackM ? mLabel(x.paybackM) + ', ' + ord(x.paybackM).replace('-м', '-й') + ' месяц' : 'нет';
    const tiles = `<div class="sxt"><div><span>Окупаемость</span><b class="${pb && pb <= T ? 'pos' : 'neg'}">${pb ? ord(pb).replace('-м', '-й') + ' месяц' : 'нет'}</b>${pb ? `<em>${mLabel(pb)}</em>` : ''}${was(pbT(bk))}</div>
      <div><span>Вносит инвестор</span><b>${mln(k.invest)}</b>${was(mln(bk.invest))}</div>
      <div><span>Прибыль за 5 лет</span><b class="${k.profitTotal < 0 ? 'neg' : ''}">${mln(k.profitTotal)}</b>${was(mln(bk.profitTotal))}</div>
      <div><span>Деньги к концу 5 лет</span><b class="${k.cumEnd < 0 ? 'neg' : ''}">${mln(k.cumEnd)}</b>${was(mln(bk.cumEnd))}</div></div>`;
    // по бутылкам: цена на полке на этом уровне → наша цена → себестоимость и прибыль (пятый год)
    const rows = fm.map(f => { const mg = f.mat === 'g' ? o.mg : o.mp, shelf = f.rrp, exv = shelf / (1 + o.rvat), ch = exv * mg, own = exv - ch, cost = own - f.tax - f.profit; return { f, mg, shelf, rv: shelf - exv, ch, own, cost, tax: f.tax, profit: f.profit, name: f.name.replace(' ', ' ') + (mixed ? (f.pet ? ' ПЭТ' : ' стекло') : '') }; });
    const scale = Math.max(1e-9, ...fm.map(f => (+o.rr[f.key] || 0) * u.ipR * SXK[1] / 100)), W = v => (Math.max(0, v) / scale * 100).toFixed(3);
    const bar = r => { const loss = r.profit < 0, cost = loss ? Math.max(0, r.own - r.tax) : r.cost, seg = (cls, v, t, lab) => v > 0 ? `<i class="${cls}" style="width:${W(v)}%" title="${esc(t + ': ' + sx1(v) + ' ₽')}">${+W(v) >= 5.5 ? lab + nf0.format(Math.round(v)) : ''}</i>` : '';
      return `<div class="pbrow"><b>${r.name}</b><div class="pbar" role="img" aria-label="${esc(r.name)}: от полки до нашей прибыли">${seg('ps-rent', cost, 'Полная себестоимость', '')}${seg('ps-tax', r.tax, 'Наш налог', '')}${seg('ps-profit', loss ? 0 : r.profit, 'Наша прибыль', +W(r.profit) >= 13 ? 'прибыль ' : '')}${seg('ps-net', r.ch, 'Маржа канала', +W(r.ch) >= 11 ? 'канал ' : '')}${seg('ps-dep', r.rv, 'НДС розницы', '')}</div>
        <div class="pbend">на полке <b>${sx1(r.shelf)} ₽</b><br>${loss ? `<span class="neg">убыток <b>${sx1(-r.profit)} ₽</b></span>` : `нам <b>${sx1(r.profit)} ₽</b>`}</div></div>`; };
    const tbl = `<div class="tbl"><table class="put sxtb"><thead><tr><th>Бутылка</th><th class="r">Цена на полке</th><th class="r">Наша цена без НДС</th><th class="r">Полная себестоимость</th><th class="r">Налог</th><th class="r">Чистая прибыль</th><th class="r">Доля нашей цены</th></tr></thead><tbody>` +
      rows.map(r => `<tr><td><b>${r.name}</b></td><td class="r">${sx1(r.shelf)}</td><td class="r">${sx1(r.own)}</td><td class="r calc">${sx1(r.cost)}</td><td class="r calc">${sx1(r.tax)}</td><td class="r ${r.profit < 0 ? 'neg' : 'pos'}"><b>${sx1(r.profit)}</b></td><td class="r calc">${r.own > 0 ? sxP(r.profit / r.own) : '—'}</td></tr>`).join('') + `</tbody></table></div>`;
    return `<div class="alert sxv ${verdict[0]}"><b>${verdict[1]}</b><span>${verdict[2]}</span></div>${tiles}
      <h3>Что остаётся нам с каждой бутылки</h3><p>Рубли на бутылку за пятый год, ${mLabel(P[0])} — ${mLabel(P[1])}${Math.abs(u.ipR - 1) > 5e-4 ? ', с индексацией цен +' + trim((u.ipR - 1) * 100, 1) + ' %' : ''}. Длина полосы — цена на полке; шкала у полос общая и не меняется, поэтому видно, как они сжимаются.</p>
      <div class="legend pleg"><span><i class="ps-rent"></i>Полная себестоимость</span><span><i class="ps-tax"></i>Наш налог</span><span><i class="ps-profit"></i>Наша прибыль</span><span><i class="ps-net"></i>Маржа канала</span><span><i class="ps-dep"></i>НДС розницы ${Math.round(o.rvat * 100)} %</span></div>
      <div class="pbars wide">${rows.map(bar).join('')}</div>${tbl}`;
  }
  function stressPanel() {
    const s = st.s, p = s.p, o = stx(), C = stxCalc(o), lim = C.lim, T = lim.T, SK = S.skus(p).filter(z => +p[z.sk] > 0), mixed = S.mixOn(p), hasG = SK.some(z => z.mat === 'g'), hasP = SK.some(z => z.mat === 'p');
    const inp = (id, key, v, fmt, un) => `<span class="in"><input class="num" id="${id}" data-stx="${key}" data-fmt="${fmt}" inputmode="decimal" autocomplete="off" value="${esc(show(v, fmt))}">${un ? `<span class="u">${un}</span>` : ''}</span>`;
    const rng = (id, key, v, lab) => `<div class="fr sxr"><label for="${id}">${lab}<small>Сеть, дистрибьютор и бонусы вместе — доля цены на полке без НДС розницы</small></label><div class="sxrg"><input type="range" id="${id}" data-stx="${key}" min="0" max="80" step="1" value="${Math.round(v * 100)}"><output id="${id}-lab" for="${id}">${Math.round(v * 100)} %</output></div></div>`;
    const kPos = v => clamp((v * 100 - SXK[0]) / (SXK[1] - SXK[0]) * 100, 0, 100), kPct = Math.round(o.k * 1000) / 10;
    const mark = (v, cls, t) => { if (v == null) return ''; const ps = kPos(v), out = v * 100 < SXK[0] ? ' — левее шкалы' : v * 100 > SXK[1] ? ' — правее шкалы' : ''; return `<span class="sxm ${cls} ${ps < 22 ? 'l' : ps > 78 ? 'r' : 'c'}" style="left:${ps.toFixed(2)}%"><i></i><em>${t}: ${sxP(v)}${out}</em></span>`; };
    const head = `<h3>Стресс-тест: от цены на полке к окупаемости</h3>` + intro(`Задайте максимальную цену на полке, маржу канала и цену тары — и двигайте шкалу цен. Весь сценарий пересчитывается на каждом шаге.`,
      `<p>Счёт идёт в обратную сторону: из цены на полке вычитается НДС розницы и маржа канала — остаётся наша цена без НДС. С этой ценой и с ценами тары из стресс-теста заново считается весь сценарий: объёмы, налоги, закупки, взносы инвестора.</p><p>Объём продаж от цены не зависит: план в литрах остаётся прежним. Сценарий стресс-тест не меняет — это отдельный расчёт поверх него.</p>`);
    const bottles = `<div class="tbl"><table class="put sxin"><thead><tr><th>Бутылка</th><th class="r">Цена на полке, максимум</th><th class="r">Цена ${hasP && !hasG ? 'преформы' : 'бутылки'}</th><th class="r">На уровне «${T} мес.»</th><th class="r">Проект в ноль за 5 лет</th><th class="r">Бутылка в ноль</th></tr></thead><tbody>` +
      SK.map(z => { const rr = o.rr[z.id], zr = C.zero[z.id]; return `<tr><td><b>${sxName(z, mixed)}</b></td><td class="n">${inp('sx-rr-' + z.id, 'rr:' + z.id, rr, 'int', '₽')}</td><td class="n">${z.mat === 'g' ? inp('sx-gb-' + z.f[0], 'gb:' + z.f[0], o.gb[z.f[0]], 'dec1', '₽') : `<span class="calc">${sx1((+p['w' + z.f[0]] || 0) / 1000 * o.pf_kg)} ₽</span>`}</td>
        <td class="r">${lim.kT != null ? sxR(rr * lim.kT) : '—'}</td><td class="r calc">${lim.k0 != null ? sxR(rr * lim.k0) : '—'}</td><td class="r calc">${zr != null ? sxR(zr) : '—'}</td></tr>`; }).join('') + `</tbody></table></div>
      <p class="tnote2">Три правых столбца — минимальные цены на полке. «На уровне ${T} мес.» и «Проект в ноль» — все цены снижены в одной пропорции, пока кейс окупается за ${T} ${plur(T, 'месяц', 'месяца', 'месяцев')} или хотя бы возвращает вложения за 5 лет. «Бутылка в ноль» — цена, при которой сама эта бутылка перестаёт приносить прибыль при полной себестоимости (пятый год, остальные цены на максимуме).</p>`;
    const common = `<div class="grps"><section class="grp"><h4>Канал продаж</h4>${hasG ? rng('sx-mg', 'mg', o.mg, mixed ? 'Маржа канала, стекло' : 'Маржа канала') : ''}${hasP ? rng('sx-mp', 'mp', o.mp, mixed ? 'Маржа канала, ПЭТ' : 'Маржа канала') : ''}
        <div class="fr"><label for="sx-T">Кейс должен окупиться за<small>Считается от старта проекта, как на табло</small></label><div class="in">${inp('sx-T', 'T', o.T, 'int', 'мес')}</div></div></section>
      <section class="grp"><h4>Тара в стресс-тесте</h4>${hasG ? `<div class="fr"><label for="sx-gcap">Крышка для стекла<small>В сценарии сейчас ${sx1(+p.gcap || 0)} ₽</small></label><div class="in">${inp('sx-gcap', 'gcap', o.gcap, 'dec1', '₽')}</div></div>` : ''}
        ${hasP ? `<div class="fr"><label for="sx-pf">ПЭТ-преформа<small>В сценарии сейчас ${nf0.format(p.pf_kg)} ₽ за кг</small></label><div class="in">${inp('sx-pf', 'pf_kg', o.pf_kg, 'int', '₽/кг')}</div></div><div class="fr"><label for="sx-pcap">Крышка ПЭТ</label><div class="in">${inp('sx-pcap', 'pcap', o.pcap, 'dec2', '₽')}</div></div>` : ''}
        ${hasG ? `<p class="tnote2">Цены стеклянных бутылок — в таблице выше. В сценарии сейчас: ${SK.filter(z => z.mat === 'g').map(z => sxName(z, false) + ' — ' + sx1(+p['gb' + z.f[0]] || 0) + ' ₽').join(', ')}.</p>` : ''}</section></div>`;
    const slider = `<section class="sxk"><div class="sxkh"><label for="stx-k">Цены на полке: <b id="stx-klab">${trim(kPct, 1)} %</b> от максимальных</label><span class="row"><button type="button" class="btn sm" id="sx-toT" data-act="sxk:T"${lim.kT == null ? ' disabled' : ''}>На порог ${T} мес.</button><button type="button" class="btn sm" id="sx-to100" data-act="sxk:1">100 %</button></span></div>
      <div class="sxtrack"><input type="range" id="stx-k" data-stx="k" min="${SXK[0]}" max="${SXK[1]}" step="0.5" value="${kPct}" aria-describedby="stx-marks"><div class="sxmarks" id="stx-marks">${mark(lim.k0, 'zero', 'в ноль за 5 лет')}${mark(lim.kT, 'pay', 'окупаемость за ' + T + ' мес.')}</div></div>
      <div class="sxscale"><span>${SXK[0]} %</span><span>цены ниже</span><span>100 % — максимум</span><span>${SXK[1]} %</span></div></section>`;
    // таблица «уровень цен × маржа канала → месяц окупаемости»
    let grid = '';
    if (C.gridOn) { const LV = [50, 60, 70, 80, 90, 100, 110], MG = [25, 30, 35, 40, 45, 50, 55, 60], mk = hasG ? 'mg' : 'mp';
      if (!C.grid) C.grid = MG.map(g => LV.map(l => { const o2 = Object.assign({}, o); o2[mk] = g / 100; return S.stress(s, o2, l / 100).k.paybackM; }));
      grid = `<div class="tbl"><table class="put sxg"><thead><tr><th>Маржа канала${mixed ? ', стекло' : ''} ↓ · цены на полке →</th>${LV.map(l => `<th class="r">${l} %</th>`).join('')}</tr></thead><tbody>` +
        MG.map((g, i) => `<tr><td>${g} %</td>${LV.map((l, j) => { const v = C.grid[i][j]; return `<td class="r ${v && v <= T ? 'g1' : v ? 'g2' : 'g3'}">${v ? v : 'нет'}</td>`; }).join('')}</tr>`).join('') + `</tbody></table></div>
        <p class="tnote2">В ячейке — номер месяца окупаемости от старта проекта. Зелёное — не позже ${T}-го месяца, жёлтое — позже, красное — за 5 лет не окупается.${mixed ? ' Маржа канала ПЭТ остаётся ' + Math.round(o.mp * 100) + ' %.' : ''}</p>`; }
    const lastRate = S.stress(s, o).res.m.vat_rate[N - 1];
    const notes = `<div class="notes"><p><b class="lead">Обратный счёт.</b> Наша цена без НДС = цена на полке ÷ ${trim(1 + o.rvat, 2)} × (1 − маржа канала). НДС розницы ${Math.round(o.rvat * 100)} % платит магазин. Наш НДС ложится сверху нашей цены по ставке месяца — 0, 5, 7 или 22 % — и для канала это вычет, поэтому в цепочке его нет.</p>
      <p><b class="lead">Что пересчитывается.</b> Весь сценарий: выручка, налоги и их пороги, закупки тары, взносы инвестора. Цены тары берутся из стресс-теста, всё остальное — из сценария. План продаж в литрах не меняется.</p>
      <p><b class="lead">Откуда цены по умолчанию.</b> Цена на полке, пока вы её не вписали, взята такой, чтобы наша цена получилась как в сценарии. Стеклянные бутылки ${S.FMT.map(f => S.SGB[f[0]]).join(' / ')} ₽, крышка 7 ₽; маржа канала 45 % для стекла и 35 % для ПЭТ — предположение, впишите свои.</p></div>`;
    return head + `<h3>Вводные</h3>` + bottles + common + slider + `<div id="stx-out">${stxOut(o)}</div>
      <div class="row"><button type="button" class="btn sm" id="sx-grid" data-act="sxgrid" aria-expanded="${!!C.gridOn}">${C.gridOn ? 'Скрыть таблицу' : 'Таблица: цены × маржа канала'}</button><button type="button" class="btn sm" id="sx-apply" data-act="sxapply">Перенести в сценарий</button><button type="button" class="btn sm" id="sx-reset" data-act="sxreset"${s.stress ? '' : ' disabled'}>Сбросить вводные</button></div>
      <p class="tnote2">«Перенести в сценарий» записывает в сценарий цены тары, цены на полке на выбранном уровне и отпускные цены с НДС ${sxP(lastRate)} — по ставке последнего месяца расчёта. Сценарий держит постоянной цену с НДС, а стресс-тест — цену без НДС, поэтому в месяцы, когда наш НДС ниже, сценарий получает с бутылки больше и окупится раньше, чем показано здесь. Ход можно отменить.</p>${grid}
      <h3>Как посчитано</h3>${notes}`;
  }
  function panel() {
    buildDiff();
    const s = st.s, p = s.p, m = res.m, k = res.k, t = st.tab, ic = i => S.idxC(p, i), c = k.cost, last = N - 1;
    if (t === 'summary') return summaryPanel();
    if (t === 'charts') return chartsPanel();
    if (t === 'price') return pricePanel();
    if (t === 'stress') return stressPanel();
    if (t === 'people') {
      const cost = e => { let x = 0; for (let i = e.from; i <= e.to; i++) x += e.salary * p.tax_k * ic(i); return x; };
      const fot = g => s.staff.filter(e => e.group === g).reduce((a, e) => a + e.salary, 0);
      return intro(`Каждый человек — полоска на ленте. Оклад до налогов, взносы считаются сверху.`, `<p>Взносы добавляются коэффициентом ${show(p.tax_k, 'dec2')} (вкладка «Расходы»). Список — пример: ФОТ разложен по ролям из вашего плана, поправьте оклады под себя. Название должности меняется щелчком по нему.</p>`) + `
      <div class="tbl"><table><thead><tr><th>Должность</th><th>Группа</th><th class="r">Оклад, ₽/мес</th><th>Работает с</th><th>по</th><th class="r">Стоит за период</th><th></th></tr></thead><tbody>` +
        s.staff.map(e => `<tr><td class="name">${wrapM('staff:' + e.id + ':name', 'txt', `<input class="ttl" aria-label="Должность" id="st-${e.id}-name" data-bind="staff:${e.id}:name" value="${esc(e.name)}" title="${esc(e.name)}" maxlength="60">`)}</td><td class="mo">${wrapM('staff:' + e.id + ':group', 'group', `<select id="st-${e.id}-group" data-bind="staff:${e.id}:group" data-fmt="group"><option value="office"${e.group === 'office' ? ' selected' : ''}>Офис</option><option value="prod"${e.group === 'prod' ? ' selected' : ''}>Производство</option></select>`)}</td><td class="n">${num('st-' + e.id + '-salary', 'staff:' + e.id + ':salary', e.salary, 'money')}</td><td class="mo">${monthSel('st-' + e.id + '-from', 'staff:' + e.id + ':from', e.from)}</td><td class="mo">${monthSel('st-' + e.id + '-to', 'staff:' + e.id + ':to', e.to)}</td><td class="r calc">${short(cost(e))} ₽</td><td><button class="x" data-act="del:staff:${e.id}" aria-label="Удалить ${esc(e.name)}">×</button></td></tr>`).join('') +
        `</tbody><tfoot><tr><td>Всего ${s.staff.length} чел.</td><td></td><td class="r">${rub(fot('office') + fot('prod'))}</td><td colspan="2">офис ${short(fot('office'))}, производство ${short(fot('prod'))}</td><td class="r">${mln(k.fotTotal)}</td><td></td></tr></tfoot></table></div>
      <div class="row"><button class="btn" data-act="add:staff">＋ Добавить человека</button>${removedChip('staff')}</div>`;
    }
    if (t === 'capex') {
      const startCost = s.utypes.reduce((a, x) => a + x.start * x.price, 0), amt = x => x.auto ? startCost * 0.5 : (+x.amount || 0);
      const cats = capCats(s), autoOff = x => !!x.auto && amt(x) === 0, rowsOf = cat => s.capex.filter(x => (x.cat || 'Прочее') === cat && !autoOff(x)), used = cats, hidAuto = s.capex.filter(autoOff).length;
      const diffN = x => ['name', 'amount', 'month', 'day', 'reserve', 'cat'].filter(f => markFor('capex:' + x.id + ':' + f, 'txt')).length;
      const line = x => `<tr class="sub${reveal === 'cxall' || reveal === 'cx:' + (x.cat || 'Прочее') ? ' rv' : ''}"><td class="name"><div class="nm"><button type="button" class="grip" id="gr-${x.id}" data-grip="${x.id}" title="Перетащите, чтобы поменять порядок строк в разделе. С клавиатуры — стрелки вверх и вниз" aria-label="Переместить строку «${esc(x.name)}»"><svg width="10" height="16" viewBox="0 0 10 16" aria-hidden="true"><g fill="currentColor"><circle cx="2.5" cy="3" r="1.4"/><circle cx="7.5" cy="3" r="1.4"/><circle cx="2.5" cy="8" r="1.4"/><circle cx="7.5" cy="8" r="1.4"/><circle cx="2.5" cy="13" r="1.4"/><circle cx="7.5" cy="13" r="1.4"/></g></svg></button>${wrapM('capex:' + x.id + ':name', 'txt', `<input class="ttl" id="cx-${x.id}-name" data-bind="capex:${x.id}:name" value="${esc(x.name)}" title="${esc(x.name)}" maxlength="110" aria-label="Название статьи">`)}</div></td><td class="n">${x.auto ? `<span class="calc" title="Считается: штук на старте × цена типа × 50 % (вкладка «Установки и линия»). Пилотные установки сюда не входят — их стоимость вносится строками ниже">${nf0.format(amt(x))}</span>` : num('cx-' + x.id + '-amount', 'capex:' + x.id + ':amount', x.amount, 'money')}</td><td class="mo">${monthSel('cx-' + x.id + '-month', 'capex:' + x.id + ':month', x.month)}</td><td class="n day">${num('cx-' + x.id + '-day', 'capex:' + x.id + ':day', x.day || 10, 'int')}</td><td>${wrapM('capex:' + x.id + ':reserve', 'bool', `<input type="checkbox" id="cx-${x.id}-reserve" data-bind="capex:${x.id}:reserve" data-fmt="bool"${x.reserve ? ' checked' : ''} aria-label="Добавить резерв на непредвиденное">`)}</td>` +
        `<td class="act">${wrapM('capex:' + x.id + ':cat', 'txt', `<span class="rowmenu" title="Перенести в другой раздел"><select id="cx-${x.id}-cat" data-bind="capex:${x.id}:cat" data-fmt="txt" aria-label="Перенести строку в другой раздел"><optgroup label="Перенести в раздел">${cats.map(z => `<option${z === (x.cat || 'Прочее') ? ' selected' : ''}>${esc(z)}</option>`).join('')}</optgroup></select></span>`)}${x.auto ? '' : `<button class="x" data-act="del:capex:${x.id}" aria-label="Удалить строку" title="Удалить строку">×</button>`}</td></tr>`;
      return intro('Каждая строка — отдельный платёж. Щёлкните по разделу, чтобы раскрыть его; «＋» добавляет в него строку.',
        `<p>Сумма, месяц и день оплаты задаются в строке; название меняется щелчком по нему. Столбики с кружком на дорожке «Крупные платежи» можно перетаскивать по месяцам. Строки с нулём — заготовки: впишите сумму, когда узнаете цену. Кнопка «⋯» в строке переносит её в другой раздел, а «шашечки» слева от названия меняют строки местами внутри раздела.</p>
        <p><b>Что такое «Резерв».</b> Галочка значит: к этой строке добавить ${show(p.contingency, 'pct')} % сверху на непредвиденное — подорожание, доставку, монтаж, курс. Строка 1 000 000 ₽ с галочкой обойдётся в ${nf0.format(1e6 * (1 + p.contingency))} ₽. Снимайте галочку там, где сумма твёрдая и удорожания не будет: депозит, договор с фиксированной ценой. Сам процент меняется во вкладке «Расходы».</p>`) +
        `<div class="tbl"><table class="cx"><thead><tr><th>Статья</th><th class="r">Сумма, ₽</th><th>Месяц оплаты</th><th class="r">День</th><th title="Добавить к строке резерв на непредвиденное">Резерв ${show(p.contingency, 'pct')} %</th><th></th></tr></thead>` +
        used.map(cat => { const rows = rowsOf(cat), open = cxOpen.has(cat), nd = MARKS ? rows.reduce((a, x) => a + diffN(x), 0) : 0;
          return `<tbody><tr class="cat" data-act="cx:${cats.indexOf(cat)}"><td><button type="button" class="catbtn" aria-expanded="${open}"><span class="chev">${open ? '▾' : '▸'}</span>${esc(cat)}</button><span class="catn">${rows.length} ${plur(rows.length, 'строка', 'строки', 'строк')}</span>${nd ? `<span class="dmc" title="Отличий от 150+50 в разделе: ${nd}. Раскройте раздел, чтобы увидеть их и вернуть">${nd}</span>` : ''}<button type="button" class="addin" data-act="add:capex:${cats.indexOf(cat)}" title="Добавить строку в раздел «${esc(cat)}»" aria-label="Добавить строку в раздел «${esc(cat)}»">＋</button></td><td class="r">${rub(rows.reduce((a, x) => a + amt(x), 0))}</td><td colspan="4"></td></tr>` + (open ? rows.map(line).join('') : '') + '</tbody>'; }).join('') +
        `<tfoot><tr><td>Итого по списку</td><td class="r">${rub(s.capex.reduce((a, x) => a + amt(x), 0))}</td><td colspan="4">с резервом и докупкой установок: ${mln(k.capexTotal)}</td></tr></tfoot></table></div>
      ${hidAuto ? `<p class="tnote2">Скрыто ${hidAuto} ${plur(hidAuto, 'автоматическая строка', 'автоматические строки', 'автоматических строк')} «Установки очистки на старте»: установок с ценой на старте нет, платить по ним нечего. Они вернутся сами, если на вкладке «Установки и линия» поставить на старт тип с ценой.</p>` : ''}
      <div class="row"><button class="btn" data-act="add:capex">＋ Строка в «Прочее»</button><button class="btn" data-act="cxall">${used.every(cat => cxOpen.has(cat)) ? 'Свернуть все разделы' : 'Раскрыть все разделы'}</button>${removedChip('capex')}</div>`;
    }
    if (t === 'units') {
      const bought = id => s.batches.reduce((a, b) => a + (b.type === id ? b.qty : 0), 0);
      const UC = 'Установки очистки', det = s.capex.filter(z => (z.cat || 'Прочее') === UC && !z.auto), detSum = det.reduce((a, z) => a + (+z.amount || 0), 0), pil = s.utypes.filter(z => z.pilot), pilN = pil.reduce((a, z) => a + (+z.start || 0), 0);
      const goCx = `<button type="button" class="lnk" data-act="gocx">открыть раздел</button>`;
      return intro(`Типы установок: литры в сутки, цена и штук на старте. Докупка — партиями.`, `<p>Для партии задаются тип, количество и месяц запуска. Кружки «+N» на дорожке «Очистка воды» можно тянуть по месяцам.</p><p><b>Пилотные установки</b> собираются по этапам. Их стоимость вносится детальными строками в раздел «Установки очистки» во «Вложениях», а здесь задаётся только сколько их и сколько литров в сутки даёт одна. В автоматические строки «Установки очистки на старте» пилотные не входят, поэтому деньги не считаются дважды.</p>`) + `
      <h3>Типы установок</h3>
      <div class="tbl"><table class="fit"><thead><tr><th>Тип</th><th class="r">Литров в сутки с одной</th><th class="r">Цена одной, ₽</th><th class="r">На старте, шт</th><th class="r">Докуплено</th><th class="r">Всего к ${ENDL}</th><th class="r">Дают в сутки</th></tr></thead><tbody>` +
        s.utypes.map(u => `<tr><td class="name">${wrapM('ut:' + u.id + ':name', 'txt', `<input class="ttl" aria-label="Название типа" id="ut-${u.id}-name" data-bind="ut:${u.id}:name" value="${esc(u.name)}" maxlength="30">`)}</td><td class="n">${num('ut-' + u.id + '-l', 'ut:' + u.id + ':l', u.l, 'int')}</td><td class="n">${u.pilot ? `<span class="calc" title="Стоимость пилотных установок — детальные строки раздела «Установки очистки» во «Вложениях»">строками во «Вложениях»</span>` : num('ut-' + u.id + '-price', 'ut:' + u.id + ':price', u.price, 'money')}</td><td class="n">${num('ut-' + u.id + '-start', 'ut:' + u.id + ':start', u.start, 'int')}</td><td class="r calc">${u.pilot ? '—' : bought(u.id)}</td><td class="r calc">${u.start + bought(u.id)}</td><td class="r calc">${pcs((u.start + bought(u.id)) * u.l)} л</td></tr>`).join('') +
        `</tbody><tfoot><tr><td>Всего</td><td></td><td></td><td class="r">${s.utypes.reduce((a, u) => a + u.start, 0)}</td><td class="r">${s.batches.reduce((a, b) => a + b.qty, 0)}</td><td class="r">${s.utypes.reduce((a, u) => a + u.start + bought(u.id), 0)}</td><td class="r">${pcs(m.startL[last] + m.newL[last])} л</td></tr></tfoot></table></div>` +
      (pilN > 0 && detSum <= 0 ? `<div class="alert warn"><b>Пилотные установки</b><span>Заведено ${pilN} шт. ${det.length ? `Детальные строки в разделе «Установки очистки» есть (${det.length}), но суммы в них нулевые — впишите суммы, иначе стоимость пилотных в расчёт не попадает.` : 'Детальных строк в разделе «Установки очистки» во «Вложениях» пока нет — их стоимость сейчас в расчёт не попадает.'} ${goCx}</span></div>` : '') + `
      <p class="tnote2">Пилотные собираются по этапам: их стоимость — детальные строки раздела «Установки очистки» во «Вложениях»${det.length ? ` (сейчас ${det.length} ${plur(det.length, 'строка', 'строки', 'строк')} на ${rub(detSum)}${pilN > 0 && detSum > 0 ? ', это ' + rub(detSum / pilN) + ' на одну пилотную установку' : ''})` : ' (детальных строк пока нет)'}. Автоматические строки «на старте» считают только типы с ценой: ${s.utypes.filter(z => !z.pilot).map(z => z.start + ' × ' + esc(z.name)).join(' и ')} = ${rub(s.utypes.reduce((a, z) => a + z.start * z.price, 0))}. ${goCx}</p>
      <h3>Партии докупки</h3><p>Новая мощность сама себя не продаёт: после добавления партии поднимите план продаж кнопкой в строке.</p>
      <div class="tbl"><table class="fit"><thead><tr><th>Тип</th><th class="r">Штук</th><th>Месяц запуска</th><th class="r">Дают в сутки</th><th class="r">Сумма</th><th></th><th></th></tr></thead><tbody>` +
        (s.batches.length ? s.batches.map(b => { const u = tOf(s, b.type); return `<tr><td class="mo">${wrapM('batch:' + b.id + ':type', 'txt', `<select id="bt-${b.id}-type" data-bind="batch:${b.id}:type" data-fmt="txt">${s.utypes.filter(z => !z.pilot || z.id === b.type).map(z => `<option value="${z.id}"${z.id === b.type ? ' selected' : ''}>${esc(z.name)}</option>`).join('')}</select>`)}</td><td class="n">${num('bt-' + b.id + '-qty', 'batch:' + b.id + ':qty', b.qty, 'int')}</td><td class="mo">${monthSel('bt-' + b.id + '-month', 'batch:' + b.id + ':month', b.month)}</td><td class="r calc">${pcs(b.qty * u.l)} л</td><td class="r calc">${short(b.qty * u.price)} ₽</td><td><button class="btn sm" data-act="plancap:${b.id}">Поднять план продаж до мощности</button></td><td><button class="x" data-act="del:batch:${b.id}" aria-label="Удалить партию">×</button></td></tr>`; }).join('') : '<tr><td colspan="7" class="calc">Партий докупки пока нет.</td></tr>') +
        `</tbody></table></div><div class="row">${s.utypes.filter(z => !z.pilot).map(u => `<button class="btn" data-act="add:batch:${u.id}">＋ Партия ${esc(u.name)}</button>`).join('')}</div><div class="kvs"><span class="kv">Мощность в ${ENDL}<b>${pcs(m.cap_l[last])}</b><em>л/мес</em></span><span class="kv">План продаж<b>${pcs(m.plan_l[last])}</b><em>л/мес</em></span><span class="kv">Линия вытянет<b>${pcs(k.lineCapB)}</b><em>бут./мес</em></span></div>
      ${fields('prod')}`;
    }
    if (t === 'sales') {
      const V = tv(), c = V.c, plan = s.plan.slice().sort((a, b) => a.month - b.month), sh = byF(p, V.sh), pr = byF(p, V.pk), sold = BT.map(b => m[V.b + b[0]]), sum = sumA;
      const revT = i => sold[i].reduce((a, x, q) => a + x * pr[i] * S.idxP(p, q + 1), 0), revAll = V.mix ? sumA(m.rev) : sumA(BT.map((b, i) => revT(i))), shSum = sumA(sh);
      const palOf = (lit, i) => c.pal[i].bottles ? lit * sh[i] / BT[i][2] / c.pal[i].bottles : 0;
      const cards = `<h3>Форматы бутылки${V.mix ? ' — ' + V.nm : ''}: доля, цена и что это даёт</h3>
      <div class="bcards">` + BT.map((b, i) => `<article class="bcard"><div class="bpic"><div class="cols2">${colSvg([[sh[i], 'var(--water)', 'Доля литров', Math.round(sh[i] * 100) + ' %']], 120, 'литры')}${colSvg([[revAll ? revT(i) / revAll : 0, 'var(--brand)', 'Доля выручки', (revAll ? Math.round(revT(i) / revAll * 100) : 0) + ' %']], 120, 'выручка')}</div><b>${b[1]}</b>${sh[i] > 0 ? '' : notSold}</div><div class="brows">
          ${brow(V.mix ? 'Доля литров в ' + (V.pet ? 'ПЭТ' : 'стекле') : 'Доля литров', bin(V.sh + b[0]))}${brow('Цена продажи с завода, с НДС', bin(V.pk + b[0]))}
          <div class="bres"><h5>Результат</h5>${brow('В ' + ENDL + ': бутылок', pcs(sold[i][last]))}${brow('В ' + ENDL + ': паллет', nf1.format(palOf(V.soldL[last], i)))}
          ${brow('За 5 лет: бутылок', pcs(sum(sold[i])))}${brow('За 5 лет: выручка', mln(revT(i)))}${brow('Доля в выручке', (revAll ? Math.round(revT(i) / revAll * 100) : 0) + ' %')}</div></div></article>`).join('') + `</div>
      <p class="${Math.abs(shSum - 1) < 1e-4 ? '' : 'bad'}">Сумма долей: ${show(shSum, 'pct')} %${Math.abs(shSum - 1) < 1e-4 ? '.' : ' — должно быть 100 %.'} Формат с долей 0 % не продаётся: бутылок, материалов и паллет по нему в расчёте нет. Столбики: доля бутылки в литрах и в выручке. Цена за литр: ${BT.map((b, i) => b[1] + ' — ' + Math.round(pr[i] / b[2]) + ' ₽').join(', ')}.</p>`;
      /* план продаж один; при двух тарах у каждого уровня — доля ПЭТ. «Запас мощности» — план против мощности по воде в месяце, с которого уровень начинается */
      const K = k.cost, petOf = q => q.pet == null ? 0.5 : +q.pet, nextM = idx => idx + 1 < plan.length ? plan[idx + 1].month : N + 1; let over = false;
      const rowP = (q, idx) => { const lit = +q.liters || 0, hasPet = V.mix && nextM(idx) > p.pet_m, se = hasPet ? petOf(q) : 0, lg = lit * (1 - se), lp = lit * se, cap = capAt(s, Math.max(q.month, p.start_m)), free = cap - lit * p.caution;
        const bott = (lg * K.bpl + (V.mix ? lp * K.pet.bpl : 0)) * p.caution, lineShort = k.lineCapB > 0 && bott > k.lineCapB * 1.0001, short = free < -0.5, pal = lg * K.palPerL + (V.mix ? lp * K.pet.palPerL : 0); if (short || lineShort) over = true;
        const room = short ? `<span class="neg"><b>не хватает ${pcs(-free)} л</b></span>` : lineShort ? `<span class="neg"><b>линия не успевает</b></span>` : `<span class="calc">${free < 0.5 ? 'мощность занята вся' : 'свободно ' + pcs(free) + ' л'}</span>`;
        return `<tr${short || lineShort ? ' class="over"' : ''}><td class="mo">${monthSel('pl-' + q.id + '-month', 'plan:' + q.id + ':month', q.month)}</td><td class="n">${num('pl-' + q.id + '-liters', 'plan:' + q.id + ':liters', q.liters, 'int')}</td>` +
          (V.mix ? `<td class="n"><span class="in">${num('pl-' + q.id + '-pet', 'plan:' + q.id + ':pet', petOf(q), 'pct')}<span class="u">%</span></span></td><td class="r calc">${pcs(lg)}</td><td class="r calc">${hasPet ? pcs(lp) : '—'}</td>` : BT.map((b, i) => `<td class="r calc">${pcs(lit * sh[i] / b[2])}</td>`).join('')) +
          `<td class="r calc">${nf1.format(pal)}</td><td class="r calc">${pcs(cap)}</td><td class="r">${room}</td><td>${plan.length > 1 ? `<button class="x" data-act="del:plan:${q.id}" aria-label="Удалить">×</button>` : ''}</td></tr>`; };
      const planRows = plan.map(rowP).join('');
      const planBlock = `<h3>План продаж${V.mix ? ': стекло и ПЭТ вместе' : ''}</h3><p>Сколько литров в месяц вы продаёте на полном ходу. Каждая строка задаёт новый уровень с указанного месяца.${V.mix ? ' План общий для обеих тар: «Доля ПЭТ» делит его на стекло и ПЭТ. До ' + mLabel(p.pet_m) + ' весь план идёт в стекло — ПЭТ продаётся с этого месяца.' : ''} «Запас мощности» сравнивает план с мощностью по воде в месяце, с которого уровень начинается.</p>
      <div class="tbl"><table class="plant"><thead><tr><th>С месяца</th><th class="r">План${V.mix ? ' всего' : ''}, литров в месяц</th>${V.mix ? '<th class="r">Доля ПЭТ</th><th class="r">Стекло, л</th><th class="r">ПЭТ, л</th>' : BT.map(b => `<th class="r">${b[1]}, бут.</th>`).join('')}<th class="r">Паллет в месяц</th><th class="r">Мощность, л</th><th class="r">Запас мощности</th><th></th></tr></thead><tbody>` + planRows + `</tbody></table></div>` +
        (over ? `<div class="alert err"><b>План выше мощности</b><span>В отмеченных уровнях столько продать не получится: расчёт урежет продажи до мощности${V.mix ? ', обе тары в одной пропорции' : ''}. Снизьте план или добавьте установки на вкладке «Производство».</span></div>` : `<p class="tnote2">Все уровни плана помещаются в мощность.</p>`) +
        `<div class="row"><button class="btn" data-act="add:plan">＋ Новый уровень плана</button>${removedChip('plan')}</div>`;
      /* при двух тарах — тот же план в бутылках: литры каждой тары × доля формата ÷ объём бутылки */
      const SKs = V.mix ? S.skus(p).filter(z => +p[z.sk] > 0) : [];
      const btl = !V.mix ? '' : `<h3>Сколько это бутылок в месяц</h3><p>Тот же план, пересчитанный в бутылки: литры каждой тары × доля формата ÷ объём бутылки. Это план на полном ходу; если уровень выше мощности, продано будет меньше.</p>
      <div class="tbl"><table class="plant"><thead><tr><th>С месяца</th>${SKs.map(z => `<th class="r">${z.f[2]} ${z.pet ? 'ПЭТ' : 'стекло'}</th>`).join('')}<th class="r">Стекло, бут.</th><th class="r">ПЭТ, бут.</th><th class="r">Всего бутылок</th></tr></thead><tbody>` +
        plan.map((q, idx) => { const lit = +q.liters || 0, se = nextM(idx) > p.pet_m ? petOf(q) : 0, v = SKs.map(z => lit * (z.pet ? se : 1 - se) * (+p[z.sk] || 0) / z.f[1]), g = sumA(v.filter((x, i) => !SKs[i].pet)), pt = sumA(v.filter((x, i) => SKs[i].pet));
          return `<tr><td>${mLabel(q.month)}</td>${v.map((x, i) => `<td class="r calc">${SKs[i].pet && !se ? '—' : pcs(x)}</td>`).join('')}<td class="r">${pcs(g)}</td><td class="r">${se ? pcs(pt) : '—'}</td><td class="r"><b>${pcs(g + pt)}</b></td></tr>`; }).join('') + `</tbody></table></div>`;
      return (V.mix ? planBlock + btl + tvSwitch() + cards : cards + planBlock) + fields('sales');
    }
    if (t === 'bottle') {
      const V = tv(), c = V.c, MXD = V.mix, G = V.G, gp = G ? 'g' : '', pr = byF(p, V.pk), shB = byF(p, V.sh), cols = ['#EA3943', '#F5822A', '#F0B90B', '#8A94A3'], nm = [G ? 'Бутылка' : 'Преформа', 'Крышка', 'Этикетка и «Честный знак»', 'Плёнка и лоток'], mxp = Math.max(1, ...pr);
      const lays = n => n + ' ' + plur(n, 'слой', 'слоя', 'слоёв'), heavy = BT.filter((b, i) => shB[i] > 0 && c.pal[i].byKg < c.pal[i].byH).map(b => b[1]);
      return intro(`Здесь выбирается тара и её цена. Столбик — цена продажи с завода: снизу материалы, зелёная часть остаётся вам.`, `<p>Слои снизу — ${G ? 'бутылка' : 'преформа'}, крышка, этикетка, плёнка с лотком. Зелёная часть — то, что остаётся на зарплаты, аренду, логистику, налоги и прибыль. Цена продажи меняется на вкладке «Продажи и цены». У ПЭТ и у стекла свои цены, вес, размеры и партии закупки: переключение ничего не стирает, можно сравнивать туда и обратно.</p>`) + `
      <div class="tarasw"><span class="in">${markFor('p:glass', 'opt')}<span class="seg" role="group" aria-label="Тара"><button type="button" id="tara-0" data-act="tara:0" aria-pressed="${!p.glass}">ПЭТ-бутылка</button><button type="button" id="tara-1" data-act="tara:1" aria-pressed="${!!p.glass && !MXD}">Стеклянная бутылка</button><button type="button" id="tara-2" data-act="tara:2" aria-pressed="${MXD}">Стекло + ПЭТ</button></span></span>${MXD ? `<label class="petm" for="p-pet_m">ПЭТ продаётся с ${pIn('pet_m')}</label>` : ''}
        <span class="tnote">${MXD ? 'Стартуем со стекла, с выбранного месяца добавляется ПЭТ. Линия розлива и вода общие. План продаж общий, у каждого его уровня задаётся доля ПЭТ. Форматы и цены у каждой тары свои — они на вкладке «Продажи и цены».' : G ? 'Бутылка покупается готовой — цена за штуку. Крышка своя. Цены и вес стекла сейчас — оценка: впишите данные поставщика.' : 'Бутылка выдувается на своей линии из преформы: цена = вес преформы × цена за килограмм.'}</span></div>` + petHint() + tvSwitch() +
      (heavy.length ? `<div class="alert warn"><b>Вес паллеты</b><span>Бутылку ${heavy.join(', ')} ограничивает вес, а не высота: слоёв на паллете меньше, чем вошло бы по высоте. Предел сейчас ${pcs(p.pal_kg)} кг — он задаётся на вкладке «Склад и паллеты».</span></div>` : '') + `
      <div class="colchart">` + BT.map((b, i) => { const parts = [c.bt[i], c.capA, p.label + (+p.chz || 0), p.pack + c.tray[i]], tot = c.m[i], H = Math.round(240 * pr[i] / mxp);
          return `<div class="cc"><span class="cctop">${pr[i]} ₽</span>${colSvg(parts.map((x, j) => [pr[i] ? x / pr[i] : 0, cols[j], nm[j] + ' ' + nf1.format(x) + ' ₽', nf1.format(x)]).concat([[pr[i] ? Math.max(0, 1 - tot / pr[i]) : 0, 'var(--brand)', 'Остаётся ' + nf1.format(pr[i] - tot) + ' ₽', '<b>остаётся ' + nf1.format(pr[i] - tot) + ' ₽ (' + (pr[i] ? Math.round((1 - tot / pr[i]) * 100) : 0) + ' %)</b>']]), H)}<b>${b[1]}</b><span class="ccsub">${shB[i] > 0 ? 'материалы ' + nf1.format(tot) + ' ₽' : 'не продаётся'}</span></div>`; }).join('') +
        `<div class="legend ccleg">${nm.map((x, j) => `<span><i style="background:${cols[j]}"></i>${x}</span>`).join('')}<span><i style="background:var(--brand)"></i>остаётся вам</span></div></div>
      <div class="bcards">` + BT.map((b, i) => { const tot = c.m[i], pl = c.pal[i], lim = pl.byKg < pl.byH;
          return `<article class="bcard solo"><div class="brows"><div class="br"><span><b style="font-family:var(--display);font-weight:600;font-size:15px">${b[1]}</b><span class="tag">${G ? 'стекло' : 'ПЭТ'}</span>${shB[i] > 0 ? '' : notSold}</span><span></span></div>
          ${brow('Цена продажи с завода, с НДС', `<span class="calc ro">${nf0.format(pr[i])} ₽</span><button type="button" class="lnk" data-act="tab:sales" title="Цена меняется на вкладке «Продажи и цены»">изменить</button>`)}
          ${G ? brow('Цена бутылки', bin('gb' + b[0])) + brow('Вес пустой бутылки', bin('gw' + b[0])) : brow('Вес преформы', bin('w' + b[0]))}
          ${brow('Диаметр', bin(gp + 'd' + b[0]))}${brow('Высота', bin(gp + 'h' + b[0]))}${brow('Штук в упаковке', bin(gp + 'pk' + b[0]))}
          <div class="bres"><h5>Результат</h5>${brow(G ? 'Бутылка' : 'Преформа', nf1.format(c.bt[i]) + ' ₽', cols[0])}${brow('Крышка', nf1.format(c.capA) + ' ₽', cols[1])}${brow('Этикетка', nf1.format(p.label) + ' ₽', cols[2])}${brow('Код «Честного знака»', nf1.format(+p.chz || 0) + ' ₽', cols[2])}${brow('Плёнка', nf1.format(p.pack) + ' ₽', cols[3])}${brow('Лоток', p.tray > 0 ? nf1.format(c.tray[i]) + ' ₽' : '<span class="calc">цена не задана</span>', cols[3])}
          ${brow('<b>Материалы всего</b>', '<b>' + nf1.format(tot) + ' ₽</b>')}${brow('<b>Остаётся</b>', '<b>' + nf1.format(pr[i] - tot) + ' ₽ (' + (pr[i] ? Math.round((1 - tot / pr[i]) * 100) : 0) + ' %)</b>')}
          ${brow('На паллете', pcs(pl.bottles) + ' бут., ' + lays(pl.layers))}${brow('Вес груза на паллете', `<span class="${lim ? 'wlim' : ''}">${pcs(pl.kg)} кг</span> из ${pcs(p.pal_kg)}`)}
          ${lim ? `<p class="bwarn">${pl.layers ? 'Ограничивает вес: по высоте вошло бы ' + lays(pl.byH) + ', по весу проходит ' + pl.byKg + '.' : 'Даже один слой тяжелее предела.'} Один слой — ${pcs(pl.layerKg)} кг, одна бутылка с водой — ${pcs(pl.kg1 * 1000)} г.</p>` : ''}</div></div></article>`; }).join('') + `</div>
      <p>Размеры${G ? ', вес и цены стеклянных бутылок' : ' бутылок'} — оценка по типовой таре такого объёма. Впишите данные поставщика: от размеров и веса зависит, сколько встаёт на паллету.</p>${fields('bottle')}`;
    }
    if (t === 'stock') {
      const V = tv(), cv = V.c, sh = byF(p, V.sh), bp = BT.map((b, i) => cv.bpl ? sh[i] / b[2] / cv.bpl : 0), pf = s.mats.find(x => x.key === (V.G ? 'gb' : 'pf'));
      const alt = S.pallet(Object.assign({}, p, { pal_w: p.pal_w === 800 ? 1000 : 800 }), V.G ? 1 : 0), PN = w => w === 800 ? 'европаллета 1200 × 800' : 'американская 1200 × 1000', selName = PN(p.pal_w), altName = PN(p.pal_w === 800 ? 1000 : 800), lim = x => x.byKg < x.byH ? 'вес' : 'высота';
      return intro(`Материалы покупаются целыми партиями и заранее; оплата — 15-го числа месяца заказа.`, `<p>Заказ покрывает расход на столько месяцев вперёд, сколько указано в столбце «за сколько месяцев». ${V.mix ? 'Тары две: в таблице материалы и для стекла, и для ПЭТ.' : p.glass ? 'Показаны материалы для стеклянной тары; партии для ПЭТ сохранены и вернутся при переключении.' : 'Первая партия крышек едет вместе с линией и приходит в ' + mLabel(3) + '.'}</p>`) + `
      <div class="tbl"><table><thead><tr><th>Материал</th><th class="r">Цена</th><th class="r">Партия</th><th class="r">Заказ за сколько месяцев</th><th>Первый заказ</th><th class="r">Транспорт следующих партий, ₽</th><th class="r">Расход в ${ENDL}</th><th class="r">Куплено за период</th></tr></thead><tbody>` +
        matsOn(s).map(mt => `<tr><td><b>${esc(mt.name)}</b></td><td class="r calc">${nf1.format(c.mat[mt.key])} ₽/${mt.unit}</td><td class="n"><span class="in">${num('mt-' + mt.key + '-moq', 'mat:' + mt.key + ':moq', mt.moq, 'int')}<span class="u">${mt.unit}</span></span></td><td class="n">${num('mt-' + mt.key + '-lead', 'mat:' + mt.key + ':lead', mt.lead, 'int')}</td><td class="mo">${monthSel('mt-' + mt.key + '-first', 'mat:' + mt.key + ':first', mt.first)}</td><td class="n">${num('mt-' + mt.key + '-ship', 'mat:' + mt.key + ':ship', mt.ship, 'money')}</td><td class="r calc">${mt.unit === 'кг' ? nf1.format(res.useBy[mt.key][last]) : pcs(res.useBy[mt.key][last])} ${mt.unit}</td><td class="r calc">${pcs(res.ord[mt.key].reduce((a, b) => a + b, 0))} ${mt.unit}</td></tr>`).join('') +
        `</tbody></table></div>${tvSwitch()}<p>Партию ${V.G ? 'стеклянных бутылок' : 'преформ'} ${pcs(pf.moq)} шт заказывайте в пропорции продаж: ${BT.map((b, i) => sh[i] > 0 ? b[1] + ' — ' + pcs(pf.moq * bp[i]) : '').filter(Boolean).join(', ')} шт. В запасах материалов заморожено до ${mln(k.wcMax)}.</p>
      <h3>Сколько бутылок встаёт на паллету${V.mix ? ' — ' + V.nm : ''}</h3>
      <p>Считается из размеров бутылки и упаковки: сколько упаковок помещается в слой и сколько слоёв проходит по высоте и по весу. Это оценка простой раскладкой рядами; смешанная раскладка иногда даёт на одну-две упаковки в слое больше.</p>
      <div class="tbl"><table class="pal"><thead><tr><th colspan="3"></th><th colspan="7" class="gh">Выбрана: ${selName}</th><th colspan="3" class="gh">Для сравнения: ${altName}</th></tr>
        <tr><th>Бутылка</th><th class="r">Размер, мм</th><th class="r">В упаковке</th><th class="r gl">Упаковок в слое</th><th class="r">Бутылок в слое</th><th class="r">Слоёв</th><th class="r">Бутылок на паллете</th><th class="r">Вес груза</th><th>Что ограничивает</th><th class="r">Паллет в ${ENDL}</th><th class="r gl">Бутылок на паллете</th><th class="r">Вес груза</th><th>Что ограничивает</th></tr></thead><tbody>` +
        BT.map((b, i) => { const x = cv.pal[i], y = alt[i], df = y.bottles - x.bottles, tg = V.G ? 1 : 0; return `<tr><td><b>${b[1]}</b>${sh[i] > 0 ? '' : notSold}</td><td class="r calc">⌀ ${S.tara(p, 'd', b[0], tg)} × ${S.tara(p, 'h', b[0], tg)}</td><td class="r calc">${S.tara(p, 'pk', b[0], tg)} (${x.pc} × ${x.pr})</td><td class="r calc gl">${x.packs}</td><td class="r calc">${x.perLayer}</td><td class="r calc">${x.layers}</td><td class="r"><b>${pcs(x.bottles)}</b></td><td class="r calc">${pcs(x.kg)} кг</td><td class="calc">${lim(x)}</td><td class="r calc">${nf1.format(x.bottles ? V.prodL[last] * sh[i] / b[2] / x.bottles : 0)}</td><td class="r calc gl" title="${y.packs} упаковок в слое × ${y.layers} слоёв">${pcs(y.bottles)}${df ? ` <span class="${df > 0 ? 'more' : 'less'}">${df > 0 ? '+' : '−'}${pcs(Math.abs(df))}</span>` : ''}</td><td class="r calc">${pcs(y.kg)} кг</td><td class="calc">${lim(y)}</td></tr>`; }).join('') +
        `</tbody><tfoot><tr><td colspan="9">Всего паллет в месяц на полном ходу${V.mix ? ', обе тары' : ''}</td><td class="r">${nf1.format(m.pallets[last])}</td><td colspan="3" class="gl"></td></tr></tfoot></table></div>
      <div class="notes"><p><b class="lead">Как считается.</b> По выбранной паллете — предел груза ${pcs(p.pal_kg)} кг и ${pcs(p.pal_h)} мм по высоте. Правый блок — справка: сколько встало бы на другой тип при тех же пределах, в расчёт он не идёт. Большая паллета не всегда вмещает больше: слой на ней тяжелее, и по весу проходит меньше слоёв.</p>
      <p><b class="lead">Какую паллету брать.</b> Для сетей — европаллету 1200 × 800: это стандарт приёмки распределительных центров в России. Американская (она же финская) 1200 × 1000 вмещает больше, но её принимают не везде.</p>
      <p><b class="lead">Где что меняется.</b> Размеры, вес бутылок и число штук в упаковке — на вкладке «Бутылка и упаковка». Предел веса груза — ниже: поставьте грузоподъёмность своего штабелёра. 100 оборотных паллет для своего склада уже есть во «Вложениях» — здесь считаются паллеты, которые уезжают к покупателю.</p></div>
      ${fields('pallet')}`;
    }
    if (t === 'costs') {
      const fixed = (m.rent[last] + m.maint[last] + m.other[last]), varr = m.energy[last] + m.logist[last] + m.returns[last] + m.rev_net[last] * p.mkt_pct;
      return intro(`Расходы, которые не привязаны к людям и оборудованию. Сгруппированы по тому, от чего зависят.`) + `` + fields('costs', { 'Зависят от объёма и выручки': '≈ ' + short(varr) + ' ₽ в месяц на полном ходу', 'Запуск': 'разово ' + short(p.mkt_launch + p.pilots) + ' ₽', 'Постоянные каждый месяц': '≈ ' + short(fixed) + ' ₽ в месяц, без зарплат', 'Индексация и резерв': '' });
    }
    if (t === 'money') {
      const lastM = Math.min(N, Math.max(6, k.lastInvM + 1));
      return intro(`Игра сама считает взносы инвестора так, чтобы на счёте оставался неснижаемый остаток.`, `<p>Когда деньги реально внесены — впишите факт, план пересчитается.</p>`) + `
      <div class="tbl"><table><thead><tr><th>Месяц</th><th class="r">Внести по плану, ₽</th><th class="r">Уже внесено — факт, ₽</th><th class="r">Внесено накоплено, ₽</th></tr></thead><tbody>` +
        MONTHS.slice(0, lastM).map(mm => `<tr><td>${mm.label}</td><td class="r calc">${m.need[mm.i - 1] > 0 ? nf0.format(m.need[mm.i - 1]) : '—'}</td><td class="n">${num('ct-' + mm.i, 'contrib:' + mm.i, m.contrib[mm.i - 1] || '', 'money')}</td><td class="r calc">${nf0.format(m.inv_cum[mm.i - 1])}</td></tr>`).join('') +
        `</tbody><tfoot><tr><td>Всего</td><td class="r">${rub(m.need.reduce((a, b) => a + b, 0))}</td><td class="r">${rub(m.contrib.reduce((a, b) => a + b, 0))}</td><td class="r">${rub(k.invest)}</td></tr></tfoot></table></div>${fields('tax')}`;
    }
    if (t === 'levers') {
      const pbOf = r => r.pb || r.est || 9999, rows = LEVERS.map((lv, i) => levCalc(i, levVal(i), s, k)).sort((a, b) => (b.dCum - a.dCum) || (pbOf(a) - pbOf(b)));
      LEVMX = Math.max(1, ...rows.map(r => Math.abs(r.dCum)));
      return intro(`Что сильнее всего сдвигает результат. Впишите своё значение и нажмите «Применить».`, `<p>Полоса и число рядом показывают, на сколько изменится накопленный денежный поток за 5 лет (к ${ENDL}) от текущего сценария. «Экономия» в колонке бюджета — на сколько меньше внесёт инвестор. Строки пересчитываются, пока вы набираете значение, а порядок обновляется, когда вы выходите из поля. «Применить» делает ход, его можно отменить.</p>`) + `
      <div><div class="lever hd"><span>Рычаг</span><span>Значение</span><span>К потоку за 5 лет</span><span>Бюджет инвестора</span><span>Окупаемость</span><span>Применить</span></div>` +
        rows.map(r => { const cl = levCells(r); return `<div class="lever" data-lev="${r.i}"><span>${esc(r.lv.a(s))}</span><span class="in">${num('lv-' + r.i, 'lev:' + r.i, levVal(r.i), 'dec1')}<span class="u">${r.lv.u}</span></span><span class="lb">${cl.bar}</span><span class="li">${cl.inv}</span><span class="lp">${cl.pb}</span><button class="btn sm" data-act="lever:${r.i}">Применить</button></div>`; }).join('') + '</div>';
    }
    if (t === 'scn') {
      const IC = { pen: '<svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true"><path d="M11.3 1.9l2.8 2.8-8.6 8.6-3.3.5.5-3.3z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>', bin: '<svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 4.2h11M6.3 4.2V2.6h3.4v1.6M4 4.2l.7 9.2h6.6l.7-9.2M6.7 6.8v4.2M9.3 6.8v4.2" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>' };
      /* имя сценария и кнопки «переименовать» и «удалить»; kind — my (в этом браузере) или pub (общий, в репозитории) */
      const nameCell = (kind, n) => scnEdit === kind + ':' + n ? `<span class="rnbox"><input id="rn-inp" class="rn" type="text" maxlength="80" value="${esc(n)}" aria-label="Новое название сценария"><button class="btn sm pri" data-act="rnok">Сохранить</button><button class="btn sm" data-act="rnno">Отмена</button></span>` : esc(n);
      const tools = (kind, n) => scnArm === kind + ':' + n ? ` <span class="armbox"><button class="btn sm danger" data-act="scdelok:${kind}:${esc(n)}">${kind === 'pub' ? 'Удалить у всех?' : 'Удалить?'}</button><button class="btn sm" data-act="scdelno">Нет</button></span>`
        : ` <button class="btn sm icon" data-act="rn:${kind}:${esc(n)}" title="Переименовать" aria-label="Переименовать «${esc(n)}»">${IC.pen}</button><button class="btn sm icon bin" data-act="scdel:${kind}:${esc(n)}" title="Удалить" aria-label="Удалить «${esc(n)}»">${IC.bin}</button>`;
      const gripOf = (kind, n) => `<button type="button" class="grip" id="sg-${kind}-${esc(n)}" data-sg="${kind}:${esc(n)}" title="Перетащите, чтобы поменять порядок сценариев. С клавиатуры — стрелки вверх и вниз" aria-label="Переместить сценарий «${esc(n)}»"><svg width="10" height="16" viewBox="0 0 10 16" aria-hidden="true"><g fill="currentColor"><circle cx="2.5" cy="3" r="1.4"/><circle cx="7.5" cy="3" r="1.4"/><circle cx="2.5" cy="8" r="1.4"/><circle cx="7.5" cy="8" r="1.4"/><circle cx="2.5" cy="13" r="1.4"/><circle cx="7.5" cy="13" r="1.4"/></g></svg></button>`;
      const scnMonth = (kk,i) => { const first = S.calendar(kk.projectStart).MONTHS[0], d = new Date(Date.UTC(first.y,first.m+i-1,1)); return S.MON[d.getUTCMonth()]+' '+d.getUTCFullYear(); };
      const row = (n, kk, btns, nm, kind) => `<tr${kind ? ' class="scn"' : ''}><td>${kind ? `<div class="nm">${gripOf(kind, n)}<span class="snm">${nm || esc(n)}</span>${kind === 'pub' && n === defShared() && scnEdit !== 'pub:' + n ? '<span class="tag">эталон 150+50</span>' : ''}</div>` : (nm || esc(n))}</td><td class="r">${mln(kk.invest)}</td><td>${kk.paybackM ? esc(scnMonth(kk,kk.paybackM)) : kk.paybackEst ? '≈ ' + esc(scnMonth(kk,kk.paybackEst)) : 'нет'}</td><td class="r">${mln(kk.profitTotal)}</td><td class="r">${short(kk.minCash)} ₽</td><td class="r">${kk.headMax}</td><td style="white-space:nowrap">${btns}</td></tr>`;
      const head = '<thead><tr><th>Сценарий</th><th class="r">Вносит инвестор</th><th>Окупаемость</th><th class="r">Прибыль за 5 лет</th><th class="r">Минимум на счёте</th><th class="r">Людей</th><th></th></tr></thead>';
      const pub = Object.keys(shared), mine = Object.keys(st.saved), tok = getTok();
      const pbT = x => x.pb ? esc(mLabel(x.pb)) : x.est ? '≈ ' + esc(mLabel(x.est)) : 'нет', adm = lsGet('vodaGame.admin');
      const anyAuthor = remote.items.some(hasAuthor);
      const web = !remote.on ? '' : `<h3>Сценарии участников — сохранены на сайте, видят все</h3>
      <p>Чтобы опубликовать свой: «Сохранить сценарий» наверху → впишите название → «Опубликовать на сайте». Чужой сценарий можно открыть и играть от него; изменить или удалить его нельзя, можно опубликовать свой вариант рядом.</p>
      ${pubUrl ? `<div class="row"><code id="puburl" class="linkbox">${esc(pubUrl)}</code><button class="btn sm" data-act="copypub">Скопировать ссылку</button></div>` : ''}
      <div class="tbl"><table><thead><tr><th>Сценарий</th>${anyAuthor ? '<th>Автор</th>' : ''}<th>Когда</th><th class="r">Вносит инвестор</th><th>Окупаемость</th><th></th></tr></thead><tbody>` +
        (remote.items.length ? remote.items.map(x => `<tr><td>${esc(x.name)}</td>${anyAuthor ? `<td>${hasAuthor(x) ? esc(x.author) : ''}</td>` : ''}<td class="calc">${esc(new Date(x.created).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }))}</td><td class="r">${mln(x.invest || 0)}</td><td>${pbT(x)}</td><td style="white-space:nowrap"><button class="btn sm" data-act="open:web:${esc(x.id)}">Открыть</button>${remote.canHide && adm ? ` <button class="btn sm" data-act="webdel:${esc(x.id)}">Убрать</button>` : ''}</td></tr>`).join('') : `<tr><td colspan="${anyAuthor ? 6 : 5}" class="calc">Пока никто ничего не опубликовал. Будьте первым.</td></tr>`) + `</tbody></table></div>
      ${remote.canHide ? `<div class="row"><input id="admcode" type="password" autocomplete="off" placeholder="Код владельца — чтобы убирать сценарии" style="max-width:320px;flex:1" value="${esc(adm)}" aria-label="Код владельца"><button class="btn sm" data-act="admsave">Запомнить</button></div>` : ''}`;
      const fileBlock = (remote.on && !pub.length) ? '' : `<h3>Общие сценарии из файла — видят все, кто открыл ссылку</h3>
      <p>Лежат в файле <code>scenarios.json</code> рядом со страницей. Любой посетитель может открыть общий сценарий и играть от него; его правки остаются только у него.${IN_CLAUDE ? '' : ' У новых посетителей открывается 150+50. К нему можно вернуться через меню «Ещё действия». Порядок списка на выбор эталона не влияет. Порядок меняется перетаскиванием за точки слева; в том же порядке сценарии стоят в списке выбора наверху. Перетаскивание, карандаш и корзина меняют файл для всех — для этого нужен токен GitHub (внизу страницы).'}${sharedAt ? ' Обновлено: ' + esc(new Date(sharedAt).toLocaleString('ru-RU')) + '.' : ''}</p>
      <div class="tbl"><table>${head}<tbody>` + (pub.length ? pub.map(n => row(n, S.sim(shared[n]).k, `<button class="btn sm" data-act="open:pub:${esc(n)}">Открыть</button>${IN_CLAUDE ? '' : tools('pub', n)}`, nameCell('pub', n), IN_CLAUDE ? '' : 'pub')).join('') : '<tr><td colspan="7" class="calc">Общих сценариев пока нет.</td></tr>') + `</tbody></table></div>`;
      return web + fileBlock + `<h3>Мои сценарии — только в этом браузере</h3>
      <div class="tbl"><table>${head}<tbody>${row('Сейчас на экране: ' + s.name, k, '')}` + mine.map(n => row(n, S.sim(st.saved[n]).k, `<button class="btn sm" data-act="open:my:${esc(n)}">Открыть</button>${!IN_CLAUDE && !remote.on ? ` <button class="btn sm" data-act="pub1:${esc(n)}">Сделать общим</button>` : ''}${tools('my', n)}`, nameCell('my', n), 'my')).join('') + `</tbody></table></div>
      <div class="row"><button class="btn" data-act="expscn">Скачать мои сценарии файлом</button><button class="btn" data-act="impscn">Загрузить сценарии из файла</button><input type="file" id="imp" accept=".json,application/json" hidden>${IN_CLAUDE ? '' : '<button class="btn" data-act="sharelink">Ссылка на сценарий с экрана</button>'}</div>
      ${shareUrl ? `<div class="row"><code id="shareurl" class="linkbox">${esc(shareUrl)}</code><span style="color:var(--muted)">Отправьте ссылку — у получателя откроется этот сценарий.</span></div>` : ''}
      ` + (remote.on ? '' : IN_CLAUDE ? '<p>Публиковать общие сценарии можно со страницы на сайте. Здесь, внутри Claude, доступны просмотр общих, скачивание и загрузка файлом.</p>' : `<h3>Публикация общих сценариев — только для владельца</h3>
      <p>Кнопка «Сделать общим» записывает сценарий в <code>scenarios.json</code> репозитория <b>${esc(GH.owner)}/${esc(GH.repo)}</b>. Для этого нужен токен GitHub с правом записи в этот репозиторий. Токен хранится только в этом браузере и никуда, кроме GitHub, не отправляется. После публикации сайт обновляется за одну-две минуты.</p>
      <div class="row"><input id="ghtok" type="password" autocomplete="off" placeholder="Токен GitHub (github_pat_…)" style="flex:1;min-width:220px;max-width:460px" aria-label="Токен GitHub"><button class="btn" data-act="tok">Запомнить</button>${tok ? '<button class="btn" data-act="tokdel">Забыть токен</button><span class="delta good">токен сохранён в этом браузере</span>' : '<span class="delta">токена нет — публикация недоступна</span>'}</div>
      <p>Без токена тоже можно: «Скачать мои сценарии файлом», переименовать файл в <code>scenarios.json</code> и загрузить в репозиторий через «Add file → Upload files».</p>`);
    }
    if (t === 'journal') {
      return `<p>Каждый ход записывается: что изменили и как это сдвинуло бюджет и окупаемость. Журнал уходит в Excel отдельным листом.</p>` +
        (st.journal.length ? `<div><div class="jr hd"><span>Когда</span><span>Что изменили</span><span>Бюджет инвестора</span><span>Окупаемость</span></div>` + st.journal.map(j => `<div class="jr"><span>${esc(j.t)}</span><span>${esc(j.text)}</span><span class="delta ${Math.abs(j.dInv) < 1 ? '' : j.dInv < 0 ? 'good' : 'bad'}">${Math.abs(j.dInv) < 1 ? 'без изменений' : (j.dInv > 0 ? '+' : '−') + mln(Math.abs(j.dInv))}</span><span class="delta ${!j.dPb ? '' : j.dPb < 0 ? 'good' : 'bad'}">${!j.dPb ? (j.pbNow && !j.pbWas ? 'появилась' : !j.pbNow && j.pbWas ? 'пропала' : 'та же') : (j.dPb < 0 ? 'раньше на ' + (-j.dPb) : 'позже на ' + j.dPb) + ' мес.'}</span></div>`).join('') + `</div><div class="row"><button class="btn sm" data-act="clearj">Очистить журнал</button></div>` : '<p>Пока ходов нет. Измените что-нибудь — запись появится здесь.</p>');
    }
    return RULES();
  }
  const RULES = () => `<div class="rules">
    <div><h3>Цель</h3><p>Вы строите завод АРКТИКА и ведёте его 5 лет — 60 месяцев, с ${MONTHS[0].label} по ${ENDL}. Задача — чтобы проект вернул вложенное, а инвестор внёс как можно меньше. Табло наверху показывает оба числа и на каком месяце проект окупается.</p></div>
    <div><h3>Как играть</h3><ol><li>Посмотрите на ленту: когда уходят деньги, когда кончается запас, когда начинаются продажи.</li><li>Сделайте ход: поменяйте цифру во вкладке или перетащите элемент на ленте.</li><li>Табло покажет, что стало с бюджетом и окупаемостью. Ход записан в журнал.</li><li>Не понравилось — «Отменить ход». Понравилось — «Сохранить сценарий» под именем.</li><li>Вкладка «Рычаги» подсказывает, какой ход сейчас даёт больше всего; значение рычага можно вписать своё.</li></ol></div>
    <div><h3>Что можно менять</h3><ul><li><b>Резюме</b> — на что идут деньги инвестора (вложения и расходы до самоокупаемости), итоги по годам и главные показатели сценария.</li><li><b>Структура цены</b> — из чего складывается цена каждой бутылки: тара по строкам, расходы завода, налоги, прибыль и наценка сети. Здесь же вписываются отпускная цена и цена на полке.</li><li><b>Стресс-тест</b> — обратный счёт от цены на полке: маржа канала, цена тары и шкала цен. Показывает, при какой цене на полке кейс ещё окупается за 3 года.</li><li><b>Люди</b> — добавить, убрать, сдвинуть выход, изменить оклад.</li><li><b>Вложения</b> — добавить или убрать строку, поменять сумму, дату и резерв.</li><li><b>Установки</b> — типы ТИП-А30 и ТИП-Б130: сколько на старте и партии докупки. Пилотные, которые собираете сами: штуки и литры здесь, стоимость — детальными строками во «Вложениях».</li><li><b>Продажи</b> — план в литрах, доли и цены трёх бутылок, разгон.</li><li><b>Тара</b> — ПЭТ или стекло; цена бутылки или преформы, крышки, этикетки, плёнки и лотка; вес, размеры и упаковка.</li><li><b>Склад и паллеты</b> — партии и сроки заказа материалов, тип паллеты.</li><li><b>Расходы и налоги</b> — аренда, маркетинг, подушка, возврат инвестору.</li></ul></div>
    <div><h3>Дорожки ленты</h3><ul><li><b>Деньги на счёте</b> — остаток по дням. Треугольник сверху — взнос инвестора, число рядом — млн ₽.</li><li><b>Крупные платежи</b> — оранжевые столбики с кружком: оборудование; бирюзовые: партии материалов. Высота — размер платежа.</li><li><b>Готовая вода</b> — бутылок на складе: разлито минус продано.</li><li><b>Крышки, преформы или стеклянные бутылки, этикетки, паллеты, стрейч-плёнка</b> — «пила»: партия пришла — вверх, розлив — вниз. Пунктир — оплачено, но ещё в пути.</li><li><b>Очистка воды</b> — литров в сутки со всех установок обоих типов.</li><li><b>Люди</b> — кто и с какого по какой месяц работает.</li></ul></div>
    <div><h3>Как считаются деньги</h3><ul><li>Инвестор вносит 1-го числа ровно столько, чтобы остаток на конец каждого дня покрывал резерв. Возврат возможен с конца первого месяца полной мощности. Перед выплатой учитываются подушка и обязательства на три месяца вперёд.</li><li>Зарплата и взносы — 10-го и 25-го. Аренда — 1-го. Партии материалов — 15-го. Налоги — 28-го.</li><li>Выручка приходит равномерно по дням; часть — в следующем месяце (отсрочка покупателям).</li><li>Материалы попадают в расходы, когда воду разлили, а деньги уходят, когда оплатили партию.</li><li>«Резерв» у строки вложений добавляет к ней процент на непредвиденное; платится в том же месяце.</li><li>Окупаемость — месяц, когда накопленный денежный поток без денег инвестора стал неотрицательным и больше не падал ниже нуля до конца расчёта.</li></ul></div>
    <div><h3>Производство и продажи</h3><ul><li>Мощность = сумма по типам (штук × литров в сутки) × коэффициент использования × дни.</li><li>Завод разливает столько, сколько нужно по плану продаж плюс целевой запас, но не больше мощности воды и линии.</li><li>Продано = меньшее из плана и того, что есть на складе с учётом розлива.</li><li>Докупили установки, но не подняли план продаж — мощность простаивает, деньги потрачены зря.</li></ul></div>
    <div><h3>Паллеты</h3><ul><li>Бутылок на паллете = упаковок в слое × штук в упаковке × слоёв.</li><li>Упаковок в слое — сколько прямоугольников упаковки встаёт рядами на 1200 × 800 или 1200 × 1000.</li><li>Слоёв — сколько проходит и по высоте груза, и по весу.</li><li>Паллеты и стрейч-плёнка расходуются на каждую разлитую паллету и покупаются партиями, как крышки.</li></ul></div>
    <div><h3>Тревоги</h3><ul><li><b>Материал закончился</b> — заказ сделан поздно или партия мала.</li><li><b>Кассовый разрыв</b> — в середине месяца на счёте минус, хотя в конце плюс. Увеличьте неснижаемый остаток.</li><li><b>Линия не успевает</b> — нужна вторая смена.</li><li><b>План выше производства</b> — не хватает воды или линии.</li><li><b>Лимиты УСН</b> — доход за год вышел за порог. Расчёт сам переходит на повышенную ставку НДС, а выше лимита УСН — на общий режим: НДС с вычетом входящего и налог на прибыль. Ставки и пороги — в «Ежем. расходы и др.».</li></ul></div>
    <div><h3>Excel, презентация и допущения</h3><ul><li>«Скачать презентацию» собирает PDF на 8 слайдов по текущему сценарию: итог в цифрах, на что идут деньги инвестора, графики окупаемости, итоги по годам и главные допущения.</li><li>«Скачать Excel» выгружает текущий сценарий: «Кейс» с формулами, «Персонал», «Вложения», «Установки» (типы и партии), «Продажи», «Графики» с диаграммами окупаемости, подневные остатки, журнал и справку. Итоги в файле и на экране совпадают.</li><li>Обратно из Excel сценарий не загружается — правьте здесь, выгружайте заново.</li><li>Оклады по ролям, размеры бутылок, цены паллет и стрейч-плёнки — оценки; пресс-формы бутылок и транспорт крышек стоят нулями.</li><li>В деньгах сценария амортизации нет: игра считает деньги, а не бухгалтерскую прибыль. Амортизация есть только во вкладке «Структура цены» — там она нужна для себестоимости бутылки.</li></ul></div></div>`;

  const GROUPS = [['prod', 'Производство', ['capex', 'units', 'people']], ['tara', 'Тара', ['bottle', 'stock']], ['sales', 'Продажи', ['sales']], ['fin', 'Ежем. расходы и др.', ['costs', 'money']], ['total', 'Итог', ['summary', 'charts', 'price', 'stress', 'levers']], ['model', 'Моделирование', ['scn', 'journal', 'rules']]];
  const TABN = {}; TABS.forEach(a => { TABN[a[0]] = a[1]; }); const grpOf = t => GROUPS.find(g => g[2].includes(t)) || GROUPS[0];
  function renderTabs() {
    if (!TABN[st.tab]) st.tab = 'charts'; const g = grpOf(st.tab);
    $('tabs').innerHTML = `<div class="mg" role="tablist" aria-label="Разделы">${GROUPS.map((x, i) => `<button role="tab" id="grp-${x[0]}" aria-selected="${x === g}" data-act="grp:${x[0]}"><i aria-hidden="true">${i + 1}</i>${x[1]}</button>`).join('')}</div>` +
      (g[2].length > 1 ? `<div class="mt" role="tablist" aria-label="${g[1]}">${g[2].map(t => `<button role="tab" id="tab-${t}" aria-selected="${st.tab === t}" data-act="tab:${t}">${TABN[t]}</button>`).join('')}</div>` : '');
    $('tabs').classList.toggle('one', g[2].length < 2);
    CHn = null; const P = $('panel'); P.innerHTML = panel();
    const fv = {}; P.querySelectorAll('[data-bind]').forEach(x => { fv[x.dataset.bind] = x.type === 'checkbox' ? String(x.checked) : x.value; });
    if (FV && FVtab === st.tab) Object.keys(fv).forEach(bd => { if (bd in FV && FV[bd] !== fv[bd]) { const x = P.querySelector('[data-bind="' + bd + '"]'); if (x) (x.closest('.rowmenu') || x).classList.add('flash'); } });
    FV = fv; FVtab = st.tab;
    if (st.tab === 'charts' && CHn) { const cur = CHn, from = CHp && CHp.pts, mk = e => { const pts = cur.pts.map((p, i) => p[0].toFixed(1) + ',' + (e >= 1 ? p[1] : from[i][1] + (p[1] - from[i][1]) * e).toFixed(1)), line = 'M' + pts.join('L'); P.querySelectorAll('path.pl').forEach(x => x.setAttribute('d', line)); P.querySelectorAll('path.pa').forEach(x => x.setAttribute('d', line + `L${cur.x1},${cur.y0}L${cur.x0},${cur.y0}Z`)); };
      if (from && from.some((p, i) => Math.abs(p[1] - cur.pts[i][1]) > 0.5)) tween('chart', 250, mk, () => mk(1)); CHp = cur; } else CHp = null;
  }
  const hasAuthor = x => x.author && x.author !== 'Без имени';
  function renderHeader() {
    $('projectStart').value = res.calendar.start.slice(0,7);
    $('period').textContent = MONTHS[0].label + ' — ' + ENDL;
    const k = res.k;
    const status = !st.s.p.payout_on ? 'отключены' : !k.fullM ? 'ожидаем выхода на мощность' :
      k.firstPayoutM ? mLabel(k.firstPayoutM) + ' · ' + mln(res.m.payout[k.firstPayoutM-1]) : 'нет свободных средств';
    $('repayment').innerHTML = '<span>Полная мощность · <b>' + (k.fullM ? mLabel(k.fullM) : 'не достигнута') +
      '</b></span><span>Первая выплата · <b>' + status + '</b></span><span>Возврат всех взносов · <b>' +
      (k.investorM ? mLabel(k.investorM) : '—') + '</b></span>' +
      '<small style="flex-basis:100%;color:var(--muted)">Выплаты возможны в конце месяца, когда подключены все установки и розлив достиг 99,9% мощности воды или линии. Сохраняем подушку и деньги на платежи следующих трёх месяцев.</small>';
    const names = Object.keys(st.saved), pub = Object.keys(shared), cur = st.s.name, mine = names.includes(cur) && !(cur === defShared() && JSON.stringify(st.s) === JSON.stringify(BASE_S)), isPub = !mine && pub.includes(cur), webIt = remote.items.find(x => x.id === st.s.web && x.name === cur), isWeb = !mine && !isPub && !!webIt, known = mine || isPub || isWeb;
    $('scn').innerHTML =
      (remote.items.length ? `<optgroup label="На сайте — видят все">${remote.items.map(x => `<option value="web:${esc(x.id)}"${isWeb && x.id === st.s.web ? ' selected' : ''}>${esc(x.name)}${hasAuthor(x) ? ' — ' + esc(x.author) : ''}</option>`).join('')}</optgroup>` : '') +
      (pub.length ? `<optgroup label="Общие — видят все">${pub.map(n => `<option value="pub:${esc(n)}"${isPub && n === cur ? ' selected' : ''}>${esc(n)}</option>`).join('')}</optgroup>` : '') +
      (names.length ? `<optgroup label="Мои — только в этом браузере">${names.map(n => `<option value="my:${esc(n)}"${mine && n === cur ? ' selected' : ''}>${esc(n)}</option>`).join('')}</optgroup>` : '') +
      (known ? '' : `<option value="cur" selected>${esc(cur)} (не сохранён)</option>`);
    $('b-undo').disabled = !undo.length; $('b-del').disabled = !mine; const u2 = $('b-undo2'); if (u2) u2.disabled = !undo.length;
  }
  function render() { renderHeader(); renderScore(); renderTimeline(); renderTabs(); }

  /* ---------- ввод ---------- */
  const LIST = { staff: 'staff', capex: 'capex', batch: 'batches', plan: 'plan' };
  const FLD = { type: 'тип', cat: 'раздел', start: 'штук на старте', name: 'название', group: 'группа', salary: 'оклад', from: 'работает с', to: 'работает по', amount: 'сумма', month: 'месяц', day: 'день оплаты', reserve: 'резерв', qty: 'штук', l: 'литров в сутки', price: 'цена', liters: 'план, л в месяц', pet: 'доля ПЭТ', moq: 'партия', lead: 'заказ за месяцев', first: 'первый заказ', ship: 'транспорт партии' };
  /* порядок строк вложений внутри раздела: тянем за «шашечки» или стрелками с клавиатуры */
  function moveCapex(id, to) { const s = st.s, it = s.capex.find(x => x.id === id); if (!it) return; const cat = it.cat || 'Прочее', sc0 = s.utypes.reduce((a, t) => a + (+t.start || 0) * (+t.price || 0), 0), vis = x => (x.cat || 'Прочее') === cat && !(x.auto && sc0 === 0), list = s.capex.filter(vis), from = list.indexOf(it);
    if (to > from) to--; to = Math.max(0, Math.min(list.length - 1, to)); if (to === from) return; focusId = 'gr-' + id;
    act(`Порядок строк в разделе «${cat}»: «${it.name}» — с ${from + 1}-го места на ${to + 1}-е`, z => { const pos = [], L = []; z.capex.forEach((x, i) => { if ((x.cat || 'Прочее') === cat && !(x.auto && sc0 === 0)) { pos.push(i); L.push(x); } }); L.splice(to, 0, L.splice(from, 1)[0]); pos.forEach((q, n) => { z.capex[q] = L[n]; }); }); }
  /* порядок сценариев: свои — в браузере, общие — в scenarios.json (нужен токен). Тот же порядок — в списке выбора наверху */
  function moveScn(key, to) { const kind = key.split(':')[0], n = key.slice(kind.length + 1), map = kind === 'pub' ? shared : st.saved, names = Object.keys(map), from = names.indexOf(n); if (from < 0) return;
    if (to > from) to--; to = Math.max(0, Math.min(names.length - 1, to)); if (to === from) return; names.splice(to, 0, names.splice(from, 1)[0]);
    const out = {}; names.forEach(q => { out[q] = map[q]; }); focusId = 'sg-' + kind + '-' + n;
    if (kind === 'my') { st.saved = out; persist(); rerender(); return; }
    toast('Сохраняю порядок общих сценариев…'); publish(out, 'Порядок общих сценариев: «' + n + '» — на ' + (to + 1) + '-е место').then(ok => { if (ok) { focusId = 'sg-' + kind + '-' + n; rerender(); toast('Порядок общих сценариев сохранён. Эталон 150+50 не изменился.'); } }); }
  let rowDrag = null;
  document.addEventListener('pointerdown', e => { const g = e.target.closest && e.target.closest('.grip'); if (!g || e.button > 0) return; const sel = g.dataset.sg ? 'tr.scn' : 'tr.sub', tr = g.closest(sel); if (!tr) return; e.preventDefault(); g.focus();
    rowDrag = { id: g.dataset.grip, sg: g.dataset.sg || '', sel, tb: tr.parentNode, to: -1 }; tr.classList.add('rowdrag'); document.body.classList.add('rowdragging'); try { g.setPointerCapture(e.pointerId); } catch (x) { } });
  document.addEventListener('pointermove', e => { if (!rowDrag) return; const rows = Array.prototype.slice.call(rowDrag.tb.querySelectorAll(rowDrag.sel)); let to = rows.length;
    for (let i = 0; i < rows.length; i++) { const r = rows[i].getBoundingClientRect(); if (e.clientY < r.top + r.height / 2) { to = i; break; } }
    rows.forEach((r, i) => { r.classList.toggle('dropb', i === to); r.classList.toggle('dropa', to === rows.length && i === rows.length - 1); }); rowDrag.to = to; });
  const endRowDrag = e => { if (!rowDrag) return; const d = rowDrag; rowDrag = null; document.body.classList.remove('rowdragging'); d.tb.querySelectorAll(d.sel).forEach(r => r.classList.remove('rowdrag', 'dropb', 'dropa')); if (e.type === 'pointerup' && d.to >= 0) { if (d.sg) moveScn(d.sg, d.to); else moveCapex(d.id, d.to); } };
  document.addEventListener('pointerup', endRowDrag); document.addEventListener('pointercancel', endRowDrag);
  document.addEventListener('keydown', e => { const g = e.target.closest && e.target.closest('.grip'); if (!g || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return; e.preventDefault();
    if (g.dataset.sg) { const kind = g.dataset.sg.split(':')[0], from = Object.keys(kind === 'pub' ? shared : st.saved).indexOf(g.dataset.sg.slice(kind.length + 1)); moveScn(g.dataset.sg, e.key === 'ArrowUp' ? from - 1 : from + 2); return; }
    const it = st.s.capex.find(x => x.id === g.dataset.grip); if (!it) return; const sc0 = st.s.utypes.reduce((a, t) => a + (+t.start || 0) * (+t.price || 0), 0), from = st.s.capex.filter(x => (x.cat || 'Прочее') === (it.cat || 'Прочее') && !(x.auto && sc0 === 0)).indexOf(it); moveCapex(it.id, e.key === 'ArrowUp' ? from - 1 : from + 2); });
  let levT = 0;
  document.addEventListener('input', e => { const t = e.target, bd = t.dataset && t.dataset.bind; if (!bd || bd.indexOf('lev:') !== 0) return; const row = t.closest('.lever'), v = parse(t.value, 'dec1'); if (!row || v === null) return;
    const cl = levCells(levCalc(+bd.split(':')[1], v, st.s, res.k)); row.querySelector('.lb').innerHTML = cl.bar; row.querySelector('.li').innerHTML = cl.inv; row.querySelector('.lp').innerHTML = cl.pb; });
  /* стресс-тест: шкала уровня цен пересчитывает вывод на каждом шаге; поля и шкалы маржи — по окончании ввода */
  document.addEventListener('input', e => { const t = e.target, key = t.dataset && t.dataset.stx; if (!key || t.type !== 'range') return; const v = +t.value / 100;
    if (key === 'k') { (st.s.stress = st.s.stress || {}).k = v; const o = stx(), lab = $('stx-klab'), out = $('stx-out'); if (lab) lab.textContent = trim(v * 100, 1) + ' %'; if (out) out.innerHTML = stxOut(o); }
    else { const lab = $(t.id + '-lab'); if (lab) lab.textContent = Math.round(v * 100) + ' %'; } });
  document.addEventListener('change', e => { const t = e.target, key = t.dataset && t.dataset.stx; if (!key) return; let v;
    if (t.type === 'range') v = +t.value / 100; else { v = parse(t.value, t.dataset.fmt || 'dec1'); if (v === null || !(v >= 0) || (key.indexOf('rr:') === 0 && !(v > 0))) { toast('Впишите число больше нуля'); focusId = t.id; rerenderTab(); return; } }
    stxSet(key, v); focusId = t.id; rerenderTab(); });
  document.addEventListener('change', e => {
    const t = e.target, b = t.dataset && t.dataset.bind; if (t.id === 'scn') { if (t.value !== 'cur') loadScn(t.value); return; } if (t.id === 'imp') { importFile(t); return; } if (!b) return;
    const a = b.split(':'), kind = a[0], id = a[1], field = a[2], f = t.dataset.fmt || 'txt', s = st.s;
    if (kind === 'capex' && field === 'cat') cxOpen.add(t.value);
    let v = t.type === 'checkbox' ? t.checked : (f === 'txt' || f === 'group') ? t.value.trim() : parse(t.value, f);
    if ((kind === 'contrib' || (kind === 'p' && /^p?rr\d\d$/.test(id))) && t.value.trim() === '') v = 0; // пустое поле: взноса нет, цена на полке не задана
    if (kind === 'lev') { if (v === null) { rerender(); return; } st.lev = st.lev || {}; st.lev[id] = v; persist(); clearTimeout(levT); levT = setTimeout(() => { if (st.tab === 'levers') rerender(); }, 220); return; }
    if (v === null || v === '') { toast('Здесь нужно значение'); rerender(); return; }
    if (typeof v === 'number' && v < 0 && !(kind === 'p' && /idx/.test(id))) { toast('Отрицательные значения не подходят'); rerender(); return; }
    if (kind === 'p') { const mt = Meta.by[id], old = s.p[id]; if (old === v) { rerender(); return; } const dv = x => id === 'payout_on' ? (x ? 'да' : 'нет') : mt.opts ? ((mt.opts.find(o => o[0] === x) || [0, x])[1]) : disp(x, mt.fmt); act(`${mt.label}: ${dv(old)} → ${dv(v)}`, () => { s.p[id] = v; }); return; }
    if (kind === 'contrib') { const old = +s.contrib[id] || 0; if (old === v) return; act(`Факт взноса инвестора за ${mLabel(+id)}: ${rub(old)} → ${rub(v)}`, () => { if (v > 0) s.contrib[id] = v; else delete s.contrib[id]; }); return; }
    if (kind === 'mat') { const mt = s.mats.find(x => x.key === id), old = mt[field]; if (old === v) return; act(`${mt.name}, ${FLD[field]}: ${disp(old, f)} → ${disp(v, f)}`, () => { mt[field] = v; }); return; }
    if (kind === 'ut') { const u = s.utypes.find(x => x.id === id), old = u[field]; if (old === v) { rerender(); return; } act(field === 'name' ? `Тип установки переименован: ${old} → ${v}` : `${u.name}, ${FLD[field]}: ${disp(old, f)} → ${disp(v, f)}`, () => { u[field] = v; }); return; }
    const it = s[LIST[kind]].find(x => x.id === id); if (!it) return; if (field === 'pet') v = clamp(v, 0, 1); const old = field === 'pet' && it[field] == null ? 0.5 : it[field];
    if (field === 'day') v = clamp(v, 1, 28); if (field === 'from' && v > it.to) v = it.to; if (field === 'to' && v < it.from) v = it.from;
    if (old === v) { rerender(); return; }
    const who = kind === 'staff' ? (it.name || 'Сотрудник') : kind === 'capex' ? '«' + it.name + '»' : kind === 'batch' ? 'Партия ' + tOf(s, it.type).name + ' ×' + it.qty : 'План продаж с ' + mLabel(it.month), dz = x => field === 'type' ? tOf(s, x).name : disp(x, f);
    act(field === 'name' ? `Переименовано: ${old} → ${v}` : `${who}, ${FLD[field]}: ${dz(old)} → ${dz(v)}`, () => { it[field] = v; });
  });
  function loadScn(val) { fresh = false; if (val.indexOf('web:') === 0) { openWeb(val.slice(4)); return; } const pub = val.indexOf('pub:') === 0, name = val === 'reference' ? defShared() : val.replace(/^(pub|my):/, ''), src = val === 'reference' ? BASE_S : pub ? shared[name] : st.saved[name]; if (!src) return;
    undo.push(JSON.stringify({ s: st.s, journal: st.journal })); st.s = migrate(clone(src)); st.s.name = name; st.journal = []; res = current(); afterChange(); toast('Открыт сценарий «' + name + '»' + (pub ? ' из общих' : '')); }
  function importFile(inp) { const f = inp.files && inp.files[0]; if (!f) return; const rd = new FileReader();
    rd.onload = () => { try { const map = readScnFile(JSON.parse(rd.result)), n = Object.keys(map); if (!n.length) throw 0; n.forEach(k => { st.saved[k] = map[k]; }); persist(); render(); toast('Загружено сценариев: ' + n.length + '. Они в списке «Мои».'); } catch (e) { toast('В файле нет сценариев этой игры'); } inp.value = ''; };
    rd.readAsText(f); }
  async function xlsx() {
    if (!window.ExcelJS) { toast('Не загрузилась библиотека Excel. Проверьте интернет и обновите страницу.'); return; }
    const btn = $('b-xlsx'); btn.disabled = true;
    try {
      const sd = summaryData(), b = window.Xls.build(window.ExcelJS, st.s, res, st.journal.slice().reverse(), { kpi: sd.kpi, inv: sd.inv, years: sd.years });
      let buf = await b.wb.xlsx.writeBuffer(), noCharts = true;
      if (window.JSZip) { const o = await window.Xls.addCharts(window.JSZip, buf, b.charts); buf = o.buf; noCharts = !o.charts; }
      const fname = 'АРКТИКА_' + st.s.name.replace(/[^0-9A-Za-zА-Яа-яЁё-]+/g, '_') + '.xlsx', blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      if (await saveFile(fname, blob)) toast(noCharts ? 'Файл Excel сохранён, но без диаграмм: не загрузилась библиотека. Обновите страницу и выгрузите ещё раз.' : 'Файл Excel сохранён');
    } catch (err) { toast(err && err.code === 'declined' ? 'Сохранение отменено' : 'Не удалось сохранить файл' + (err && err.code ? ': ' + err.code : '')); }
    finally { btn.disabled = false; }
  }
  /* ---------- типографика: предлог не висит в конце строки, тире не уезжает в начало следующей, число не отрывается от единицы ---------- */
  const TY_SHORT = /(^|[\s(«„])(в|во|на|не|ни|и|а|с|со|к|ко|у|о|об|от|до|за|из|по|но|же|ли|бы|то|для|при|без|над|под|про|или) (?=\S)/gi;
  const typoText = v => v.replace(TY_SHORT, '$1$2\u00A0').replace(TY_SHORT, '$1$2\u00A0').replace(/(\S) ([—–])(?= )/g, '$1\u00A0$2').replace(/(\d) (?=(?:%|₽|млн|тыс|л\b|шт|мес|месяц|лет|год|дн|кг|г\b|ч\b))/g, '$1\u00A0');
  function typo(root) { if (!root) return; if (root.nodeType === 3) { const p = root.parentNode; if (p && !(p.closest && p.closest('svg,select,textarea,script,style,input,[contenteditable]'))) { const v = root.nodeValue, w = typoText(v); if (w !== v) root.nodeValue = w; } return; }
    if (root.nodeType !== 1 || root.closest('svg,select,textarea,script,style')) return;
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), list = []; let nd; while ((nd = tw.nextNode())) list.push(nd); list.forEach(typo); }
  try { typo(document.body); new MutationObserver(ms => ms.forEach(mu => mu.addedNodes.forEach(typo))).observe(document.body, { childList: true, subtree: true }); } catch (e) { }
  /* ---------- презентация PDF ---------- */
  const MFULL = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
  function presData() { const s = st.s, p = s.p, k = res.k, m = res.m, sd = summaryData(), sp = sd.sp, c = k.cost, pc0 = v => nf0.format(Math.round(v * 100)) + ' %', r1 = v => nf1.format(v);
    const pbS = k.paybackM ? 'Вложения возвращаются в ' + mLabel(k.paybackM) + ' — на ' + ord(k.paybackM) + ' месяце.' : k.paybackEst ? 'За 5 лет вложения не возвращаются; по текущему темпу это ' + mLabel(k.paybackEst) + '.' : 'Проект не выходит в плюс.';
    const lead = !sp ? `Взносы инвестора в этом сценарии не нужны. ${pbS}` : sp.T >= N ? `Инвестор вносит ${mln(k.invest)} и доплачивает до конца расчёта: за 5 лет проект не начинает покрывать расходы сам. ${pbS}` : `Инвестор вносит ${mln(k.invest)}; последний взнос — ${mLabel(sp.T)}, дальше проект покрывает расходы сам. ${pbS}`;
    const fOn = BT.map((b, i) => i).filter(i => +p['sh' + BT[i][0]] > 0), fl = fOn.map(i => BT[i][1].replace(' л', '')).join(' / ') + ' л'; // форматы, которые продаются
    const units = s.utypes.filter(t => +t.start > 0).map(t => t.start + ' × ' + t.name), bought = s.batches.reduce((q, b) => q + (+b.qty || 0), 0);
    const assume = [
      { title: 'Продукт и цены', col: 0, rows: [['Тара', S.mixOn(p) ? 'Стекло, с ' + mLabel(p.pet_m) + ' ещё и ПЭТ' : dvP('glass', p.glass ? 1 : 0)], ['Доли по литрам: ' + fl, fOn.map(i => pc0(+p['sh' + BT[i][0]])).join(' / ')], ['Цена с завода с НДС: ' + fl, fOn.map(i => nf0.format(+p['p' + BT[i][0]])).join(' / ') + ' ₽'], ['Материалы на бутылку: ' + fl, fOn.map(i => r1(c.m[i])).join(' / ') + ' ₽']] },
      { title: 'Производство', col: 1, rows: [['Установки очистки на старте', units.join(', ') || 'нет'], ['Докупка установок', bought ? bought + ' шт., ' + s.batches.length + ' ' + plur(s.batches.length, 'партия', 'партии', 'партий') : 'не планируется'], ['Мощность очистки в ' + ENDL, pcs(m.cap_l[N - 1]) + ' л в месяц'], ['Линия розлива', pcs(p.bph) + ' бутылок в час, ' + p.hours + ' ч × ' + p.shifts + ' ' + plur(p.shifts, 'смена', 'смены', 'смен')], ['Наибольшая загрузка линии', pc0(k.maxUtil)]] },
      { title: 'Продажи', col: 0, rows: [['Первый месяц продаж', mLabel(p.start_m)], ['План продаж в ' + ENDL, pcs(m.plan_l[N - 1]) + ' л в месяц'], ['Продаём от плана', pc0(p.caution)], ['Оплата покупателей', pc0(p.defer) + ' выручки приходит в следующем месяце']] },
      { title: 'Расходы', col: 1, rows: [['Штат', 'до ' + k.headMax + ' ' + plur(k.headMax, 'человека', 'человек', 'человек') + ', ФОТ ' + mln(m.staff[N - 1]) + ' в месяц'], ['Аренда', rub(p.rent) + ' в месяц'], ['Логистика и бонусы сетям', dvP('logist', p.logist) + ' выручки'], ['Маркетинг', dvP('mkt_pct', p.mkt_pct) + ' выручки и ' + mln(p.mkt_launch) + ' на запуск']] },
      { title: 'Налоги и деньги', col: 2, rows: [['УСН «доходы минус расходы»', dvP('usn_rate', p.usn_rate) + ', не меньше ' + dvP('usn_min', p.usn_min) + ' поступлений'], ['НДС на УСН', dvP('vat_rate', p.vat_rate) + ' после ' + mln(p.vat_thr) + ' поступлений за год'], ['Налоговый режим', k.osnM ? 'с ' + mLabel(k.osnM) + ' общий: НДС ' + dvP('osn_vat', p.osn_vat) + ', налог на прибыль ' + dvP('osn_tax', p.osn_tax) : k.vat7M ? 'УСН; с ' + mLabel(k.vat7M) + ' НДС ' + dvP('vat7_rate', p.vat7_rate) : 'УСН весь срок'], ['Индексация', 'с ' + mLabel(p.idx_m) + ': цены +' + pc0(p.price_idx) + ', затраты +' + pc0(p.cost_idx) + ', ' + (p.idx_rep ? 'каждый год' : 'один раз')], ['Резерв на непредвиденное', dvP('contingency', p.contingency) + ' к вложениям'], ['Неснижаемый остаток на счёте', p.reserve_m + ' мес. постоянных расходов'], ['Возврат свободных денег инвестору', p.payout_on ? (k.firstPayoutM ? 'с ' + mLabel(k.firstPayoutM) : 'нет выплат за период') : 'нет']] }];
    return { name: s.name, today: new Date().toLocaleDateString('ru-RU'), period: MFULL[MONTHS[0].m] + ' ' + MONTHS[0].y + ' — ' + MFULL[MONTHS[N - 1].m] + ' ' + MONTHS[N - 1].y, lead,
      k: { invest: k.invest, lastInv: k.lastInvM ? mLabel(k.lastInvM) : '', pbN: k.paybackM || 0, pbLabel: k.paybackM ? mLabel(k.paybackM) : '', pbYear: k.paybackM ? MONTHS[k.paybackM - 1].y : 0, pbEst: k.paybackEst ? mLabel(k.paybackEst) : '', irr: k.irr, profit: k.profitTotal, ebitda: k.ebitdaTotal, ebm: k.ebm, rev: k.revTotal,
        minCash: k.minCash, minCashDate: res.calendar.dateOf(k.minCashDay).text, cumEnd: k.cumEnd, cashEnd: k.cashEnd, payout: k.payout, ebLabel: k.ebitdaM ? mLabel(k.ebitdaM) : '' },
      inv: sd.inv, invNote: sp ? 'Тара и материалы — вместе с запасом на складе. Часть расходов проект уже закрыл деньгами покупателей, поэтому они вычтены.' + (sp.capAfter > 500 ? ' Вложения после ' + mLabel(sp.T) + ' — ' + mln(sp.capAfter) + ' — оплачиваются из денег самого проекта.' : '') : '',
      years: sd.years, months: MONTHS.map(x => ({ y: x.y, m: x.m, label: x.label })), s: { cf: m.cf, cum: m.cum_cf, cash: m.cash, invCum: m.inv_cum, rev: m.rev_net, opex: m.opex, ebitda: m.ebitda }, assume }; }
  const loadScript = url => new Promise((ok, no) => { const sc = document.createElement('script'); sc.src = url; sc.onload = ok; sc.onerror = no; document.head.appendChild(sc); });
  async function pdf() {
    const btn = $('b-pdf'); btn.disabled = true;
    try {
      if (!(window.jspdf && window.jspdf.jsPDF)) { try { await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.2/jspdf.umd.min.js'); } catch (e) { } }
      if (!(window.jspdf && window.jspdf.jsPDF)) { toast('Не загрузилась библиотека PDF. Проверьте интернет и обновите страницу.'); return; }
      const doc = window.Pres.build(window.jspdf.jsPDF, window.PresFont, presData()), blob = doc.output('blob');
      if (await saveFile('АРКТИКА_' + st.s.name.replace(/[^0-9A-Za-zА-Яа-яЁё-]+/g, '_') + '_презентация.pdf', blob)) toast('Презентация сохранена: 8 слайдов');
    } catch (err) { toast(err && err.code === 'declined' ? 'Сохранение отменено' : 'Не удалось собрать презентацию' + (err && err.code ? ': ' + err.code : '')); if (!(err && err.code)) console.error(err); }
    finally { btn.disabled = false; }
  }
  /* после смены вкладки при прилипшем меню — к началу вкладки */
  function tabTop() { const sb = $('sbar'), off = sb.hidden ? 0 : sb.offsetHeight, r = $('tabcard').getBoundingClientRect(); if (r.top < off) window.scrollBy(0, r.top - off); }
  document.addEventListener('click', e => {
    const mo = $('more'); if (mo.open && !e.target.closest('#more summary')) mo.open = false;
    document.querySelectorAll('details.qd[open]').forEach(x => { if (!x.contains(e.target)) x.open = false; });
    const t = e.target.closest('[data-act]'); if (!t) return; const a = t.dataset.act.split(':'), s = st.s, p = s.p;
    switch (a[0]) {
      case 'tab': st.tab = a[1]; ui.last[grpOf(a[1])[0]] = a[1]; saveUi(); persist(); renderTabs(); tabTop(); break;
      case 'grp': { const g = GROUPS.find(x => x[0] === a[1]); if (!g) break; st.tab = g[2].includes(ui.last[g[0]]) ? ui.last[g[0]] : g[2][0]; persist(); renderTabs(); tabTop(); break; }
      case 'ui': if (a[1] === 'miss') { if (ui.miss) closeThen([$('missions').querySelector('.misslist')], () => { ui.miss = false; saveUi(); renderScore(); }); else { ui.miss = true; saveUi(); reveal = 'miss'; renderScore(); reveal = null; } } else if (a[1] === 'hint') { ui.hint = true; saveUi(); $('draghint').hidden = true; } else { ui[a[1]] = !ui[a[1]]; saveUi(); renderTimeline(); } break;
      case 'zoom': st.zoom = a[1]; stopPlay(); persist(); renderTimeline(); $('tl-scroll').scrollLeft = 0; break;
      case 'play': play(); break;
      case 'theme': theme = theme === 'dark' ? 'light' : 'dark'; try { localStorage.setItem(TKEY, theme); } catch (x) { } applyTheme(); render(); break;
      case 'pan': { const sc = $('tl-scroll'); stopPlay(); sc.scrollBy({ left: +a[1] * sc.clientWidth * 0.8, behavior: 'smooth' }); break; }
      case 'undo': if (undo.length) { const o = JSON.parse(undo.pop()), was = res.k; st.s = o.s; st.journal = o.journal; res = current(); mv = { t: Date.now(), from: was }; persist(); render(); toast('Ход отменён'); } break;
      case 'reset': loadScn('reference'); break;
      case 'open': loadScn(a.slice(1).join(':')); break;
      case 'save': $('savebox').hidden = false; $('b-save').hidden = true; $('scnname').value = s.name === defShared() ? '' : s.name; $('b-savepub').hidden = !remote.on; $('scncode').hidden = !(remote.on && remote.needCode); $('scncode').value = lsGet('vodaGame.team'); $('scnname').focus(); break;
      case 'savecancel': $('savebox').hidden = true; $('b-save').hidden = false; break;
      case 'saveok': case 'savepub': { const n = $('scnname').value.trim(); if (!n || n === 'База') { toast('Дайте сценарию своё название'); break; }
        const code = $('scncode').hidden ? '' : $('scncode').value.trim(); if (a[0] === 'savepub' && remote.needCode && !code) { toast('Впишите код команды'); break; }
        s.name = n; st.saved[n] = clone(s); persist();
        if (a[0] === 'savepub') { render(); $('savebox').hidden = false; $('b-save').hidden = true; webPublish(n, code, $('b-savepub')); break; }
        $('savebox').hidden = true; $('b-save').hidden = false; render(); toast('Сценарий «' + n + '» сохранён'); break; }
      case 'delscn': if (st.saved[s.name]) { const n = s.name; delete st.saved[n]; persist(); render(); toast('Сценарий «' + n + '» удалён из сохранённых'); } break;
      case 'xlsx': xlsx(); break;
      case 'pdf': pdf(); break;
      case 'clearj': st.journal = []; persist(); renderTabs(); break;
      case 'tm': st.tmAll = a[1] === '1'; renderTabs(); break;
      case 'tmtbl': st.tmTbl = !st.tmTbl; renderTabs(); break;
      case 'pu': if (a[1] === 'per' || a[1] === 'view') { PU[a[1]] = a[2]; focusId = 'pu-' + a[1] + '-' + a[2]; rerenderTab(); } break;
      case 'pusel': PU.sel = a[1]; focusId = 'pu-sel-' + a[1]; rerenderTab(); break;
      case 'putbl': PU.tbl = !PU.tbl; focusId = 'pu-tbl'; rerenderTab(); break;
      case 'sxk': { const o = stx(), lim = stxCalc(o).lim, v = a[1] === 'T' ? (lim.kT == null ? null : Math.ceil(lim.kT * 1000 - 1e-9) / 1000) : 1; if (v == null) break; stxSet('k', v); focusId = a[1] === 'T' ? 'sx-toT' : 'sx-to100'; rerenderTab(); break; }
      case 'sxgrid': stxCalc(stx()).gridOn = !STC.gridOn; focusId = 'sx-grid'; rerenderTab(); break;
      case 'sxreset': if (s.stress) { delete s.stress; persist(); } focusId = 'sx-reset'; rerenderTab(); toast('Вводные стресс-теста сброшены'); break;
      case 'sxapply': { const o = stx(), cur = S.stress(s, o), rate = cur.res.m.vat_rate[N - 1], SK = S.skus(s.p).filter(z => +s.p[z.sk] > 0), glassOn = !!s.p.glass, petOn = !s.p.glass || S.mixOn(s.p);
        act('Стресс-тест перенесён в сценарий: цены на полке ' + trim(o.k * 100, 1) + ' % от максимальных, маржа канала ' + [glassOn ? Math.round(o.mg * 100) + ' %' : '', petOn ? Math.round(o.mp * 100) + ' %' : ''].filter(Boolean).join(' и '), z => {
          SK.forEach(x => { z.p[x.rk] = Math.round(o.rr[x.id] * o.k); z.p[x.pk] = Math.round(S.stressNet(o, x) * (1 + rate)); if (x.mat === 'g') z.p['gb' + x.f[0]] = o.gb[x.f[0]]; });
          if (glassOn) z.p.gcap = o.gcap; if (petOn) { z.p.pf_kg = o.pf_kg; if (z.p.usd > 0) z.p.cap_usd = +(o.pcap / (z.p.usd * (1 + z.p.cap_vat))).toFixed(4); } }); break; }
      case 'gocx': st.tab = 'capex'; ui.last.prod = 'capex'; saveUi(); cxOpen.add('Установки очистки'); persist(); reveal = 'cx:Установки очистки'; renderTabs(); reveal = null; tabTop(); break;
      case 'tara': { const v = +a[1] === 2 ? 2 : +a[1] ? 1 : 0, cur = s.p.glass ? (S.mixOn(s.p) ? 2 : 1) : 0, NM = ['ПЭТ-бутылка', 'Стеклянная бутылка', 'Стекло + ПЭТ']; if (cur === v) break; TV = 'g'; focusId = 'tara-' + v;
        act('Тара: ' + NM[cur] + ' → ' + NM[v], z => { z.p.glass = v ? 1 : 0; z.p.mix = v === 2 ? 1 : 0; }); break; }
      case 'tv': TV = a[1] === 'p' ? 'p' : 'g'; focusId = 'tv-' + TV; rerenderTab(); break;
      case 'gopet': TV = 'p'; st.tab = 'sales'; ui.last.sales = 'sales'; saveUi(); persist(); renderTabs(); tabTop(); break;
      case 'info': { const tb = st.tab; if (infoOpen.has(tb)) closeThen($('panel').querySelectorAll('.intro .more'), () => { infoOpen.delete(tb); if (st.tab === tb) renderTabs(); }); else { infoOpen.add(tb); reveal = 'info'; renderTabs(); reveal = null; } break; }
      case 'cx': { const cat = capCats(s)[+a[1]]; if (!cat || e.target.closest('input,select')) break;
        if (cxOpen.has(cat)) closeThen(t.parentNode.querySelectorAll('tr.sub'), () => { cxOpen.delete(cat); if (st.tab === 'capex') renderTabs(); }); else { cxOpen.add(cat); reveal = 'cx:' + cat; renderTabs(); reveal = null; } break; }
      case 'cxall': { const used = capCats(s), all = used.every(cat => cxOpen.has(cat));
        if (all) closeThen($('panel').querySelectorAll('tr.sub'), () => { used.forEach(cat => cxOpen.delete(cat)); if (st.tab === 'capex') renderTabs(); }); else { used.forEach(cat => cxOpen.add(cat)); reveal = 'cxall'; renderTabs(); reveal = null; } break; }
      case 'rev': { const kind = a[1], id = a[2], field = a[3], r = baseOf(kind, id, field); if (!r || r.added) break; const f = kind === 'p' ? Meta.by[id].fmt : ({ salary: 'money', amount: 'money', ship: 'money', price: 'money', from: 'month', to: 'month', month: 'month', first: 'month', group: 'group', reserve: 'bool' }[field] || 'int');
        const sh = v => kind === 'p' ? dvP(id, v) : (field === 'name' || field === 'cat') ? v : field === 'type' ? tOf(BASE_S, v).name : disp(v, f);
        if (kind === 'p') act(`Возврат к 150+50 — ${Meta.by[id].label}: ${sh(r.cur)} → ${sh(r.base)}`, () => { s.p[id] = BASE_S.p[id]; });
        else if (kind === 'ut') { const un = s.utypes.find(x => x.id === id); act(`Возврат к 150+50 — ${un.name}, ${FLD[field]}: ${sh(r.cur)} → ${sh(r.base)}`, () => { un[field] = r.base; }); }
        else if (kind === 'mat') { const mt = s.mats.find(x => x.key === id); act(`Возврат к 150+50 — ${mt.name}, ${FLD[field]}: ${sh(r.cur)} → ${sh(r.base)}`, () => { mt[field] = r.base; }); }
        else if (kind === 'contrib') act(`Возврат к 150+50 — факт взноса за ${mLabel(+id)} убран`, () => { delete s.contrib[id]; });
        else { const it = s[kind === 'batch' ? 'batches' : kind].find(x => x.id === id), b = kind === 'batch' ? BASE_S.batches.find(x => x.id === id) : DIFF[kind].get(id); act(`Возврат к 150+50 — ${it.name || 'План продаж'}, ${FLD[field] || field}: ${sh(r.cur)} → ${sh(r.base)}`, () => { it[field] = b[field]; }); }
        break; }
      case 'revadd': { const L = a[1] === 'batch' ? 'batches' : a[1], arr = s[L], it = arr.find(x => x.id === a[2]); if (!it) break; act('Возврат к 150+50 — убрана строка, которой нет в 150+50: ' + (it.name || (L === 'batches' ? tOf(s, it.type).name + ' ×' + it.qty : 'план с ' + mLabel(it.month))), () => { arr.splice(arr.indexOf(it), 1); }); break; }
      case 'revdel': { const L = a[1], list = DIFF.removed[L].slice(); if (!list.length) break; act('Возврат к 150+50 — возвращены убранные строки: ' + list.map(b => b.name || mLabel(b.month)).join('; '), () => { list.forEach(b => { s[L].push(clone(b)); if (L === 'capex') cxOpen.add(b.cat || 'Прочее'); }); }); break; }
      case 'tok': { const v = ($('ghtok').value || '').trim(); if (!v) { toast('Вставьте токен в поле'); break; } try { localStorage.setItem(TOKKEY, v); } catch (x) { } renderTabs(); toast('Токен сохранён в этом браузере'); break; }
      case 'tokdel': try { localStorage.removeItem(TOKKEY); } catch (x) { } renderTabs(); toast('Токен удалён из браузера'); break;
      case 'pub1': { const n = a.slice(1).join(':'), src = st.saved[n]; if (!src) break; const map = Object.assign({}, shared); map[n] = clone(src); t.disabled = true; publish(map, 'Общий сценарий: ' + n).then(ok => { if (ok) { render(); toast('«' + n + '» опубликован. Остальные увидят его через одну-две минуты.'); } else t.disabled = false; }); break; }
      case 'rn': scnEdit = a.slice(1).join(':'); scnArm = ''; renderTabs(); setTimeout(() => { const e = $('rn-inp'); if (e) { e.focus(); e.select(); } }, 0); break;
      case 'rnno': scnEdit = ''; renderTabs(); break;
      case 'rnok': { const kind = scnEdit.split(':')[0], from = scnEdit.slice(kind.length + 1), inp = $('rn-inp'), to = inp ? inp.value.trim().replace(/\s+/g, ' ') : ''; if (!from) break;
        if (!to || to === from) { scnEdit = ''; renderTabs(); break; }
        if (to === 'База') { toast('Выберите другое название'); break; }
        if ((kind === 'pub' ? shared : st.saved)[to]) { toast('Сценарий «' + to + '» уже есть — выберите другое название'); break; }
        if (kind === 'my') { if (!st.saved[from]) { scnEdit = ''; renderTabs(); break; } st.saved = renKey(st.saved, from, to); st.saved[to].name = to; if (s.name === from) s.name = to; scnEdit = ''; persist(); render(); toast('«' + from + '» теперь называется «' + to + '»'); break; }
        if (!shared[from]) { scnEdit = ''; renderTabs(); break; }
        { const map = renKey(shared, from, to); map[to] = clone(map[to]); map[to].name = to; t.disabled = true;
          publish(map, 'Переименован общий сценарий: ' + from + ' → ' + to).then(ok => { if (ok) { scnEdit = ''; if (st.s.name === from) st.s.name = to; persist(); render(); toast('Общий сценарий переименован в «' + to + '». Остальные увидят это через одну-две минуты.'); } else t.disabled = false; }); }
        break; }
      case 'scdel': scnArm = a.slice(1).join(':'); scnEdit = ''; renderTabs(); break;
      case 'scdelno': scnArm = ''; renderTabs(); break;
      case 'scdelok': { const kind = a[1], n = a.slice(2).join(':'); scnArm = '';
        if (kind === 'my') { if (st.saved[n]) { delete st.saved[n]; persist(); render(); toast('Сценарий «' + n + '» удалён из этого браузера'); } else renderTabs(); break; }
        if (!shared[n]) { renderTabs(); break; }
        { const map = Object.assign({}, shared); delete map[n]; t.disabled = true; publish(map, 'Убран общий сценарий: ' + n).then(ok => { render(); if (ok) toast('Общий сценарий «' + n + '» удалён. У остальных он исчезнет через одну-две минуты.'); }); }
        break; }
      case 'unpub': { const n = a.slice(1).join(':'), map = Object.assign({}, shared); delete map[n]; t.disabled = true; publish(map, 'Убран общий сценарий: ' + n).then(ok => { if (ok) { render(); toast('«' + n + '» убран из общих'); } else t.disabled = false; }); break; }
      case 'expscn': { const map = Object.assign({}, st.saved); if (!Object.keys(map).length) { toast('Сначала сохраните хотя бы один сценарий'); break; } saveFile('scenarios.json', new Blob([scnFile(map)], { type: 'application/json' })).then(ok => { if (ok) toast('Файл со сценариями сохранён'); }).catch(() => toast('Сохранение отменено')); break; }
      case 'impscn': $('imp').click(); break;
      case 'webdel': webHide(a.slice(1).join(':'), t); break;
      case 'admsave': lsSet('vodaGame.admin', ($('admcode').value || '').trim()); renderTabs(); toast('Код владельца сохранён в этом браузере'); break;
      case 'sharelink': pack(st.s).then(code => { shareUrl = location.origin + location.pathname + '#s=' + code; renderTabs(); const inp = $('shareurl'); if (inp) selText(inp); if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(shareUrl).then(() => toast('Ссылка скопирована'), () => toast('Ссылка ниже — выделите и скопируйте её')); else toast('Ссылка ниже — выделите и скопируйте её'); }); break;
      case 'lever': { clearTimeout(levT); const i = +a[1], v = levVal(i); if (!v) { toast('Впишите значение рычага'); break; } act('Рычаг: ' + levText(i, s), z => LEVERS[i].f(z, v)); break; }
      case 'plancap': { const b = s.batches.find(x => x.id === a[1]); if (!b) break; const mo = Math.max(b.month, p.start_m), cap = Math.round(capAt(s, mo)); act(`План продаж с ${mLabel(mo)} поднят до мощности: ${pcs(cap)} л в месяц`, () => { const ex = s.plan.find(q => q.month === mo); if (ex) ex.liters = cap; else s.plan.push({ id: newId(), month: mo, liters: cap }); }); break; }
      case 'add':
        if (a[1] === 'staff') act('Добавлен сотрудник: Новый сотрудник, 60 000 ₽', () => { s.staff.push({ id: newId(), name: 'Новый сотрудник', group: 'prod', salary: 60000, from: Math.max(1, p.start_m - 1), to: N }); });
        if (a[1] === 'capex') { const cat = (a[2] !== undefined && capCats(s)[+a[2]]) || 'Прочее', nid = newId(); cxOpen.add(cat); focusId = 'cx-' + nid + '-name';
          act(`Добавлена строка вложений в раздел «${cat}» (сумма пока 0)`, () => { s.capex.push({ id: nid, cat, name: 'Новая строка', amount: 0, month: 2, day: 10, reserve: true, auto: null }); }); }
        if (a[1] === 'batch') { const u = tOf(s, a[2]); act('Добавлена партия: 10 × ' + u.name + ', запуск ' + mLabel(10), () => { s.batches.push({ id: newId(), type: a[2], qty: 10, month: 10 }); }); }
        if (a[1] === 'plan') { const last = s.plan.slice().sort((x, y) => y.month - x.month)[0], mo = Math.min(N, last.month + 6); act('Добавлен уровень плана продаж с ' + mLabel(mo), () => { const it = { id: newId(), month: mo, liters: last.liters }; if (last.pet != null) it.pet = last.pet; s.plan.push(it); }); }
        break;
      case 'del': { const arr = s[LIST[a[1]]], it = arr.find(x => x.id === a[2]); if (!it) break;
        const txt = a[1] === 'staff' ? 'Убран сотрудник: ' + it.name + ', ' + rub(it.salary) : a[1] === 'capex' ? 'Убрана покупка «' + it.name + '», ' + rub(it.amount) : a[1] === 'batch' ? 'Убрана партия ' + tOf(s, it.type).name + ' ×' + it.qty + ' (' + mLabel(it.month) + ')' : 'Убран уровень плана продаж с ' + mLabel(it.month);
        act(txt, () => { arr.splice(arr.indexOf(it), 1); }); break; }
      case 'copypub': { const i = $('puburl'); selText(i); if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(pubUrl).then(() => toast('Ссылка скопирована'), () => toast('Выделите ссылку и скопируйте')); break; }
    }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches && e.target.matches('input[data-bind]')) e.target.blur(); if (e.key === 'Enter' && e.target.id === 'scnname') document.querySelector('[data-act="saveok"]').click();
    if (e.target.id === 'rn-inp') { if (e.key === 'Enter') { e.preventDefault(); const b = document.querySelector('[data-act="rnok"]'); if (b) b.click(); } else if (e.key === 'Escape') { scnEdit = ''; renderTabs(); } } });
  $('projectStart').addEventListener('change', e => {
    const value = e.target.value + '-01';
    if (S.calendar(value).start !== value) { renderHeader(); toast('Укажите месяц и год старта'); return; }
    if (value === res.calendar.start) return;
    fresh = false;
    stopPlay(); curDay = null;
    act('Дата старта проекта — ' + S.calendar(value).MONTHS[0].label, s => { s.projectStart = value; });
  });
  initTimelineEvents(); render(); loadShared(); loadRemote(); openFromHash();
  /* липкая строка итогов: видна, когда табло ушло за верхний край */
  if (window.IntersectionObserver) new IntersectionObserver(es => { const en = es[es.length - 1]; $('sbar').hidden = en.isIntersecting || en.boundingClientRect.top >= 0; }, { threshold: 0 }).observe($('score'));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(renderTimeline);
})();
