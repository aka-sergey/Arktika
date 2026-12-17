/* ===== РАСЧЁТНОЕ ЯДРО: сценарий -> помесячный расчёт (как в Excel) + подневная раскладка ===== */
(function (g) {
  const N = 60, DEFAULT_START = '2027-02-01';
  const MON = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
  function calendar(value) {
  const start = /^(19|20|21)\d{2}-(0[1-9]|1[0-2])-01$/.test(value) ? value : DEFAULT_START;
  const Y0 = +start.slice(0,4), M0 = +start.slice(5,7) - 1;
  const MONTHS = [];
  { let d0 = 0;
    for (let i = 1; i <= N; i++) {
      const d = new Date(Date.UTC(Y0, M0 + i - 1, 1)), y = d.getUTCFullYear(), m = d.getUTCMonth();
      const nd = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
      MONTHS.push({ i, y, m, nd, d0, label: MON[m] + ' ' + y, short: MON[m] }); d0 += nd;
    } }
  const DAYS = MONTHS[N - 1].d0 + MONTHS[N - 1].nd;
  const dayOf = (i, dom) => { const mm = MONTHS[i - 1]; return mm.d0 + Math.min(Math.max(1, dom), mm.nd) - 1; };
  const dateOf = (day) => { let k = 0; while (k < N - 1 && MONTHS[k + 1].d0 <= day) k++; const mm = MONTHS[k]; return { i: mm.i, dom: day - mm.d0 + 1, y: mm.y, m: mm.m, text: (day - mm.d0 + 1) + ' ' + MON[mm.m] + ' ' + mm.y }; };
  return { start, MONTHS, DAYS, dayOf, dateOf };
  }
  const { MONTHS, DAYS, dayOf, dateOf } = calendar();
  let uid = 1; const id = () => 'x' + (uid++);

  function defaults() {
    return {
      projectStart: DEFAULT_START, name: 'База', h: N, // h — горизонт, на котором сценарий создан (старые, на 26 месяцев, переводятся при открытии)
      p: {
        k_use: 0.95, days: 30, lead: 2,
        bph: 1000, hours: 8, shifts: 1, wdays: 21, eff: 0.85,
        start_m: 4, first_share: 0.5, ramp1: 0.30, ramp2: 1, ramp3: 1, caution: 1,
        sh03: 0.16, sh05: 0.46, sh07: 0, sh10: 0.38, p03: 100, p05: 160, p07: 190, p10: 220, defer: 0.5, fg_days: 0,
        rr03: 0, rr05: 0, rr07: 0, rr10: 0, // цена на полке (рекомендованная розничная): 0 — не задана. В деньгах сценария не участвует, нужна вкладке «Структура цены»
        am_eq: 5, am_rep: 7, am_mold: 3, // сроки амортизации, лет: оборудование, ремонт, пресс-формы — тоже только для «Структуры цены»
        usd: 84, cap_usd: 0.178, cap_vat: 0.22, w03: 37, w05: 43, w07: 49, w10: 55, pf_kg: 320, label: 9.4, chz: 0.6, pack: 0.5, // этикетка и код «Честного знака» — отдельно; вместе те же 10 ₽, что были одной строкой
        waste: 0.02, energy: 9, logist: 0.08, returns: 0.005, mkt_pct: 0.03, mkt_launch: 1500000, mkt_start: 2, mkt_n: 3,
        pilots: 120000, pilots_m: 4,
        tax_k: 1.13, rent: 350000, rent_start: 1, maint: 250000, maint_start: 3, other: 133000, other_start: 1,
        idx_m: 15, idx_rep: 0, cost_idx: 0.08, price_idx: 0.05, contingency: 0.10,
        vat_thr: 20000000, vat_rate: 0.05, usn_rate: 0.05, usn_min: 0.01, vat7_thr: 250000000, vat7_rate: 0.07, usn_lim: 450000000, osn_vat: 0.22, osn_tax: 0.25, osn_in: 0.8,
        reserve_m: 1, payout_on: 0, payout_keep: 3,
        pal_w: 800, pal_h: 1600, pal_kg: 1000, d03: 60, h03: 170, pk03: 12, d05: 65, h05: 215, pk05: 12, d07: 82, h07: 232, pk07: 6, d10: 82, h10: 270, pk10: 6,
        pallet_price: 450, stretch_per: 0.35, stretch_price: 300,
        // тара: 0 — ПЭТ (преформа + выдув), 1 — стекло (готовая бутылка). Цены и вес стекла — оценки, уточнить у поставщика
        glass: 0, tray: 0,
        /* две тары сразу: mix = 1 (и glass = 1) — стекло с первого месяца продаж, ПЭТ добавляется с месяца pet_m. У ПЭТ свои доли по объёмам (psh), отпускные цены (pp),
           и цены на полке (prr). План продаж один, общий: у каждого его уровня есть доля ПЭТ в литрах (поле pet, по умолчанию половина) — с месяца pet_m
           эта доля плана уходит в ПЭТ, остальное в стекло; до pet_m весь план — стекло. Пока mix = 0, ничего из этого в расчёте не участвует */
        mix: 0, pet_m: 13, psh03: 0, psh05: 0.6, psh07: 0, psh10: 0.4, pp03: 50, pp05: 70, pp07: 90, pp10: 110, prr03: 0, prr05: 0, prr07: 0, prr10: 0,
        gb03: 14, gb05: 17, gb07: 21.24, gb10: 30, gw03: 220, gw05: 300, gw07: 400, gw10: 520, gcap: 3.5,
        gd03: 60, gh03: 170, gpk03: 12, gd05: 65, gh05: 215, gpk05: 12, gd07: 82, gh07: 232, gpk07: 6, gd10: 82, gh10: 270, gpk10: 6
      },
      // пилотные: собираются по этапам, стоимость — детальными строками во «Вложениях», поэтому цена здесь 0 и в автоматические строки они не попадают
      utypes: [{ id: 'A', name: 'ТИП-А30', l: 30, price: 480000, start: 30 }, { id: 'B', name: 'ТИП-Б130', l: 130, price: 900000, start: 0 }, { id: 'P', name: 'Пилотные', l: 30, price: 0, start: 0, pilot: true }],
      staff: [
        ['Директор', 'office', 200000, 1], ['Продажи', 'office', 120000, 1], ['Бухгалтер', 'office', 90000, 1], ['Закупки и логистика', 'office', 90000, 1],
        ['Начальник производства — технолог', 'prod', 120000, 3], ['Оператор линии 1', 'prod', 65000, 3], ['Оператор линии 2', 'prod', 65000, 3],
        ['Оператор водоподготовки', 'prod', 60000, 3], ['Лаборант', 'prod', 55000, 3], ['Кладовщик', 'prod', 50000, 3], ['Грузчик 1', 'prod', 42500, 3], ['Грузчик 2', 'prod', 42500, 3]
      ].map(a => ({ id: id(), name: a[0], group: a[1], salary: a[2], from: a[3], to: N })),
      capex: [
        ['Линии розлива', 'Линии выдува и розлива — аванс 30 %', 2646000, 1, 10, true],
        ['Линии розлива', 'Линии — остаток 70 %', 6174000, 2, 10, true],
        ['Линии розлива', 'Линии — таможня, ввозной НДС, брокер, доставка до Иваново', 4688600, 3, 15, true],
        ['Установки очистки', 'Установки очистки на старте — 50 % при заказе', 0, 1, 10, true, 'units0'],
        ['Установки очистки', 'Установки очистки на старте — 50 % при поставке', 0, 3, 10, true, 'units0'],
        ['Ремонт', 'Ремонт помещения под пищевое производство (стены, пол, зонирование, канализация)', 1500000, 2, 20, true],
        ['Ремонт', 'Электромонтаж: щиты, кабельные трассы, подключение оборудования', 400000, 2, 20, true],
        ['Ремонт', 'Кондиционирование и вентиляция цеха', 600000, 2, 20, true],
        ['Вспомогательное оборудование цеха', 'Накопительные ёмкости 3 м³ с насосами и обвязкой, 2 шт', 340000, 2, 20, true],
        ['Вспомогательное оборудование цеха', 'Линия групповой термоусадочной упаковки (трей-формер + термотоннель)', 1800000, 2, 20, true],
        ['Вспомогательное оборудование цеха', 'Штабелёр электрический самоходный', 450000, 2, 20, true],
        ['Вспомогательное оборудование цеха', 'Тележки гидравлические, 2 шт', 50000, 2, 20, true],
        ['Вспомогательное оборудование цеха', 'Обмотчик паллет (стрейч) и стреппинг-инструмент', 250000, 2, 20, true],
        ['Вспомогательное оборудование цеха', 'Паллеты оборотные для склада, 100 шт', 120000, 3, 20, true],
        ['Вспомогательное оборудование цеха', 'Стеллажи складские', 300000, 2, 20, true],
        ['Вспомогательное оборудование цеха', 'Собственная лаборатория (pH, TDS, мутномер, микробиология)', 1200000, 2, 20, true],
        ['Вспомогательное оборудование цеха', 'Озонаторы и бактерицидные лампы', 100000, 2, 20, true],
        ['Вспомогательное оборудование цеха', 'Компрессор 30 бар с осушителем (если не входит в линию)', 0, 2, 20, true],
        ['Пресс-формы', 'Пресс-форма крышки (1 500 $ + НДС 22 %)', 153720, 2, 10, true],
        ['Пресс-формы', 'Пресс-форма бутылки 0,3 л', 0, 2, 10, true], ['Пресс-формы', 'Пресс-форма бутылки 0,5 л', 0, 2, 10, true], ['Пресс-формы', 'Пресс-форма бутылки 0,75 л', 0, 2, 10, true], ['Пресс-формы', 'Пресс-форма бутылки 1,0 л', 0, 2, 10, true],
        ['Пресс-формы', 'Пресс-форма преформы у литейщика (если нужен нестандартный вес)', 0, 2, 10, true],
        ['Техника и мебель', 'Компьютеры и ноутбуки, 5 шт', 350000, 1, 20, true],
        ['Техника и мебель', 'МФУ, 2 шт', 80000, 1, 20, true],
        ['Техника и мебель', 'Мебель офиса и лаборатории', 300000, 1, 20, true],
        ['Техника и мебель', 'Сейф', 30000, 1, 20, true],
        ['Техника и мебель', 'Видеонаблюдение (16 камер, регистратор)', 250000, 2, 20, true],
        ['Техника и мебель', 'Охранная и пожарная сигнализация', 200000, 2, 20, true],
        ['Техника и мебель', 'Сканеры для «Честного знака», 2 шт', 120000, 3, 20, true],
        ['Разрешения и бренд', 'Промдизайн бутылки и бренд-айдентика', 300000, 2, 20, true],
        ['Разрешения и бренд', 'Товарный знак (пошлины и юрист)', 60000, 2, 20, true],
        ['Разрешения и бренд', 'Декларация соответствия и протоколы испытаний', 150000, 3, 20, true],
        ['Разрешения и бренд', 'Разработка и внедрение ХАССП', 150000, 3, 20, true],
        ['Разрешения и бренд', 'Регистрация в «Честном знаке», интеграция с 1С и линией', 100000, 3, 20, true],
        ['Прочее', 'Спецодежда, 15 комплектов', 120000, 3, 20, true],
        ['Прочее', 'Бренд-стойки для точек продаж, 20 шт', 300000, 4, 20, true],
        ['Прочее', 'Депозит по аренде', 532500, 1, 5, false],
        ['Прочее', 'Вход в Азбуку Вкуса (листинг, маркетинг)', 1500000, 12, 10, false]
      ].map(a => ({ id: id(), cat: a[0], name: a[1], amount: a[2], month: a[3], day: a[4], reserve: a[5], auto: a[6] || null })),
      batches: [],
      plan: [{ id: id(), month: 1, liters: 25650 }],
      mats: [
        { key: 'cap', name: 'Крышки', unit: 'шт', moq: 60000, lead: 3, first: 2, ship: 0, arrive1: 3 },
        { key: 'pf', name: 'Преформы', unit: 'шт', moq: 60000, lead: 1, first: 3, ship: 0, arrive1: 0 },
        { key: 'label', name: 'Этикетки', unit: 'шт', moq: 60000, lead: 1, first: 3, ship: 0, arrive1: 0 },
        { key: 'pallet', name: 'Паллеты', unit: 'шт', moq: 100, lead: 1, first: 3, ship: 0, arrive1: 0 },
        { key: 'stretch', name: 'Стрейч-плёнка', unit: 'кг', moq: 50, lead: 1, first: 3, ship: 0, arrive1: 0 },
        { key: 'gb', name: 'Бутылки стеклянные', unit: 'шт', moq: 30000, lead: 1, first: 3, ship: 0, arrive1: 0 },
        { key: 'gcap', name: 'Крышки для стекла', unit: 'шт', moq: 60000, lead: 1, first: 3, ship: 0, arrive1: 0 }
      ],
      contrib: {}
    };
  }

  /* форматы бутылки: ключ параметров, литров в бутылке, подпись. Порядок — по объёму; на нём держатся все массивы «по форматам» (цены, паллеты, продажи).
     Формат с долей 0 % в расчёте не участвует: бутылок, материалов, паллет и выручки по нему нет */
  const FMT = [['03', 0.3, '0,3 л'], ['05', 0.5, '0,5 л'], ['07', 0.75, '0,75 л'], ['10', 1, '1,0 л']];
  const shOf = (p, pre) => FMT.map(f => +p[(pre || 'sh') + f[0]] || 0); // доли литров по форматам (pre = 'psh' — доли ПЭТ, когда тары две)
  const perL = (p, a, pre) => FMT.reduce((q, f, i) => q + (+p[(pre || 'sh') + f[0]] || 0) / f[1] * (a ? a[i] : 1), 0); // сумма по форматам: бутылок на литр (или × величина на бутылку)
  const mixOn = p => !!(+p.mix && +p.glass); // тары две: стекло и ПЭТ
  const matOn = (p, key) => (key === 'cap' || key === 'pf') ? (!p.glass || mixOn(p)) : (key === 'gb' || key === 'gcap') ? !!p.glass : true; // какие материалы расходуются при выбранной таре
  const tara = (p, k, t, G) => +p[((G === undefined ? p.glass : G) ? 'g' : '') + k + t] || 0; // размер, высота, штук в упаковке — по выбранной таре (G задан — по указанной: 1 стекло, 0 ПЭТ)
  /* вторая тара — ПЭТ рядом со стеклом: свои цены бутылки и крышки, упаковка, паллеты и доли */
  function petSet(p) {
    const bpl = perL(p, null, 'psh'), cap = p.cap_usd * p.usd * (1 + p.cap_vat), bt = FMT.map(f => (+p['w' + f[0]] || 0) / 1000 * p.pf_kg);
    const tray = FMT.map(f => { const pk = tara(p, 'pk', f[0], 0); return pk > 0 ? (+p.tray || 0) / pk : 0; }), lab = (+p.label || 0) + (+p.chz || 0);
    const m = bt.map((x, i) => x + cap + lab + p.pack + tray[i]), pal = pallet(p, 0), sh = shOf(p, 'psh');
    const palPerL = pal.reduce((a, x, i) => a + (x.bottles > 0 ? sh[i] / FMT[i][1] / x.bottles : 0), 0);
    return { glass: 0, bpl, bt, capA: cap, tray, m, pal, palPerL, sh, btAvg: bpl ? perL(p, bt, 'psh') / bpl : 0 };
  }
  function prices(p) {
    const G = p.glass ? 1 : 0, bpl = perL(p);
    const cap = p.cap_usd * p.usd * (1 + p.cap_vat);
    const pf = FMT.map(f => (+p['w' + f[0]] || 0) / 1000 * p.pf_kg), gb = FMT.map(f => +p['gb' + f[0]] || 0);
    const avg = a => bpl ? perL(p, a) / bpl : 0;
    const pfAvg = avg(pf), gbAvg = avg(gb), bt = G ? gb : pf, capA = G ? (+p.gcap || 0) : cap;
    const tray = FMT.map(f => { const pk = tara(p, 'pk', f[0]); return pk > 0 ? (+p.tray || 0) / pk : 0; }); // лоток на бутылку
    const lab = (+p.label || 0) + (+p.chz || 0); // этикетка вместе с кодом «Честного знака»: закупаются и расходуются вместе
    const m = bt.map((x, i) => x + capA + lab + p.pack + tray[i]);
    const pal = pallet(p), sh = shOf(p);
    const palPerL = pal.reduce((a, x, i) => a + (x.bottles > 0 ? sh[i] / FMT[i][1] / x.bottles : 0), 0); // паллет на литр разлитой воды
    const MX = mixOn(p), pet = MX ? petSet(p) : null; // при двух тарах преформа закупается по средней цене бутылок ПЭТ
    return { glass: G, mix: MX, pet, sh, bpl, cap, pf, pfAvg, gb, gbAvg, bt, capA, tray, m, pal, palPerL, mat: { cap: cap, pf: MX ? pet.btAvg : pfAvg, gb: gbAvg, gcap: +p.gcap || 0, label: lab, pallet: p.pallet_price, stretch: p.stretch_price } };
  }
  const PACK = { 6: 3, 8: 4, 12: 4, 20: 5, 24: 6 }; // бутылок в упаковке -> бутылок в ряду
  function pallet(p, G) { // сколько бутылок встаёт на паллету: упаковки в слое x слоёв (по высоте и по весу)
    const L = 1200, W = p.pal_w; if (G === undefined) G = p.glass;
    return FMT.map(a => {
      const d = tara(p, 'd', a[0], G), h = tara(p, 'h', a[0], G), pk = tara(p, 'pk', a[0], G), wt = +p[(G ? 'gw' : 'w') + a[0]] || 0, pc = PACK[pk] || 4, prw = pk / pc, x = pc * d, y = prw * d;
      const packs = (x > 0 && y > 0) ? Math.max(Math.floor(L / x) * Math.floor(W / y), Math.floor(L / y) * Math.floor(W / x)) : 0, perLayer = packs * pk, kg1 = a[1] + wt / 1000;
      const byH = h > 0 ? Math.floor(p.pal_h / h) : 0, byKg = perLayer > 0 ? Math.floor(p.pal_kg / (perLayer * kg1)) : 0, layers = Math.max(0, Math.min(byH, byKg));
      return { packs, perLayer, byH, byKg, layers, bottles: perLayer * layers, kg: perLayer * layers * kg1, kg1, layerKg: perLayer * kg1, pc, pr: prw };
    });
  }

  /* индексация: с месяца idx_m цены и затраты растут на заданный процент; idx_rep = 1 — так же каждый следующий год */
  const idxN = (p, i) => i < p.idx_m ? 0 : (+p.idx_rep ? 1 + Math.floor((i - p.idx_m) / 12) : 1);
  const idxC = (p, i) => Math.pow(1 + p.cost_idx, idxN(p, i)), idxP = (p, i) => Math.pow(1 + p.price_idx, idxN(p, i));
  function irrOf(f) { // месячная ставка, при которой приведённая сумма потоков равна нулю; null — если такой нет
    const npv = r => { let s = 0, q = 1; for (let i = 0; i < f.length; i++) { q *= 1 + r; s += f[i] / q; } return s; };
    let lo = -0.9, hi = 1; if (!(npv(lo) > 0 && npv(hi) < 0)) return null;
    for (let i = 0; i < 100; i++) { const mid = (lo + hi) / 2; if (npv(mid) > 0) lo = mid; else hi = mid; }
    return (lo + hi) / 2;
  }
  function sim(s) {
    // Собственный календарь для каждого сценария, в том числе при сравнении.
    const cal = calendar(s.projectStart), { MONTHS, DAYS, dayOf, dateOf } = cal;
    const p = s.p, pr = prices(p), bpl = pr.bpl;
    const Z = () => new Array(N).fill(0);
    const keys = ['startL', 'pallets', 'newL', 'cap_l', 'plan_l', 'prod_l', 'sold_l', 'fg_l', 'lost_l', 'line_util', 'b03', 'b05', 'b07', 'b10', 'bottles', 'prod_b', 'use_pcs',
      'pet_sh', 'plan1_l', 'prod1_l', 'sold1_l', 'fg1_l', 'plan2_l', 'prod2_l', 'sold2_l', 'fg2_l', 'q03', 'q05', 'q07', 'q10', 'use2_pcs', // две тары: 1 — стекло, 2 — ПЭТ; q — проданные бутылки ПЭТ
     
      'rev', 'receipts', 'rec_ytd', 'osn', 'vat_rate', 'vat', 'vat_in', 'rev_net', 'materials', 'energy', 'staff', 'rent', 'maint', 'other', 'mkt', 'logist', 'returns', 'opex', 'ebitda', 'usn', 'profit',
      'capex_sched', 'new_pay', 'contingency', 'capex', 'wc_pay', 'wc_use', 'wc', 'wc_cum', 'cf', 'cum_cf', 'contrib', 'reserve', 'fixed', 'need', 'payout', 'cash', 'inv_cum', 'headcount'];
    const m = {}; keys.forEach(k => m[k] = Z());
    const yr = i => MONTHS[i - 1].y;
    const idxc = i => idxC(p, i), idxp = i => idxP(p, i);
    const lineCapB = p.bph * p.hours * p.shifts * p.wdays * p.eff, lineCapL = bpl ? lineCapB / bpl : 0;
    const plan = s.plan.slice().sort((a, b) => a.month - b.month);
    const MX = pr.mix, pt = pr.pet, bpl2 = MX ? pt.bpl : 0, petOf = z => z.pet == null ? 0.5 : Math.max(0, Math.min(1, +z.pet || 0)); // доля ПЭТ в уровне плана
    const UT = {}; s.utypes.forEach(t => { UT[t.id] = t; });
    const startCost = s.utypes.reduce((a, t) => a + (+t.start || 0) * (+t.price || 0), 0), startL = s.utypes.reduce((a, t) => a + (+t.start || 0) * (+t.l || 0), 0);
    const bL = b => (UT[b.type] ? +UT[b.type].l : 0) || 0, bP = b => (UT[b.type] ? +UT[b.type].price : 0) || 0;
    const capexAmt = c => c.auto === 'units0' ? startCost * 0.5 : (+c.amount || 0);
    const cnt = {}; s.utypes.forEach(t => { cnt[t.id] = Z(); });
    // --- 1. мощность, производство, продажи, склад готовой продукции
    let fg = 0, fg2 = 0;
    for (let i = 1; i <= N; i++) {
      const k = i - 1;
      m.startL[k] = i >= p.start_m ? startL : 0;
      m.newL[k] = i >= p.start_m ? s.batches.reduce((a, b) => a + (b.month <= i ? b.qty * bL(b) : 0), 0) : 0;
      s.utypes.forEach(t => { cnt[t.id][k] = i >= p.start_m ? (+t.start || 0) + s.batches.reduce((a, b) => a + (b.type === t.id && b.month <= i ? b.qty : 0), 0) : 0; });
      m.cap_l[k] = (m.startL[k] + m.newL[k]) * p.k_use * p.days;
      let base = 0; plan.forEach(st => { if (st.month <= i) base = +st.liters || 0; });
      const st = p.start_m, ramp = i < st ? 0 : i === st ? p.ramp1 * p.first_share : i === st + 1 ? p.ramp2 : i === st + 2 ? p.ramp3 : 1;
      m.plan_l[k] = base * ramp * p.caution;
      if (MX) { /* две тары. План один: с месяца pet_m доля ПЭТ текущего уровня плана уходит в ПЭТ, остальное — в стекло; до pet_m весь план — стекло.
                   Вода и линия общие: если воды не хватает или линия не успевает, обе тары урезаются в одной пропорции */
        let shp = 0.5; plan.forEach(z => { if (z.month <= i) shp = petOf(z); });
        const se = i >= p.pet_m ? shp : 0, pl1 = m.plan_l[k] * (1 - se), pl2 = m.plan_l[k] * se; m.pet_sh[k] = se;
        const w1 = Math.max(0, pl1 * (1 + p.fg_days / 30) - fg), w2 = Math.max(0, pl2 * (1 + p.fg_days / 30) - fg2), W = w1 + w2;
        const kw = W > 0 ? Math.min(m.cap_l[k], W) / W : 0, bw = (w1 * bpl + w2 * bpl2) * kw; // бутылок к розливу после ограничения по воде
        m.line_util[k] = lineCapB ? bw / lineCapB : 0;
        const kl = bw > lineCapB ? lineCapB / bw : 1, pd1 = w1 * kw * kl, pd2 = w2 * kw * kl;
        const sd1 = Math.min(pl1, fg + pd1), sd2 = Math.min(pl2, fg2 + pd2);
        fg = fg + pd1 - sd1; fg2 = fg2 + pd2 - sd2;
        m.plan1_l[k] = pl1; m.plan2_l[k] = pl2; m.prod1_l[k] = pd1; m.prod2_l[k] = pd2; m.sold1_l[k] = sd1; m.sold2_l[k] = sd2; m.fg1_l[k] = fg; m.fg2_l[k] = fg2;
        m.plan_l[k] = pl1 + pl2; m.prod_l[k] = pd1 + pd2; m.sold_l[k] = sd1 + sd2; m.lost_l[k] = m.plan_l[k] - m.sold_l[k]; m.fg_l[k] = fg + fg2;
        FMT.forEach(f => { m['b' + f[0]][k] = sd1 * (+p['sh' + f[0]] || 0) / f[1]; m['q' + f[0]][k] = sd2 * (+p['psh' + f[0]] || 0) / f[1]; });
        m.bottles[k] = FMT.reduce((q, f) => q + m['b' + f[0]][k] + m['q' + f[0]][k], 0);
        m.prod_b[k] = pd1 * bpl + pd2 * bpl2; m.use_pcs[k] = pd1 * bpl / (1 - p.waste); m.use2_pcs[k] = pd2 * bpl2 / (1 - p.waste); // use_pcs — комплекты стекла, use2_pcs — ПЭТ
        m.pallets[k] = pd1 * pr.palPerL + pd2 * pt.palPerL;
        m.rev[k] = FMT.reduce((q, f) => q + m['b' + f[0]][k] * (+p['p' + f[0]] || 0) + m['q' + f[0]][k] * (+p['pp' + f[0]] || 0), 0) * idxp(i);
        continue;
      }
      const want = Math.max(0, m.plan_l[k] * (1 + p.fg_days / 30) - fg);
      const wantCap = Math.min(m.cap_l[k], want);
      m.line_util[k] = lineCapB ? wantCap * bpl / lineCapB : 0;
      m.prod_l[k] = Math.min(wantCap, lineCapL);
      m.sold_l[k] = Math.min(m.plan_l[k], fg + m.prod_l[k]);
      m.lost_l[k] = m.plan_l[k] - m.sold_l[k];
      fg = fg + m.prod_l[k] - m.sold_l[k]; m.fg_l[k] = fg;
      FMT.forEach(f => { m['b' + f[0]][k] = m.sold_l[k] * (+p['sh' + f[0]] || 0) / f[1]; });
      m.bottles[k] = FMT.reduce((q, f) => q + m['b' + f[0]][k], 0);
      m.prod_b[k] = m.prod_l[k] * bpl; m.use_pcs[k] = m.prod_b[k] / (1 - p.waste); m.pallets[k] = m.prod_l[k] * pr.palPerL;
      m.rev[k] = FMT.reduce((q, f) => q + m['b' + f[0]][k] * (+p['p' + f[0]] || 0), 0) * idxp(i);
    }
    /* Стресс-тест задаёт цены БЕЗ НДС (их определяет цена на полке и маржа канала), а НДС ложится сверху по ставке месяца: 0, 5, 7 или 22 %.
       Ставка зависит от поступлений, поступления — от выручки с НДС, поэтому идём по месяцам тем же правилом, что и основной расчёт ниже. В обычных сценариях p.net нет */
    if (+p.net) { let pv = 0, ytd0 = 0, osn0 = false; const ry = {};
      for (let i = 1; i <= N; i++) { const k = i - 1, yp = (i > 1 && yr(i) === yr(i - 1)) ? ytd0 : 0, py = ry[yr(i) - 1] || 0, net = m.rev[k];
        const rate = () => osn0 ? p.osn_vat : (i === 1 ? 0 : ((yp > p.vat_thr || py > p.vat_thr) ? ((yp > p.vat7_thr || py > p.vat7_thr) ? p.vat7_rate : p.vat_rate) : 0));
        let gross = net * (1 + rate()), rec = gross * (1 - p.defer) + pv * p.defer;
        if (!osn0 && yp + rec > p.usn_lim) { osn0 = true; gross = net * (1 + rate()); rec = gross * (1 - p.defer) + pv * p.defer; }
        m.rev[k] = gross; pv = gross; ytd0 = yp + rec; ry[yr(i)] = (ry[yr(i)] || 0) + rec; } }
    // --- 2. закупки материалов: заказ покрывает расход на `lead` месяцев вперёд, целыми партиями
    const ord = {}, stockEnd = {}, useBy = {};
    const none = Z();
    const useAll = MX ? m.use_pcs.map((x, q) => x + m.use2_pcs[q]) : m.use_pcs; // этикетки идут на обе тары
    s.mats.forEach(mt => { useBy[mt.key] = mt.key === 'pallet' ? m.pallets : mt.key === 'stretch' ? m.pallets.map(x => x * p.stretch_per) : (MX && (mt.key === 'cap' || mt.key === 'pf')) ? m.use2_pcs : (MX && mt.key !== 'gb' && mt.key !== 'gcap') ? useAll : matOn(p, mt.key) ? m.use_pcs : none; });
    s.mats.forEach(mt => { const U = useBy[mt.key];
      const o = Z(); let sum = 0, cum = 0; const se = Z();
      for (let i = 1; i <= N; i++) {
        if (i >= mt.first && mt.moq > 0) {
          const h = i + mt.lead; let need = 0;
          for (let j = 1; j <= Math.min(N, h); j++) need += U[j - 1];
          need += Math.max(0, h - N) * U[N - 1];
          o[i - 1] = Math.ceil(Math.max(0, need - sum) / mt.moq - 1e-9) * mt.moq; sum += o[i - 1];
        }
        cum += U[i - 1]; se[i - 1] = sum - cum;
      }
      ord[mt.key] = o; stockEnd[mt.key] = se;
    });
    // --- 3. деньги
    let prevRev = 0, ytd = 0, cash = 0, cum = 0, wcc = 0, inv = 0;
    const recYear = {};
    for (let i = 1; i <= N; i++) { const k = i - 1; m.receipts[k] = m.rev[k] * (1 - p.defer) + prevRev * p.defer; prevRev = m.rev[k]; recYear[yr(i)] = (recYear[yr(i)] || 0) + m.receipts[k]; }
    let osn = false;
    for (let i = 1; i <= N; i++) {
      const k = i - 1, ic = idxc(i);
      const ytdPrev = (i > 1 && yr(i) === yr(i - 1)) ? ytd : 0; ytd = ytdPrev + m.receipts[k]; m.rec_ytd[k] = ytd;
      /* налоговый режим. УСН: НДС нет, пока поступления за год не выше порога; дальше 5 %, а после второго порога — 7 % (со следующего месяца или с января, если порог пройден в прошлом году).
         Поступления за год выше лимита УСН — с этого месяца и до конца общий режим: НДС с вычетом входящего и налог на прибыль */
      if (ytd > p.usn_lim) osn = true; m.osn[k] = osn ? 1 : 0;
      const prevY = recYear[yr(i) - 1] || 0;
      m.vat_rate[k] = osn ? p.osn_vat : (i === 1 ? 0 : ((ytdPrev > p.vat_thr || prevY > p.vat_thr) ? ((ytdPrev > p.vat7_thr || prevY > p.vat7_thr) ? p.vat7_rate : p.vat_rate) : 0));
      m.vat[k] = m.rev[k] * m.vat_rate[k] / (1 + m.vat_rate[k]); m.rev_net[k] = m.rev[k] - m.vat[k];
      const pbm = MX ? FMT.reduce((q, f, j) => q + m.prod1_l[k] * (+p['sh' + f[0]] || 0) / f[1] * pr.m[j] + m.prod2_l[k] * (+p['psh' + f[0]] || 0) / f[1] * pt.m[j], 0)
        : FMT.reduce((q, f, j) => q + m.prod_l[k] * (+p['sh' + f[0]] || 0) / f[1] * pr.m[j], 0); // разлитые бутылки × материалы на бутылку, по форматам
      m.materials[k] = pbm / (1 - p.waste) * ic + (i === p.pilots_m ? p.pilots : 0) + m.pallets[k] * (p.pallet_price + p.stretch_per * p.stretch_price) * ic;
      m.energy[k] = m.cap_l[k] * p.energy * ic;
      let fot = 0, hc = 0; s.staff.forEach(e => { if (i >= e.from && i <= e.to) { fot += +e.salary || 0; hc++; } });
      m.headcount[k] = hc; m.staff[k] = fot * p.tax_k * ic;
      m.rent[k] = (i >= p.rent_start ? p.rent : 0) * ic; m.maint[k] = (i >= p.maint_start ? p.maint : 0) * ic; m.other[k] = (i >= (+p.other_start || 1) ? p.other : 0) * ic; // прочие расходы идут с месяца other_start: нужен, когда проект стартует не с первого месяца календаря
      m.mkt[k] = ((p.mkt_n > 0 && i >= p.mkt_start && i < p.mkt_start + p.mkt_n) ? p.mkt_launch / p.mkt_n : 0) + m.rev_net[k] * p.mkt_pct;
      m.logist[k] = m.rev[k] * p.logist; m.returns[k] = m.rev[k] * p.returns;
      m.opex[k] = m.materials[k] + m.energy[k] + m.staff[k] + m.rent[k] + m.maint[k] + m.other[k] + m.mkt[k] + m.logist[k] + m.returns[k];
      m.vat_in[k] = osn ? (m.materials[k] + m.energy[k] + m.rent[k] + m.maint[k] + m.other[k] + m.mkt[k] + m.logist[k]) * p.osn_in * p.osn_vat / (1 + p.osn_vat) : 0; // входящий НДС к вычету — только на общем режиме
      m.ebitda[k] = m.rev_net[k] - m.opex[k] + m.vat_in[k];
      m.usn[k] = osn ? p.osn_tax * Math.max(0, m.ebitda[k]) : Math.max(p.usn_rate * Math.max(0, m.ebitda[k]), p.usn_min * m.receipts[k]); // УСН или налог на прибыль
      m.profit[k] = m.ebitda[k] - m.usn[k];
      let sched = 0, schedRes = 0; s.capex.forEach(c => { if (c.month === i) { const a = capexAmt(c); sched += a; if (c.reserve) schedRes += a; } });
      let np = 0; s.batches.forEach(b => { const a = 0.5 * b.qty * bP(b); if (b.month === i) np += a; if (b.month === i + p.lead) np += a; if (i === 1 && b.month >= 1 && b.month <= p.lead) np += a; });
      m.capex_sched[k] = sched; m.new_pay[k] = np; m.contingency[k] = p.contingency * (schedRes + np); m.capex[k] = sched + np + m.contingency[k];
      let pay = 0, used = 0;
      s.mats.forEach(mt => { const q = ord[mt.key][k]; pay += q * pr.mat[mt.key] * ic + ((q > 0 && i > mt.first) ? (+mt.ship || 0) : 0); used += useBy[mt.key][k] * pr.mat[mt.key]; });
      m.wc_pay[k] = pay; m.wc_use[k] = used * ic; m.wc[k] = pay - m.wc_use[k]; wcc += m.wc[k]; m.wc_cum[k] = wcc;
      m.cf[k] = m.receipts[k] - m.opex[k] - m.vat[k] + m.vat_in[k] - m.usn[k] - m.capex[k] - m.wc[k]; cum += m.cf[k]; m.cum_cf[k] = cum;
      m.fixed[k] = m.staff[k] + m.rent[k] + m.maint[k] + m.other[k]; m.reserve[k] = p.reserve_m * m.fixed[k];
      m.contrib[k] = +s.contrib[i] || 0;
    }
    // --- 4. по дням: деньги, склад
    const d = { cash: new Float64Array(DAYS), fg: new Float64Array(DAYS), fg_l: new Float64Array(DAYS), out: new Float64Array(DAYS), inn: new Float64Array(DAYS) };
    s.mats.forEach(mt => { d[mt.key] = new Float64Array(DAYS); d[mt.key + '_way'] = new Float64Array(DAYS); });
    const ev = [], flow = new Float64Array(DAYS);
    const add = (day, amt, kind, label, ref) => { flow[day] += amt; if (kind) ev.push({ day, amt, kind, label, ref }); };
    for (let i = 1; i <= N; i++) {
      const k = i - 1, mm = MONTHS[k], ic = idxc(i);
      if (m.staff[k]) { add(dayOf(i, 10), -m.staff[k] / 2, 'pay', 'Зарплата и взносы (1-я половина)'); add(dayOf(i, 25), -m.staff[k] / 2, 'pay', 'Зарплата и взносы (2-я половина)'); }
      if (m.rent[k]) add(dayOf(i, 1), -m.rent[k], 'pay', 'Аренда');
      if (m.vat[k] - m.vat_in[k] + m.usn[k]) add(dayOf(i, 28), -(m.vat[k] - m.vat_in[k] + m.usn[k]), 'pay', 'Налоги');
      s.capex.forEach(c => { if (c.month === i && capexAmt(c)) add(dayOf(i, c.day || 10), -capexAmt(c), 'capex', c.name, c.id); });
      s.batches.forEach(b => { const a = 0.5 * b.qty * bP(b); if (!a) return;
        if (b.month === i) add(dayOf(i, 10), -a, 'capex', 'Новые установки ×' + b.qty + ' — 50 % при запуске', b.id);
        if (b.month === i + p.lead) add(dayOf(i, 10), -a, 'capex', 'Новые установки ×' + b.qty + ' — 50 % при заказе', b.id);
        if (i === 1 && b.month >= 1 && b.month <= p.lead) add(dayOf(i, 10), -a, 'capex', 'Новые установки ×' + b.qty + ' — 50 % при заказе', b.id); });
      if (m.contingency[k]) add(dayOf(i, 20), -m.contingency[k], 'pay', 'Резерв на непредвиденное');
      s.mats.forEach(mt => { const q = ord[mt.key][k]; if (q > 0) add(dayOf(i, 15), -(q * pr.mat[mt.key] * ic + (i > mt.first ? (+mt.ship || 0) : 0)), 'buy', mt.name + ': партия ' + Math.round(q).toLocaleString('ru-RU') + ' ' + (mt.unit || 'шт'), mt.key); });
      const even = (m.receipts[k] - (m.opex[k] - m.staff[k] - m.rent[k] - m.wc_use[k])) / mm.nd;
      for (let x = 0; x < mm.nd; x++) flow[mm.d0 + x] += even;
      for (let x = 0; x < mm.nd; x++) { d.inn[mm.d0 + x] += m.receipts[k] / mm.nd; }
    }
    // Сначала планируем платежи без инвестора. Взнос 1-го покрывает худший день.
    const required = MONTHS.map((mm, k) => {
      let net = 0, low = Infinity;
      for (let x = mm.d0; x < mm.d0 + mm.nd; x++) {
        net += flow[x]; low = Math.min(low, net);
      }
      return Math.max(0, m.reserve[k] - low - m.contrib[k]);
    });
    // Готовность определяет график ввода, а не процент выполнения плана.
    // Месяц расширения оставляем под ввод. Стартовый парк работает с начала продаж.
    const lastBatch = s.batches.reduce((n,b) => +b.qty > 0 && bL(b) > 0 ? Math.max(n, +b.month) : n, 0);
    const readyM = Math.max(+p.start_m, lastBatch + 1);
    const fullM = m.cap_l.findIndex((v,j) => j+1 >= readyM && v > 0 && m.prod_l[j] > 0) + 1;
    const paidCum = Z();
    for (let k = 0; k < N; k++) {
      const i = k + 1;
      m.need[k] = Math.max(0, required[k] - cash);
      if (m.need[k] < 1e-6) m.need[k] = 0;
      const funding = m.need[k] + m.contrib[k];
      const pre = cash + funding + m.cf[k];
      let keep = Math.max(p.payout_keep, p.reserve_m) * m.fixed[k], ahead = 0;
      for (let j = k + 1; j <= Math.min(k + 3, N - 1); j++) {
        keep = Math.max(keep, required[j] - ahead);
        ahead += m.cf[j] + m.contrib[j];
      }
      if (p.payout_on && fullM && i >= fullM && funding === 0)
        m.payout[k] = Math.max(0, pre - keep);
      if (funding) add(dayOf(i, 1), funding, 'invest', 'Взнос инвестора');
      if (m.payout[k]) add(dayOf(i, 31), -m.payout[k], 'payout', 'Возврат инвестору');
      cash = pre - m.payout[k]; inv += funding; paidCum[k] = (paidCum[k-1] || 0) + m.payout[k];
      m.cash[k] = cash; m.inv_cum[k] = inv;
    }
    ev.sort((a,b) => a.day - b.day);
    { let c = 0; for (let x = 0; x < DAYS; x++) { c += flow[x]; d.cash[x] = c; } }
    for (let i = 1; i <= N; i++) { const k = i - 1, mm = MONTHS[k], f0 = k ? m.fg_l[k - 1] : 0; for (let x = 0; x < mm.nd; x++) {
      d.fg_l[mm.d0 + x] = f0 + (m.fg_l[k] - f0) * (x + 1) / mm.nd;
      d.fg[mm.d0 + x] = d.fg_l[mm.d0 + x] * bpl;
    } }
    if (MX) for (let i = 1; i <= N; i++) { const k = i - 1, mm = MONTHS[k], a0 = k ? m.fg1_l[k - 1] : 0, b0 = k ? m.fg2_l[k - 1] : 0; for (let x = 0; x < mm.nd; x++) { const z = (x + 1) / mm.nd; d.fg[mm.d0 + x] = (a0 + (m.fg1_l[k] - a0) * z) * bpl + (b0 + (m.fg2_l[k] - b0) * z) * bpl2; } }
    const arrivals = [];
    s.mats.forEach(mt => {
      const arr = new Float64Array(DAYS), ordd = new Float64Array(DAYS); let firstDone = false;
      for (let i = 1; i <= N; i++) { const q = ord[mt.key][i - 1]; if (q <= 0) continue;
        let am = i + mt.lead; if (!firstDone && mt.arrive1) am = Math.max(i, mt.arrive1); firstDone = true;
        ordd[dayOf(i, 15)] += q;
        if (am <= N) { const ad = Math.max(dayOf(am, 1), dayOf(i, 15)); arr[ad] += q; arrivals.push({ day: ad, key: mt.key, name: mt.name, qty: q }); } }
      let on = 0, way = 0;
      for (let i = 1; i <= N; i++) { const mm = MONTHS[i - 1], u = useBy[mt.key][i - 1] / mm.nd;
        for (let x = 0; x < mm.nd; x++) { const day = mm.d0 + x; way += ordd[day]; on += arr[day]; way -= arr[day]; on -= u; d[mt.key][day] = on; d[mt.key + '_way'][day] = way; } }
    });
    // --- 5. итоги и тревоги
    const firstIdx = (f) => { for (let k = 0; k < N; k++) if (f(k)) return k + 1; return 0; };
    const ebitdaM = firstIdx(k => m.ebitda[k] > 0 && m.rev[k] > 0 && (k === 0 || m.ebitda[k - 1] <= 0));
    const paybackM = firstIdx(k => k > 0 && m.cum_cf[k - 1] < 0 && m.cum_cf.slice(k).every(x => x >= 0));
    const avg12 = m.cf.slice(-12).reduce((a, b) => a + b, 0) / 12;
    const paybackEst = paybackM || (avg12 > 0 ? N + Math.ceil(-m.cum_cf[N - 1] / avg12) : 0);
    const sum = a => a.reduce((x, y) => x + y, 0), sumY = (a, y) => a.reduce((x, v, k) => x + (MONTHS[k].y === y ? v : 0), 0);
    let minCash = Infinity, minCashDay = 0; for (let x = 0; x < DAYS; x++) if (d.cash[x] < minCash) { minCash = d.cash[x]; minCashDay = x; }
    const invest = sum(m.need) + sum(m.contrib);
    // IRR проекта за 5 лет — по денежному потоку всех 60 месяцев модели
    const irrM = irrOf(m.cf);
    const years = []; MONTHS.forEach((mm, q) => { let y = years[years.length - 1]; if (!y || y.y !== mm.y) { y = { y: mm.y, n: 0, rev: 0, ebitda: 0, profit: 0, cf: 0, rec: 0 }; years.push(y); }
      y.n++; y.rev += m.rev_net[q]; y.ebitda += m.ebitda[q]; y.profit += m.profit[q]; y.cf += m.cf[q]; y.rec += m.receipts[q]; });
    years.forEach(y => { y.ebm = y.rev > 0 ? y.ebitda / y.rev : 0; });
    const revTotal = sum(m.rev_net), ebitdaTotal = sum(m.ebitda);
    const k = {
      projectStart: cal.start, readyM, fullM, firstPayoutM: firstIdx(j => m.payout[j] > 0.005),
      investorM: inv > 0 ? firstIdx(j => paidCum[j] >= inv - 0.005) : 0,
      invest, peak: -Math.min(0, Math.min.apply(null, m.cum_cf)), ebitdaM, paybackM, paybackEst, minCash, minCashDay,
      irr: irrM === null ? null : Math.pow(1 + irrM, 12) - 1, irrM, avg12, years, revTotal, ebitdaTotal, profitTotal: sum(m.profit), ebm: revTotal > 0 ? ebitdaTotal / revTotal : 0,
      lastInvM: (() => { let r = 0; for (let q = 0; q < N; q++) if (m.need[q] + m.contrib[q] > 0) r = q + 1; return r; })(),
      cumEnd: m.cum_cf[N - 1], cashEnd: m.cash[N - 1], payout: sum(m.payout), maxUtil: Math.max.apply(null, m.line_util), wcMax: Math.max.apply(null, m.wc_cum),
      opexTotal: sum(m.opex), capexTotal: sum(m.capex), fotTotal: sum(m.staff), headMax: Math.max.apply(null, m.headcount),
      osnM: firstIdx(q => m.osn[q] > 0), vat7M: firstIdx(q => !m.osn[q] && m.vat_rate[q] > p.vat_rate + 1e-9), lostL: sum(m.lost_l), sharesOk: Math.abs(shOf(p).reduce((q, v) => q + v, 0) - 1) < 1e-4, shares2Ok: !MX || !plan.some(z => +z.liters > 0 && petOf(z) > 0) || Math.abs(shOf(p, 'psh').reduce((q, v) => q + v, 0) - 1) < 1e-4,
      cost: pr, lineCapB
    };
    const al = [];
    if (!k.sharesOk) al.push({ lvl: 'err', day: 0, text: MX ? 'Доли бутылок стекла в сумме не 100 %' : 'Доли 0,3 / 0,5 / 1,0 л в сумме не 100 %' });
    if (!k.shares2Ok) al.push({ lvl: 'err', day: 0, text: 'Доли бутылок ПЭТ в сумме не 100 %' });
    s.mats.forEach(mt => { for (let x = 0; x < DAYS; x++) if (d[mt.key][x] < -0.5) { al.push({ lvl: 'err', day: x, text: mt.name + ' закончились ' + dateOf(x).text + ' — закажите раньше или больше' }); break; } });
    { const q = firstIdx(z => m.line_util[z] > 1.0001); if (q) al.push({ lvl: 'warn', day: dayOf(q, 1), text: 'Линия розлива не успевает с ' + MONTHS[q - 1].label + ' (' + Math.round(k.maxUtil * 100) + ' %) — нужна вторая смена' }); }
    { const q = firstIdx(z => m.lost_l[z] > 1 && z + 1 > p.start_m); if (q) al.push({ lvl: 'warn', day: dayOf(q, 1), text: 'С ' + MONTHS[q - 1].label + ' план продаж выше производства — недопродано ' + Math.round(k.lostL).toLocaleString('ru-RU') + ' л за период' }); }
    { const q = firstIdx(z => m.fg_l[z] > 2 * Math.max(1, m.plan_l[z]) && m.plan_l[z] > 0); if (q) al.push({ lvl: 'warn', day: dayOf(q, 1), text: 'Склад готовой воды больше двух месяцев продаж с ' + MONTHS[q - 1].label }); }
    if (minCash < -1) al.push({ lvl: 'warn', day: minCashDay, text: 'Кассовый разрыв внутри месяца: ' + dateOf(minCashDay).text + ' на счёте ' + Math.round(minCash / 1000).toLocaleString('ru-RU') + ' тыс. ₽ — увеличьте неснижаемый остаток' });
    const pcT = v => String(Math.round(v * 1000) / 10).replace('.', ',') + ' %';
    if (k.vat7M) al.push({ lvl: 'warn', day: dayOf(k.vat7M, 1), text: 'С ' + MONTHS[k.vat7M - 1].label + ' НДС ' + pcT(p.vat7_rate) + ' вместо ' + pcT(p.vat_rate) + ': доход за год выше ' + Math.round(p.vat7_thr / 1e6) + ' млн ₽. Это учтено в расчёте' });
    if (k.osnM) al.push({ lvl: 'warn', day: dayOf(k.osnM, 1), text: 'С ' + MONTHS[k.osnM - 1].label + ' доход за год выше лимита УСН (' + Math.round(p.usn_lim / 1e6) + ' млн ₽): дальше налоги считаются по общему режиму — НДС ' + pcT(p.osn_vat) + ' с вычетом входящего и налог на прибыль ' + pcT(p.osn_tax) });
    s.capex.forEach(c => { if (!(c.month >= 1 && c.month <= N)) al.push({ lvl: 'err', day: 0, text: 'Вложение «' + c.name + '»: месяц оплаты вне периода' }); });
    return { calendar: cal, m, d, ev, arrivals, ord, stockEnd, useBy, cnt, k, alerts: al, prices: pr };
  }
  /* На что ушли деньги инвестора: вложения и операционные расходы за срок, пока он вносит деньги (по месяц последнего взноса).
     Тождество: взносы = вложения + (расходы и налоги − поступления) + остаток на счёте + возвращено инвестору. */
  const CAP_MAIN = ['Линии розлива', 'Установки очистки', 'Ремонт', 'Вспомогательное оборудование цеха'];
  function investSplit(s, res) {
    const p = s.p, m = res.m, k = res.k, T = k.lastInvM; if (!T || !(k.invest > 0)) return null;
    const sumT = a => { let v = 0; for (let i = 0; i < T; i++) v += a[i] || 0; return v; }, all = a => a.reduce((q, v) => q + v, 0);
    const startCost = s.utypes.reduce((a, t) => a + (+t.start || 0) * (+t.price || 0), 0), amt = c => c.auto === 'units0' ? startCost * 0.5 : (+c.amount || 0);
    const cap = {}; CAP_MAIN.concat(['Прочее']).forEach(q => { cap[q] = 0; });
    s.capex.forEach(c => { if (c.month >= 1 && c.month <= T) cap[CAP_MAIN.indexOf(c.cat) >= 0 ? c.cat : 'Прочее'] += amt(c) * (1 + (c.reserve ? p.contingency : 0)); });
    const np = sumT(m.new_pay) * (1 + p.contingency); cap['Установки очистки'] += np;
    const capT = sumT(m.capex), tara = sumT(m.materials) + sumT(m.wc), fot = sumT(m.staff);
    const oth = sumT(m.energy) + sumT(m.rent) + sumT(m.maint) + sumT(m.other) + sumT(m.mkt) + sumT(m.logist) + sumT(m.returns) + sumT(m.vat) - sumT(m.vat_in) + sumT(m.usn);
    const rec = sumT(m.receipts), pay = sumT(m.payout), cash = m.cash[T - 1], opx = tara + fot + oth - rec;
    return { T, cap, capT, np, tara, fot, oth, rec, opx, cash, pay, capAfter: all(m.capex) - capT, check: capT + opx + cash + pay - k.invest };
  }

  /* ===== СТРУКТУРА ЦЕНЫ ОДНОЙ БУТЫЛКИ =====
     Амортизации в деньгах сценария нет (там вложения — платежами). Она считается только здесь: вложение делится на срок службы,
     начиная с месяца оплаты, но не раньше первого месяца продаж. Сроки: оборудование, ремонт, пресс-формы — параметры am_eq, am_rep, am_mold.
     Разделы «Разрешения и бренд» и «Прочее» (депозит, вход в сети) не амортизируются. */
  const amClass = cat => /ремонт/i.test(cat) ? 'rep' : /пресс-?форм/i.test(cat) ? 'mold' : /разреш|бренд|прочее/i.test(cat) ? 'none' : 'eq';
  const amYears = p => ({ eq: +p.am_eq || 5, rep: +p.am_rep || 7, mold: +p.am_mold || 3 });
  function depr(s) {
    const p = s.p, Z = () => new Array(N).fill(0), Y = amYears(p), d = { all: Z(), eq: Z(), rep: Z(), mold: Z(), base: { eq: 0, rep: 0, mold: 0, none: 0 }, years: Y };
    const startCost = s.utypes.reduce((a, t) => a + (+t.start || 0) * (+t.price || 0), 0), UT = {}; s.utypes.forEach(t => { UT[t.id] = t; });
    const add = (amt, month, cat) => { if (!(amt > 0) || !(month >= 1 && month <= N)) return; const cls = amClass(cat); d.base[cls] += amt; if (cls === 'none') return;
      const n = Math.max(1, Math.round(Y[cls] * 12)), st = Math.max(month, p.start_m);
      for (let i = st; i < st + n && i <= N; i++) { d[cls][i - 1] += amt / n; d.all[i - 1] += amt / n; } };
    s.capex.forEach(c => add((c.auto === 'units0' ? startCost * 0.5 : (+c.amount || 0)) * (1 + (c.reserve ? p.contingency : 0)), c.month, c.cat || 'Прочее'));
    s.batches.forEach(b => add((+b.qty || 0) * ((UT[b.type] ? +UT[b.type].price : 0) || 0) * (1 + p.contingency), b.month, 'Установки очистки'));
    return d;
  }
  /* периоды для структуры цены: первый год продаж, последний год расчёта, все 5 лет */
  function unitPeriods(res) { let f = 0; for (let k = 0; k < N; k++) if (res.m.sold_l[k] > 0) { f = k + 1; break; } return { y1: f ? [f, Math.min(N, f + 11)] : [1, 12], y5: [N - 11, N], all: [1, N] }; }
  /* Раскладка цены по статьям за месяцы a..b (номера с 1), на одну бутылку каждого формата. Сходится с моделью: бутылки × статья по всем форматам = строка модели за период.
     Как делится: тара — прямо, по ценам формата (с браком); вода и энергия — по литрам; НДС, логистика, возвраты и маркетинг от выручки — по цене;
     люди, аренда, обслуживание, расходы запуска и амортизация — поровну на каждую проданную бутылку; налог — по доле в прибыли до налога.
     Формат с долей 0 % считается условно, «если бы продавали»: в сумме по модели он не участвует. */
  /* бутылки сценария: формат × тара. Одна тара — четыре бутылки, две — восемь (сначала стекло, потом ПЭТ) */
  function skus(p) {
    const MX = mixOn(p), a = FMT.map((f, i) => ({ i, f, id: f[0], mat: p.glass ? 'g' : 'p', pet: false, sk: 'sh' + f[0], pk: 'p' + f[0], rk: 'rr' + f[0], bk: 'b' + f[0] }));
    if (MX) FMT.forEach((f, i) => a.push({ i, f, id: 'p' + f[0], mat: 'p', pet: true, sk: 'psh' + f[0], pk: 'pp' + f[0], rk: 'prr' + f[0], bk: 'q' + f[0] }));
    return a;
  }
  function unit(s, res, a, b) {
    const p = s.p, m = res.m, pr = res.k.cost, dp = depr(s), SK = skus(p);
    const sum = x => { let v = 0; for (let i = a; i <= b; i++) v += x[i - 1] || 0; return v; };
    const B = sum(m.bottles), L = sum(m.sold_l), rev = sum(m.rev), Bi = SK.map(z => sum(m[z.bk]));
    let revBase = 0, revIdx = 0, staffO = 0, staffP = 0, pil = 0, mktPct = 0;
    for (let i = a; i <= b; i++) { const k = i - 1, ic = idxC(p, i);
      { const rb = SK.reduce((q, z) => q + m[z.bk][k] * (+p[z.pk] || 0), 0); revBase += rb; revIdx += rb * idxP(p, i); }
      s.staff.forEach(e => { if (i >= e.from && i <= e.to) { const v = (+e.salary || 0) * p.tax_k * ic; if (e.group === 'office') staffO += v; else staffP += v; } });
      if (i === p.pilots_m) pil += p.pilots; mktPct += m.rev_net[k] * p.mkt_pct; }
    const ip = revBase > 0 ? rev / revBase : idxP(p, b); // средняя индексация цен за период (в стресс-тесте, где цены без НДС, — вместе с НДС)
    const ipR = +p.net ? (revBase > 0 ? revIdx / revBase : idxP(p, b)) : ip; // индексация цены на полке
    const w = 1 / (1 - p.waste), palC = p.pallet_price + p.stretch_per * p.stretch_price;
    const base = SK.map(z => { const c = z.pet ? pr.pet : pr, i = z.i; return { bottle: c.bt[i] * w, cap: c.capA * w, label: (+p.label || 0) * w, chz: (+p.chz || 0) * w, pack: p.pack * w, tray: c.tray[i] * w, pallet: c.pal[i].bottles > 0 ? palC / c.pal[i].bottles : 0 }; });
    const baseT = base.map(x => x.bottle + x.cap + x.label + x.chz + x.pack + x.tray + x.pallet);
    const matBase = Bi.reduce((q, n, i) => q + n * baseT[i], 0), F = matBase > 0 ? (sum(m.materials) - pil) / matBase : idxC(p, b); // индексация затрат и разница «разлито — продано»
    const fixed = x => B > 0 ? x / B : 0, share = x => rev > 0 ? x / rev : 0;
    const vr = m.vat_rate[b - 1], vatK = rev > 0 ? (sum(m.vat) - sum(m.vat_in)) / rev : vr / (1 + vr);
    const enL = L > 0 ? sum(m.energy) / L : 0, logK = rev > 0 ? share(sum(m.logist)) : p.logist, retK = rev > 0 ? share(sum(m.returns)) : p.returns, mkK = rev > 0 ? share(mktPct) : p.mkt_pct * (1 - vr / (1 + vr));
    const fx = { staffP: fixed(staffP), staffO: fixed(staffO), rent: fixed(sum(m.rent)), maint: fixed(sum(m.maint) + sum(m.other) + pil), launch: fixed(sum(m.mkt) - mktPct), dep: fixed(sum(dp.all)) };
    const fm = SK.map((z, i) => { const f = z.f;
      const price = (+p[z.pk] || 0) * ip, rrp = (+p[z.rk] || 0) * ipR, vat = price * vatK, net = price - vat;
      const tare = {}; Object.keys(base[i]).forEach(q => { tare[q] = base[i][q] * F; }); tare.total = baseT[i] * F;
      const energy = enL * f[1], logist = price * logK, returns = price * retK, mktVar = price * mkK, mkt = mktVar + fx.launch;
      const cogs = tare.total + energy + fx.staffP + fx.rent + fx.maint + fx.dep, gross = net - cogs; // производственная себестоимость и валовая прибыль
      const sell = logist + returns + mkt + fx.staffO, ebitda = gross + fx.dep - sell;
      return { key: z.id, fkey: f[0], mat: z.mat, pet: z.pet, pk: z.pk, rk: z.rk, sk: z.sk, vol: f[1], name: f[2], share: +p[z.sk] || 0, sold: Bi[i], price, rrp, vat, net, tare, energy, staffP: fx.staffP, staffO: fx.staffO, rent: fx.rent, maint: fx.maint, dep: fx.dep,
        logist, returns, mkt, mktVar, cogs, gross, sell, ebitda, cost: cogs + sell };
    });
    const usn = sum(m.usn), wS = fm.reduce((q, x, i) => q + Bi[i] * Math.max(0, x.ebitda), 0);
    fm.forEach(x => { x.tax = wS > 0 ? Math.max(0, x.ebitda) * usn / wS : x.price * share(usn); x.profit = x.ebitda - x.dep - x.tax;
      x.grossPct = x.net > 0 ? x.gross / x.net : 0; x.markup = x.cogs > 0 ? x.gross / x.cogs : 0; x.profitPct = x.price > 0 ? x.profit / x.price : 0;
      x.retail = x.rrp > 0 ? x.rrp - x.price : 0; x.retailPct = x.rrp > 0 && x.price > 0 ? x.retail / x.price : 0; });
    const ebM = sum(m.ebitda), ebU = fm.reduce((q, x, i) => q + Bi[i] * x.ebitda, 0);
    return { a, b, B, L, rev, ip, ipR, F, tau: wS > 0 ? usn / wS : 0, mix: pr.mix, osn: m.osn[b - 1] > 0, vatRate: vr, fm, dep: dp, depSum: sum(dp.all), ebitdaModel: ebM, ebitdaUnit: ebU, check: ebU - ebM,
      profitUnit: fm.reduce((q, x, i) => q + Bi[i] * x.profit, 0), profitModel: sum(m.profit) - sum(dp.all) };
  }

  /* ===== СТРЕСС-ТЕСТ: обратный счёт от цены на полке =====
     Вводные o: rr — максимальная цена на полке по бутылкам (ключ — id бутылки из skus), k — уровень цен (1 = максимум), mg и mp — маржа канала для стекла и ПЭТ
     (доля цены на полке без НДС розницы: сеть, дистрибьютор и бонусы вместе), rvat — НДС розницы, gb — цены стеклянных бутылок, gcap — крышка стекла,
     pf_kg и pcap — преформа за кг и крышка ПЭТ в рублях, T — за сколько месяцев кейс должен окупиться.
     Наша цена без НДС = цена на полке ÷ (1 + НДС розницы) × (1 − маржа канала). С этими ценами и ценами тары пересчитывается весь сценарий: объёмы, налоги, оборотные деньги. */
  const SGB = { '03': 30, '05': 34, '07': 44, '10': 55 };
  function stressDefaults(s) {
    const p = s.p, o = { k: 1, T: 36, rvat: 0.22, mg: 0.45, mp: 0.35, gcap: 7, gb: Object.assign({}, SGB), pf_kg: +p.pf_kg || 0, pcap: Math.round(p.cap_usd * p.usd * (1 + p.cap_vat) * 100) / 100, rr: {} };
    /* цена на полке по умолчанию: заданная в сценарии, а если её нет — та, при которой наша цена равна цене сценария (её НДС считаем по ставке 5 %) */
    skus(p).forEach(z => { const mgn = z.mat === 'g' ? o.mg : o.mp; o.rr[z.id] = +p[z.rk] > 0 ? +p[z.rk] : Math.round((+p[z.pk] || 0) / (1 + p.vat_rate) * (1 + o.rvat) / (1 - mgn)); });
    return o;
  }
  const stressNet = (o, z, k) => (+o.rr[z.id] || 0) * (k === undefined ? o.k : k) / (1 + o.rvat) * (1 - (z.mat === 'g' ? o.mg : o.mp)); // наша цена без НДС
  function stressScn(s, o, k) { // сценарий с ценами и тарой стресс-теста
    const z = JSON.parse(JSON.stringify(s)), p = z.p; delete z.stress;
    FMT.forEach(f => { if (o.gb && o.gb[f[0]] != null) p['gb' + f[0]] = +o.gb[f[0]] || 0; }); if (o.gcap != null) p.gcap = +o.gcap || 0;
    if (!p.glass || mixOn(p)) { if (o.pf_kg != null) p.pf_kg = +o.pf_kg || 0; if (o.pcap != null && p.usd > 0) p.cap_usd = (+o.pcap || 0) / (p.usd * (1 + p.cap_vat)); }
    skus(p).forEach(x => { p[x.pk] = stressNet(o, x, k); p[x.rk] = (+o.rr[x.id] || 0) * (k === undefined ? o.k : k); }); p.net = 1;
    return z;
  }
  function stress(s, o, k) { const z = stressScn(s, o, k), res = sim(z); return { z, res, k: res.k }; }
  /* минимальный уровень цен на полке (доля от максимальных), при котором условие ok(итоги) выполняется; null — не выполняется даже при ценах впятеро выше */
  function stressLevel(s, o, ok) {
    const f = k => ok(sim(stressScn(s, o, k)).k); let lo = 0.02, hi = 5;
    if (!f(hi)) return null; if (f(lo)) return lo;
    for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (f(mid)) hi = mid; else lo = mid; }
    return hi;
  }
  function stressLimits(s, o) { const T = Math.max(1, Math.round(+o.T || 36));
    return { T, kT: stressLevel(s, o, k => k.paybackM > 0 && k.paybackM <= T), k0: stressLevel(s, o, k => k.paybackM > 0) }; } // окупаемость за T месяцев и «проект возвращает вложения за 5 лет»
  /* цена на полке, при которой чистая прибыль бутылки равна нулю (полная себестоимость с амортизацией и налогом), остальные бутылки — по текущему уровню.
     Прибыль бутылки линейна по её цене, поэтому порог находится по одной точке: расходы, зависящие от цены, меняются вместе с ней, остальные стоят на месте */
  function stressZero(u, o) { const out = {};
    u.fm.forEach(f => { if (!(f.price > 0) || !(f.net > 0)) { out[f.key] = null; return; }
      const v = f.logist + f.returns + f.mktVar, fix = f.cost - f.dep - v, tau = f.ebitda > 0 ? f.tax / f.ebitda : u.tau;
      const n0 = (f.dep / Math.max(0.05, 1 - tau) + fix) / Math.max(1e-9, 1 - v / f.net); out[f.key] = f.rrp > 0 ? f.rrp * n0 / f.net / u.ipR : null; });
    return out; }
  /* тот же порог «бутылка в ноль», но доведённый до точности двумя шагами пересчёта всего сценария: цена на полке в уровне цен старта,
     остальные бутылки — на максимуме, период — пятый год. null — бутылка в пятом году не продаётся */
  function stressZeroRR(s, o) {
    const b = stress(s, o, 1), P = unitPeriods(b.res).y5, u = unit(b.z, b.res, P[0], P[1]), lin = stressZero(u, o), out = {};
    u.fm.forEach(f => { if (!(f.share > 0) || !(f.sold > 0) || lin[f.key] == null) { out[f.key] = null; return; }
      let x0 = +o.rr[f.key], y0 = f.profit, x1 = lin[f.key];
      for (let it = 0; it < 3 && x1 > 0; it++) { const o2 = JSON.parse(JSON.stringify(o)); o2.rr[f.key] = x1; const r2 = stress(s, o2, 1), y1 = unit(r2.z, r2.res, P[0], P[1]).fm.find(x => x.key === f.key).profit;
        if (Math.abs(y1) < 0.005 || y1 === y0) break; const x2 = x1 - y1 * (x1 - x0) / (y1 - y0); x0 = x1; y0 = y1; x1 = x2; }
      out[f.key] = x1 > 0 ? x1 : null; });
    return out;
  }
  g.Sim = { calendar, DEFAULT_START, stressZeroRR, stress, stressDefaults, stressScn, stressNet, stressLimits, stressLevel, stressZero, SGB, unit, unitPeriods, depr, skus, mixOn, investSplit, CAP_MAIN, N, MONTHS, DAYS, MON, dayOf, dateOf, defaults, sim, prices, pallet, PACK, id, matOn, tara, irrOf, idxC, idxP, FMT, shOf };
})(typeof window !== 'undefined' ? window : globalThis);
