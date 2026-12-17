/* ===== ВЫГРУЗКА В EXCEL: те же правила, что в ядре, записаны формулами ===== */
(function (g) {
  const L = n => { let s = ''; while (n > 0) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = (n - r - 1) / 26; } return s; };
  const FMT = { int: '#,##0', money: '#,##0', pct: '0%', pct1: '0.0%', dec1: '0.0', dec2: '0.00', dec3: '0.000', month: '0', opt: '0', txt: '@' };
  const C = { pri: 'FF00533E', inp: 'FFFFF2CC', tot: 'FFE2EFDA', grey: 'FF6B7770', line: 'FFB7C9C0', err: 'FFF8D7DA', white: 'FFFFFFFF' };
  function build(ExcelJS, s, res, journal, summary) {
    const S = Object.assign({}, g.Sim, res.calendar), Meta = g.Meta, N = S.N, p = s.p;
    const wb = new ExcelJS.Workbook(); wb.creator = 'АРКТИКА — финансовая модель'; wb.calcProperties.fullCalcOnLoad = true;
    const fill = c => ({ type: 'pattern', pattern: 'solid', fgColor: { argb: c } });
    const put = (ws, addr, v, o) => { o = o || {}; const c = ws.getCell(addr);
      c.value = (typeof v === 'string' && v[0] === '=') ? { formula: v.slice(1) } : v;
      c.font = { name: 'Arial', size: o.size || 10, bold: !!o.bold, color: { argb: o.color || 'FF1B2A24' }, italic: !!o.italic };
      if (o.fmt) c.numFmt = FMT[o.fmt] || o.fmt;
      if (o.kind === 'input') c.fill = fill(C.inp);
      if (o.kind === 'total') { c.fill = fill(C.tot); c.font.bold = true; }
      if (o.kind === 'head') { c.fill = fill(C.pri); c.font = { name: 'Arial', size: 10, bold: true, color: { argb: C.white } }; }
      if (o.kind === 'note') c.font = { name: 'Arial', size: 9, italic: true, color: { argb: C.grey } };
      c.alignment = { horizontal: o.h || (typeof v === 'number' || (typeof v === 'string' && v[0] === '=') ? 'center' : 'left'), vertical: 'middle', wrapText: !!o.wrap };
      return c; };
    const band = (ws, r, text, c1, c2) => { for (let c = c1; c <= c2; c++) put(ws, L(c) + r, c === c1 ? text : '', { kind: 'head' }); };
    const q = n => "'" + n + "'!";

    /* ---------- листы-списки ---------- */
    const SP = 8; // запасные пустые строки под ручное добавление в Excel
    // Персонал: A должность, B группа, C оклад, D с месяца, E по месяц, F.. месяцы
    const wsS = wb.addWorksheet('Персонал', { views: [{ showGridLines: false, state: 'frozen', xSplit: 5, ySplit: 4 }] });
    put(wsS, 'A1', 'Персонал — оклады до налогов (gross) и месяцы работы', { bold: true, size: 14, color: C.pri });
    put(wsS, 'A2', 'Жёлтое — ввод. Месяц — номер от 1 (' + S.MONTHS[0].label + ') до ' + N + ' (' + S.MONTHS[N - 1].label + '). Новых людей вписывайте в пустые жёлтые строки.', { kind: 'note' });
    ['Должность', 'Группа', 'Оклад, ₽/мес', 'С месяца №', 'По месяц №'].forEach((t, k) => put(wsS, L(k + 1) + 4, t, { kind: 'head' }));
    put(wsS, 'A3', '№ месяца', { kind: 'note' });
    S.MONTHS.forEach(mm => { put(wsS, L(5 + mm.i) + 3, mm.i, { fmt: 'int', kind: 'note' }); put(wsS, L(5 + mm.i) + 4, mm.label, { kind: 'head', h: 'center' }); });
    const s0 = 5, s1 = s0 + s.staff.length + SP - 1, sT = s1 + 1;
    for (let r = s0; r <= s1; r++) { const e = s.staff[r - s0];
      put(wsS, 'A' + r, e ? e.name : null, { kind: 'input' }); put(wsS, 'B' + r, e ? (e.group === 'office' ? 'Офис' : 'Производство') : null, { kind: 'input' });
      put(wsS, 'C' + r, e ? e.salary : null, { kind: 'input', fmt: 'money' }); put(wsS, 'D' + r, e ? e.from : null, { kind: 'input', fmt: 'int' }); put(wsS, 'E' + r, e ? e.to : null, { kind: 'input', fmt: 'int' });
      for (let i = 1; i <= N; i++) { const c = L(5 + i); put(wsS, c + r, `=IF(AND(${c}$3>=$D${r},${c}$3<=$E${r},$D${r}>0),$C${r},0)`, { fmt: 'money' }); } }
    put(wsS, 'A' + sT, 'ИТОГО оклады за месяц', { kind: 'total' }); ['B', 'C', 'D', 'E'].forEach(c => put(wsS, c + sT, '', { kind: 'total' }));
    for (let i = 1; i <= N; i++) { const c = L(5 + i); put(wsS, c + sT, `=SUM(${c}${s0}:${c}${s1})`, { kind: 'total', fmt: 'money' }); }
    put(wsS, 'A' + (sT + 1), 'Человек в штате', {}); for (let i = 1; i <= N; i++) { const c = L(5 + i); put(wsS, c + (sT + 1), `=COUNTIF(${c}${s0}:${c}${s1},">0")`, { fmt: 'int' }); }
    wsS.getColumn(1).width = 38; wsS.getColumn(2).width = 15; [3, 4, 5].forEach(c => wsS.getColumn(c).width = 13); for (let i = 1; i <= N; i++) wsS.getColumn(5 + i).width = 11;

    // Вложения: A статья, B резерв, C сумма, D месяц, E день
    const wsC = wb.addWorksheet('Вложения', { views: [{ showGridLines: false, state: 'frozen', ySplit: 4 }] });
    put(wsC, 'A1', 'Вложения в основные средства — сумма и месяц оплаты', { bold: true, size: 14, color: C.pri });
    put(wsC, 'A2', '«Резерв» = Да: на строку начисляется резерв на непредвиденное. День оплаты влияет на минимальный остаток и план взносов.', { kind: 'note' });
    ['Статья', 'Резерв?', 'Сумма, ₽', 'Месяц №', 'День', 'Категория'].forEach((t, k) => put(wsC, L(k + 1) + 4, t, { kind: 'head' }));
    const c0 = 5, c1 = c0 + s.capex.length + SP - 1;
    for (let r = c0; r <= c1; r++) { const e = s.capex[r - c0];
      put(wsC, 'A' + r, e ? e.name : null, { kind: 'input' });
      const cb = put(wsC, 'B' + r, e ? (e.reserve ? 'Да' : 'Нет') : null, { kind: 'input', h: 'center' }); cb.dataValidation = { type: 'list', allowBlank: true, formulae: ['"Да,Нет"'] };
      if (e && e.auto === 'units0') put(wsC, 'C' + r, `=SUMPRODUCT(${q('Установки')}$C$5:$C$${4 + s.utypes.length},${q('Установки')}$D$5:$D$${4 + s.utypes.length})*0.5`, { fmt: 'money' }); else put(wsC, 'C' + r, e ? (+e.amount || 0) : null, { kind: 'input', fmt: 'money' });
      const cm = put(wsC, 'D' + r, e ? e.month : null, { kind: 'input', fmt: 'int' }); cm.dataValidation = { type: 'whole', operator: 'between', allowBlank: true, formulae: [1, N] };
      put(wsC, 'E' + r, e ? (e.day || 10) : null, { kind: 'input', fmt: 'int' }); put(wsC, 'F' + r, e ? (e.cat || 'Прочее') : null, { kind: 'input' }); }
    put(wsC, 'A' + (c1 + 1), 'ИТОГО по списку', { kind: 'total' }); put(wsC, 'B' + (c1 + 1), '', { kind: 'total' }); put(wsC, 'C' + (c1 + 1), `=SUM(C${c0}:C${c1})`, { kind: 'total', fmt: 'money' });
    wsC.getColumn(1).width = 70; wsC.getColumn(2).width = 10; wsC.getColumn(3).width = 16; wsC.getColumn(4).width = 10; wsC.getColumn(5).width = 8; wsC.getColumn(6).width = 22;

    // Установки: сверху типы (A тип, B л/сутки, C цена, D штук на старте), ниже партии (A тип, B штук, C месяц, D л/сутки и E цена — подтягиваются по типу)
    const wsU = wb.addWorksheet('Установки', { views: [{ showGridLines: false }] });
    put(wsU, 'A1', 'Установки очистки воды — типы и партии докупки', { bold: true, size: 14, color: C.pri });
    put(wsU, 'A2', 'Типы: производительность, цена и сколько штук стоит на старте. Стартовые оплачиваются двумя строками на листе «Вложения». У пилотных цена 0: их стоимость — детальные строки на листе «Вложения».', { kind: 'note' });
    ['Тип установки', 'Литров в сутки с одной', 'Цена одной, ₽', 'Штук на старте'].forEach((t, k) => put(wsU, L(k + 1) + 4, t, { kind: 'head' }));
    const t0 = 5, t1 = t0 + s.utypes.length - 1;
    s.utypes.forEach((t, k) => { const r = t0 + k; put(wsU, 'A' + r, t.name, { kind: 'input', bold: true }); put(wsU, 'B' + r, +t.l || 0, { kind: 'input', fmt: 'int' }); put(wsU, 'C' + r, +t.price || 0, { kind: 'input', fmt: 'money' }); put(wsU, 'D' + r, +t.start || 0, { kind: 'input', fmt: 'int' }); });
    const uh = t1 + 3;
    put(wsU, 'A' + (uh - 1), 'Партии докупки: тип, сколько штук и месяц запуска. Литры и цена подтягиваются из таблицы типов. Оплата 50 % при заказе и 50 % в месяц запуска.', { kind: 'note' });
    ['Тип (как в таблице выше)', 'Штук', 'Месяц запуска №', 'Литров в сутки с одной', 'Цена одной, ₽'].forEach((t, k) => put(wsU, L(k + 1) + uh, t, { kind: 'head' }));
    const u0 = uh + 1, u1 = u0 + s.batches.length + SP - 1, TY = `$A$${t0}:$C$${t1}`, tname = id => { const t = s.utypes.find(x => x.id === id); return t ? t.name : null; };
    for (let r = u0; r <= u1; r++) { const e = s.batches[r - u0];
      const ca = put(wsU, 'A' + r, e ? tname(e.type) : null, { kind: 'input' }); ca.dataValidation = { type: 'list', allowBlank: true, formulae: [`$A$${t0}:$A$${t1}`] };
      put(wsU, 'B' + r, e ? e.qty : null, { kind: 'input', fmt: 'int' }); put(wsU, 'C' + r, e ? e.month : null, { kind: 'input', fmt: 'int' });
      put(wsU, 'D' + r, `=IFERROR(VLOOKUP($A${r},${TY},2,0),0)`, { fmt: 'int' }); put(wsU, 'E' + r, `=IFERROR(VLOOKUP($A${r},${TY},3,0),0)`, { fmt: 'money' }); }
    wsU.getColumn(1).width = 28; [2, 3, 4, 5].forEach(c => wsU.getColumn(c).width = 24);

    // Продажи: A с месяца, B литров в месяц
    const wsP = wb.addWorksheet('Продажи', { views: [{ showGridLines: false, state: 'frozen', ySplit: 4 }] });
    put(wsP, 'A1', 'План продаж — литров в месяц на полном ходу', { bold: true, size: 14, color: C.pri });
    put(wsP, 'A2', 'Каждая строка — новый уровень плана с указанного месяца. Строки должны идти по возрастанию месяца. Разгон первых месяцев и коэффициент осторожности — на листе «Кейс».', { kind: 'note' });
    ['С месяца №', 'План, литров в месяц'].forEach((t, k) => put(wsP, L(k + 1) + 4, t, { kind: 'head' }));
    const plan = s.plan.slice().sort((a, b) => a.month - b.month), q0 = 5, q1 = q0 + plan.length + SP - 1;
    for (let r = q0; r <= q1; r++) { const e = plan[r - q0]; put(wsP, 'A' + r, e ? e.month : null, { kind: 'input', fmt: 'int' }); put(wsP, 'B' + r, e ? e.liters : null, { kind: 'input', fmt: 'int' }); }
    const MX = S.mixOn(p); // две тары: у каждого уровня плана — доля ПЭТ в литрах, столбец C
    if (MX) { put(wsP, 'C4', 'Доля ПЭТ в литрах', { kind: 'head' }); put(wsP, 'D4', 'Работает с месяца ввода ПЭТ (лист «Кейс»); до него весь план — стекло', { kind: 'note' });
      for (let r = q0; r <= q1; r++) { const e = plan[r - q0]; put(wsP, 'C' + r, e ? (e.pet == null ? 0.5 : Math.max(0, Math.min(1, +e.pet || 0))) : null, { kind: 'input', fmt: 'pct' }); } wsP.getColumn(3).width = 20; }
    wsP.getColumn(1).width = 16; wsP.getColumn(2).width = 26;

    /* ---------- главный лист ---------- */
    const ws = wb.addWorksheet('Кейс', { properties: { tabColor: { argb: C.pri } } });
    wb.views = [{ activeTab: 4 }];
    const C0 = 5, col = i => L(C0 + i - 1), CF = col(1), CL = col(N);
    ws.getColumn(1).width = 2; ws.getColumn(2).width = 58; ws.getColumn(3).width = 12; ws.getColumn(4).width = 16; for (let i = 1; i <= N; i++) ws.getColumn(C0 + i - 1).width = 12;
    put(ws, 'B1', 'АРКТИКА · завод воды, Иваново — сценарий «' + s.name + '»', { bold: true, size: 16, color: C.pri });
    put(ws, 'B2', 'Выгружено из финансовой модели. Жёлтое — ввод, белое — формулы. Списки людей, вложений, установок и плана продаж — на соседних листах. Месяц 1 = ' + S.MONTHS[0].label + ', расчёт на ' + N + ' месяцев — по ' + S.MONTHS[N - 1].label + '.', { kind: 'note' });
    const P = {}; let r = 4;
    const param = (key, label, unit, val, fmt, hint, calc) => { put(ws, 'B' + r, label); put(ws, 'C' + r, unit, { kind: 'note', h: 'center' }); put(ws, 'D' + r, val, { fmt, kind: calc ? null : 'input' }); if (hint) put(ws, 'E' + r, hint, { kind: 'note' }); P[key] = '$D$' + r; r++; };
    Meta.groups.filter(gr => !gr.screen).forEach(gr => {
      band(ws, r, gr.title, 2, 14); r++;
      gr.items.forEach(it => param(it[0], it[1], it[2], p[it[0]] == null ? 0 : p[it[0]], it[3], it[4]));
      if (gr.id === 'prod') param('line_cap', 'Мощность линии в месяц', 'бут', `=${P.bph}*${P.hours}*${P.shifts}*${P.wdays}*${P.eff}`, 'int', 'Считается', true);
      if (gr.id === 'sales') param('bpl', 'Бутылок на литр воды', 'шт/л', '=' + S.FMT.map(f => `${P['sh' + f[0]]}/${f[1]}`).join('+'), 'dec3', 'Считается', true);
      if (gr.id === 'bottle') {
        param('cap_rub', 'Крышка: цена в рублях с НДС', '₽/шт', `=${P.cap_usd}*${P.usd}*(1+${P.cap_vat})`, 'dec2', 'Считается', true);
        param('pf03', 'Преформа 0,3 л: цена', '₽/шт', `=${P.w03}/1000*${P.pf_kg}`, 'dec2', 'Считается: вес × цена за кг', true);
        param('pf05', 'Преформа 0,5 л: цена', '₽/шт', `=${P.w05}/1000*${P.pf_kg}`, 'dec2', '', true);
        param('pf07', 'Преформа 0,75 л: цена', '₽/шт', `=${P.w07}/1000*${P.pf_kg}`, 'dec2', '', true);
        param('pf10', 'Преформа 1,0 л: цена', '₽/шт', `=${P.w10}/1000*${P.pf_kg}`, 'dec2', '', true);
        param('pf_avg', 'Преформа: средняя цена по долям бутылок', '₽/шт', `=IF(${P.bpl}=0,0,(${S.FMT.map(f => `${P['sh' + f[0]]}/${f[1]}*${P['pf' + f[0]]}`).join('+')})/${P.bpl})`, 'dec2', 'Считается', true);
        param('gb_avg', 'Стекло. Бутылка: средняя цена по долям бутылок', '₽/шт', `=IF(${P.bpl}=0,0,(${S.FMT.map(f => `${P['sh' + f[0]]}/${f[1]}*${P['gb' + f[0]]}`).join('+')})/${P.bpl})`, 'dec2', 'Считается', true);
      }
      r++;
    });
    band(ws, r, 'Тара в расчёте — по выбранному типу (0 — ПЭТ, 1 — стекло), считается', 2, 14); r++;
    { const G = `${P.glass}=1`, NM = S.FMT.map(f => f[2].replace(' л', '')), VOL = S.FMT.map(f => f[1]);
      param('cap_act', 'Крышка в расчёте', '₽/шт', `=IF(${G},${P.gcap},${P.cap_rub})`, 'dec2', 'ПЭТ — импортная в рублях с НДС, стекло — своя цена', true);
      S.FMT.map(f => f[0]).forEach((t, k) => {
        param('bt' + t, 'Бутылка ' + NM[k] + ' л в расчёте: цена', '₽/шт', `=IF(${G},${P['gb' + t]},${P['pf' + t]})`, 'dec2', 'ПЭТ — преформа, стекло — готовая бутылка', true);
        param('ad' + t, 'Бутылка ' + NM[k] + ' л в расчёте: диаметр', 'мм', `=IF(${G},${P['gd' + t]},${P['d' + t]})`, 'int', '', true);
        param('ah' + t, 'Бутылка ' + NM[k] + ' л в расчёте: высота', 'мм', `=IF(${G},${P['gh' + t]},${P['h' + t]})`, 'int', '', true);
        param('apk' + t, 'Бутылка ' + NM[k] + ' л в расчёте: штук в упаковке', 'шт', `=IF(${G},${P['gpk' + t]},${P['pk' + t]})`, 'int', '', true);
        param('aw' + t, 'Бутылка ' + NM[k] + ' л в расчёте: вес пустой', 'г', `=IF(${G},${P['gw' + t]},${P['w' + t]})`, 'int', 'ПЭТ — вес преформы', true);
        const d = P['ad' + t], pk = P['apk' + t];
        param('pc' + t, 'Бутылка ' + NM[k] + ' л: бутылок в ряду упаковки', 'шт', `=IF(${pk}=6,3,IF(${pk}=8,4,IF(${pk}=12,4,IF(${pk}=20,5,IF(${pk}=24,6,4)))))`, 'int', 'Считается', true);
        const a = `(${P['pc' + t]}*${d})`, b = `(${pk}/${P['pc' + t]}*${d})`;
        param('lay' + t, 'Бутылка ' + NM[k] + ' л: бутылок в одном слое паллеты', 'шт', `=IF(OR(${d}<=0,${pk}<=0),0,MAX(INT(1200/${a})*INT(${P.pal_w}/${b}),INT(1200/${b})*INT(${P.pal_w}/${a}))*${pk})`, 'int', 'Упаковки в слое × бутылок в упаковке', true);
        param('bpp' + t, 'Бутылка ' + NM[k] + ' л: бутылок на паллете', 'шт', `=IF(OR(${P['lay' + t]}=0,${P['ah' + t]}<=0),0,${P['lay' + t]}*MAX(0,MIN(INT(${P.pal_h}/${P['ah' + t]}),INT(${P.pal_kg}/(${P['lay' + t]}*(${VOL[k]}+${P['aw' + t]}/1000))))))`, 'int', 'Слоёв — сколько проходит по высоте и по весу', true);
        param('pkg' + t, 'Бутылка ' + NM[k] + ' л: вес груза на паллете', 'кг', `=${P['bpp' + t]}*(${VOL[k]}+${P['aw' + t]}/1000)`, 'int', 'Вода и бутылки, без поддона', true);
        param('m' + t, 'ИТОГО материалы на бутылку ' + NM[k] + ' л', '₽', `=${P['bt' + t]}+${P.cap_act}+${P.label}+${P.chz}+${P.pack}+IF(${pk}>0,${P.tray}/${pk},0)`, 'dec1', 'Бутылка или преформа + крышка + этикетка + код «Честного знака» + плёнка + лоток', true); });
    }
    if (MX) { r++; band(ws, r, 'Вторая тара — ПЭТ рядом со стеклом: бутылок на литр, паллеты и материалы на бутылку, считается', 2, 14); r++;
      const NM = S.FMT.map(f => f[2].replace(' л', '')), VOL = S.FMT.map(f => f[1]);
      param('bpl2', 'ПЭТ: бутылок на литр воды', 'шт/л', '=' + S.FMT.map(f => `${P['psh' + f[0]]}/${f[1]}`).join('+'), 'dec3', 'По долям ПЭТ', true);
      param('pf_avg2', 'ПЭТ: преформа, средняя цена по долям бутылок ПЭТ', '₽/шт', `=IF(${P.bpl2}=0,0,(${S.FMT.map(f => `${P['psh' + f[0]]}/${f[1]}*${P['pf' + f[0]]}`).join('+')})/${P.bpl2})`, 'dec2', 'По этой цене закупаются преформы', true);
      S.FMT.map(f => f[0]).forEach((t, k) => { const d = P['d' + t], pk = P['pk' + t];
        param('xpc' + t, 'ПЭТ ' + NM[k] + ' л: бутылок в ряду упаковки', 'шт', `=IF(${pk}=6,3,IF(${pk}=8,4,IF(${pk}=12,4,IF(${pk}=20,5,IF(${pk}=24,6,4)))))`, 'int', 'Считается', true);
        const a = `(${P['xpc' + t]}*${d})`, b = `(${pk}/${P['xpc' + t]}*${d})`;
        param('xlay' + t, 'ПЭТ ' + NM[k] + ' л: бутылок в одном слое паллеты', 'шт', `=IF(OR(${d}<=0,${pk}<=0),0,MAX(INT(1200/${a})*INT(${P.pal_w}/${b}),INT(1200/${b})*INT(${P.pal_w}/${a}))*${pk})`, 'int', '', true);
        param('xbpp' + t, 'ПЭТ ' + NM[k] + ' л: бутылок на паллете', 'шт', `=IF(OR(${P['xlay' + t]}=0,${P['h' + t]}<=0),0,${P['xlay' + t]}*MAX(0,MIN(INT(${P.pal_h}/${P['h' + t]}),INT(${P.pal_kg}/(${P['xlay' + t]}*(${VOL[k]}+${P['w' + t]}/1000))))))`, 'int', '', true);
        param('xm' + t, 'ПЭТ ' + NM[k] + ' л: ИТОГО материалы на бутылку', '₽', `=${P['pf' + t]}+${P.cap_rub}+${P.label}+${P.chz}+${P.pack}+IF(${pk}>0,${P.tray}/${pk},0)`, 'dec1', 'Преформа + крышка + этикетка + код «Честного знака» + плёнка + лоток', true); });
    }
    r++;
    band(ws, r, 'Запас материалов: партия, срок заказа, первый заказ', 2, 14); r++;
    s.mats.forEach(mt => {
      param(mt.key + '_moq', mt.name + ': партия заказа', mt.unit || 'шт', mt.moq, 'int', 'Заказываем целыми партиями');
      param(mt.key + '_lead', mt.name + ': заказ и оплата за сколько месяцев до расхода', 'мес', mt.lead, 'int', '');
      param(mt.key + '_first', mt.name + ': первый заказ в месяце №', '№', mt.first, 'int', '');
      param(mt.key + '_ship', mt.name + ': транспорт одной следующей партии', '₽', +mt.ship || 0, 'money', 'Добавляется к каждому заказу, кроме первого');
    });
    r++;
    // ссылки на листы-списки
    const RS = (c) => `${q('Персонал')}${c}`, V = c => `${q('Вложения')}$${c}$${c0}:$${c}$${c1}`, U = c => `${q('Установки')}$${c}$${u0}:$${c}$${u1}`, PL = c => `${q('Продажи')}$${c}$${q0}:$${c}$${q1}`;
    
    band(ws, r, 'Расчёт по месяцам — любую белую ячейку можно перебить фактом', 2, C0 + N - 1); r++;
    const T0 = r;
    put(ws, 'B' + T0, '№ месяца', { kind: 'note' }); put(ws, 'B' + (T0 + 1), 'Месяц', { bold: true }); put(ws, 'B' + (T0 + 2), 'Год', { kind: 'note' }); put(ws, 'D' + (T0 + 1), 'Итого', { kind: 'head', h: 'center' });
    S.MONTHS.forEach(mm => { const c = col(mm.i); put(ws, c + T0, mm.i, { kind: 'note', fmt: 'int', h: 'center' }); put(ws, c + (T0 + 1), mm.label, { kind: 'head', h: 'center' }); put(ws, c + (T0 + 2), mm.y, { kind: 'note', fmt: '0', h: 'center' }); });
    const MROW = T0, YROW = T0 + 2; r = T0 + 3;
    ws.views = [{ showGridLines: false, state: 'frozen', xSplit: 4, ySplit: 0 }]; // закреплены только столбцы A–D; строки не закрепляем — лист должен свободно листаться вниз
    const R = {}, M = c => `${c}$${MROW}`, Y = c => `${c}$${YROW}`, MR = `$${CF}$${MROW}:$${CL}$${MROW}`;
    const idn = c => `IF(${M(c)}<${P.idx_m},0,IF(${P.idx_rep}=1,1+INT((${M(c)}-${P.idx_m})/12),1))`; // сколько раз применена индексация к этому месяцу
    const idc = c => `(1+${P.cost_idx})^${idn(c)}`, idp = c => `(1+${P.price_idx})^${idn(c)}`;
    const row = (key, label, unit, fn, fmt, kind, total) => { R[key] = r; put(ws, 'B' + r, label, { kind: kind === 'total' ? 'total' : null }); put(ws, 'C' + r, unit, { kind: kind === 'total' ? 'total' : 'note', h: 'center' });
      for (let i = 1; i <= N; i++) { const c = col(i), pc = i > 1 ? col(i - 1) : null; put(ws, c + r, fn(i, c, pc), { fmt: fmt || 'money', kind }); }
      const t = total === undefined ? 'SUM' : total; if (t) put(ws, 'D' + r, t === 'LAST' ? `=${CL}${r}` : `=${t}(${CF}${r}:${CL}${r})`, { fmt: fmt || 'money', kind: 'total' }); r++; };
    const sub = t => { put(ws, 'B' + r, t, { bold: true, color: C.pri }); r++; };
    const X = (c, k) => c + R[k];

    sub('Мощность, производство и продажи');
    const TS = c => `${q('Установки')}$${c}$${t0}:$${c}$${t1}`;
    row('startL', 'Стартовые установки дают, литров в сутки (лист «Установки»)', 'л/сут', (i, c) => `=IF(${M(c)}>=${P.start_m},SUMPRODUCT(${TS('B')},${TS('D')}),0)`, 'int', null, 'LAST');
    row('newL', 'Новые установки дают, литров в сутки (лист «Установки»)', 'л/сут', (i, c) => `=IF(${M(c)}>=${P.start_m},SUMPRODUCT((${U('C')}<=${M(c)})*(${U('C')}>=1)*${U('B')}*${U('D')}),0)`, 'int', null, 'LAST');
    row('cap_l', 'Мощность по воде', 'л', (i, c) => `=(${X(c, 'startL')}+${X(c, 'newL')})*${P.k_use}*${P.days}`, 'int');
    row('plan_base', 'План продаж на полном ходу (лист «Продажи»)', 'л', (i, c) => `=IFERROR(INDEX(${PL('B')},MATCH(${M(c)},${PL('A')},1)),0)`, 'int', null, null);
    row('ramp', 'Разгон продаж × осторожность', '%', (i, c) => `=IF(${M(c)}<${P.start_m},0,IF(${M(c)}=${P.start_m},${P.ramp1}*${P.first_share},IF(${M(c)}=${P.start_m}+1,${P.ramp2},IF(${M(c)}=${P.start_m}+2,${P.ramp3},1))))*${P.caution}`, 'pct', null, null);
    if (MX) { /* две тары: 1 — стекло, 2 — ПЭТ. Вода и линия общие: при нехватке обе тары урезаются в одной пропорции */
      const fgN = `(1+${P.fg_days}/30)`, bw = c => `(${X(c, 'want1')}*${P.bpl}+${X(c, 'want2')}*${P.bpl2})*${X(c, 'kw')}`;
      row('pet_sh', 'Доля ПЭТ в плане (лист «Продажи»; до месяца ввода ПЭТ — ноль)', '%', (i, c) => `=IF(${M(c)}>=${P.pet_m},IFERROR(INDEX(${PL('C')},MATCH(${M(c)},${PL('A')},1)),0),0)`, 'pct', null, null);
      row('plan1_l', 'План продаж стекла', 'л', (i, c) => `=${X(c, 'plan_base')}*${X(c, 'ramp')}*(1-${X(c, 'pet_sh')})`, 'int');
      row('plan2_l', 'План продаж ПЭТ', 'л', (i, c) => `=${X(c, 'plan_base')}*${X(c, 'ramp')}*${X(c, 'pet_sh')}`, 'int');
      row('plan_l', 'План продаж всего', 'л', (i, c) => `=${X(c, 'plan1_l')}+${X(c, 'plan2_l')}`, 'int');
      R.fg1_l = r + 11; R.fg2_l = r + 12; // строки складов готовой воды — ниже, нужны для ссылки на прошлый месяц
      row('want1', 'Нужно разлить стекла (план + целевой запас − склад)', 'л', (i, c, pc) => `=MAX(0,${X(c, 'plan1_l')}*${fgN}-${pc ? pc + R.fg1_l : 0})`, 'int');
      row('want2', 'Нужно разлить ПЭТ (план + целевой запас − склад)', 'л', (i, c, pc) => `=MAX(0,${X(c, 'plan2_l')}*${fgN}-${pc ? pc + R.fg2_l : 0})`, 'int');
      row('kw', 'На какую долю нужного хватает воды', '%', (i, c) => `=IF(${X(c, 'want1')}+${X(c, 'want2')}>0,MIN(${X(c, 'cap_l')},${X(c, 'want1')}+${X(c, 'want2')})/(${X(c, 'want1')}+${X(c, 'want2')}),0)`, 'pct', null, null);
      row('line_util', 'Загрузка линии (больше 100 % — не успеваем)', '%', (i, c) => `=IF(${P.line_cap}=0,0,${bw(c)}/${P.line_cap})`, 'pct', null, 'MAX');
      row('kl', 'Какую долю успевает разлить линия', '%', (i, c) => `=IF(${bw(c)}>${P.line_cap},${P.line_cap}/(${bw(c)}),1)`, 'pct', null, null);
      row('prod1_l', 'Разлито воды в стекло', 'л', (i, c) => `=${X(c, 'want1')}*${X(c, 'kw')}*${X(c, 'kl')}`, 'int');
      row('prod2_l', 'Разлито воды в ПЭТ', 'л', (i, c) => `=${X(c, 'want2')}*${X(c, 'kw')}*${X(c, 'kl')}`, 'int');
      row('prod_l', 'Разлито воды всего', 'л', (i, c) => `=${X(c, 'prod1_l')}+${X(c, 'prod2_l')}`, 'int');
      row('sold1_l', 'Продано воды в стекле', 'л', (i, c, pc) => `=MIN(${X(c, 'plan1_l')},${pc ? pc + R.fg1_l : 0}+${X(c, 'prod1_l')})`, 'int');
      row('sold2_l', 'Продано воды в ПЭТ', 'л', (i, c, pc) => `=MIN(${X(c, 'plan2_l')},${pc ? pc + R.fg2_l : 0}+${X(c, 'prod2_l')})`, 'int');
      row('sold_l', 'Продано воды всего', 'л', (i, c) => `=${X(c, 'sold1_l')}+${X(c, 'sold2_l')}`, 'int');
      if (r !== R.fg1_l) throw new Error('Excel: строки складов двух тар сдвинулись');
      row('fg1_l', 'Склад готовой воды в стекле на конец месяца', 'л', (i, c, pc) => `=${pc ? pc + R.fg1_l : 0}+${X(c, 'prod1_l')}-${X(c, 'sold1_l')}`, 'int', null, 'LAST');
      row('fg2_l', 'Склад готовой воды в ПЭТ на конец месяца', 'л', (i, c, pc) => `=${pc ? pc + R.fg2_l : 0}+${X(c, 'prod2_l')}-${X(c, 'sold2_l')}`, 'int', null, 'LAST');
      row('fg_l', 'Склад готовой воды всего на конец месяца', 'л', (i, c) => `=${X(c, 'fg1_l')}+${X(c, 'fg2_l')}`, 'int', null, 'LAST');
      row('lost_l', 'Недопродано (план выше производства)', 'л', (i, c) => `=${X(c, 'plan_l')}-${X(c, 'sold_l')}`, 'int');
      const skuStart = r;
      S.FMT.forEach(f => row('b' + f[0], 'Продано бутылок стекла ' + f[2], 'шт', (i, c) => `=${X(c, 'sold1_l')}*${P['sh' + f[0]]}/${f[1]}`, 'int'));
      S.FMT.forEach(f => row('q' + f[0], 'Продано бутылок ПЭТ ' + f[2], 'шт', (i, c) => `=${X(c, 'sold2_l')}*${P['psh' + f[0]]}/${f[1]}`, 'int'));
      row('bottles', 'Продано бутылок всего', 'шт', (i, c) => '=' + S.FMT.map(f => X(c, 'b' + f[0]) + '+' + X(c, 'q' + f[0])).join('+'), 'int', 'total');
      // Для выручки по ценам тары нужны штуки. Пользователю показываем литры.
      for (let j = skuStart; j < r; j++) ws.getRow(j).hidden = true;
      S.FMT.forEach(f => row('litGlass' + f[0], 'Продано в стекле ' + f[2], 'л', (i,c) => `=${X(c,'b'+f[0])}*${f[1]}`, 'int'));
      S.FMT.forEach(f => row('litPet' + f[0], 'Продано в ПЭТ ' + f[2], 'л', (i,c) => `=${X(c,'q'+f[0])}*${f[1]}`, 'int'));
      row('use_pcs', 'Расход комплектов стекла (разлито бутылок + брак)', 'шт', (i, c) => `=${X(c, 'prod1_l')}*${P.bpl}/(1-${P.waste})`, 'int');
      row('use2_pcs', 'Расход комплектов ПЭТ (разлито бутылок + брак)', 'шт', (i, c) => `=${X(c, 'prod2_l')}*${P.bpl2}/(1-${P.waste})`, 'int');
      row('use_pet', 'Расход преформ и крышек ПЭТ', 'шт', (i, c) => `=${X(c, 'use2_pcs')}`, 'int');
      row('use_gl', 'Расход стеклянных бутылок и крышек к ним', 'шт', (i, c) => `=${X(c, 'use_pcs')}`, 'int');
      row('use_all', 'Расход этикеток: обе тары', 'шт', (i, c) => `=${X(c, 'use_pcs')}+${X(c, 'use2_pcs')}`, 'int');
      const pp1 = (t, v) => `IF(${P['bpp' + t]}=0,0,${P['sh' + t]}/${v}/${P['bpp' + t]})`, pp2 = (t, v) => `IF(${P['xbpp' + t]}=0,0,${P['psh' + t]}/${v}/${P['xbpp' + t]})`;
      row('pallets', 'Паллет под разлитую воду', 'шт', (i, c) => `=${X(c, 'prod1_l')}*(${S.FMT.map(f => pp1(f[0], f[1])).join('+')})+${X(c, 'prod2_l')}*(${S.FMT.map(f => pp2(f[0], f[1])).join('+')})`, 'dec1');
    } else {
    row('plan_l', 'План продаж', 'л', (i, c) => `=${X(c, 'plan_base')}*${X(c, 'ramp')}`, 'int');
    R.fg_l = r + 4; // строка склада готовой воды — ниже, нужна для ссылки на прошлый месяц
    row('want', 'Нужно разлить (план + целевой запас − склад), не больше мощности', 'л', (i, c, pc) => `=MIN(${X(c, 'cap_l')},MAX(0,${X(c, 'plan_l')}*(1+${P.fg_days}/30)-${pc ? pc + R.fg_l : 0}))`, 'int');
    row('line_util', 'Загрузка линии (больше 100 % — не успеваем)', '%', (i, c) => `=IF(${P.line_cap}=0,0,${X(c, 'want')}*${P.bpl}/${P.line_cap})`, 'pct', null, 'MAX');
    row('prod_l', 'Разлито воды', 'л', (i, c) => `=MIN(${X(c, 'want')},IF(${P.bpl}=0,0,${P.line_cap}/${P.bpl}))`, 'int');
    row('sold_l', 'Продано воды', 'л', (i, c, pc) => `=MIN(${X(c, 'plan_l')},${pc ? pc + R.fg_l : 0}+${X(c, 'prod_l')})`, 'int');
    row('fg_l', 'Склад готовой воды на конец месяца', 'л', (i, c, pc) => `=${pc ? pc + R.fg_l : 0}+${X(c, 'prod_l')}-${X(c, 'sold_l')}`, 'int', null, 'LAST');
    row('lost_l', 'Недопродано (план выше производства)', 'л', (i, c) => `=${X(c, 'plan_l')}-${X(c, 'sold_l')}`, 'int');
    const skuStart = r;
    row('b03', 'Продано бутылок 0,3 л', 'шт', (i, c) => `=${X(c, 'sold_l')}*${P.sh03}/0.3`, 'int');
    row('b05', 'Продано бутылок 0,5 л', 'шт', (i, c) => `=${X(c, 'sold_l')}*${P.sh05}/0.5`, 'int');
    row('b07', 'Продано бутылок 0,75 л', 'шт', (i, c) => `=${X(c, 'sold_l')}*${P.sh07}/0.75`, 'int');
    row('b10', 'Продано бутылок 1,0 л', 'шт', (i, c) => `=${X(c, 'sold_l')}*${P.sh10}/1`, 'int');
    row('bottles', 'Продано бутылок всего', 'шт', (i, c) => '=' + S.FMT.map(f => X(c, 'b' + f[0])).join('+'), 'int', 'total');
    // Для выручки по ценам тары нужны штуки. Пользователю показываем литры.
    for (let j = skuStart; j < r; j++) ws.getRow(j).hidden = true;
    S.FMT.forEach(f => row('lit' + f[0], 'Продано в формате ' + f[2], 'л', (i,c) => `=${X(c,'b'+f[0])}*${f[1]}`, 'int'));
    row('use_pcs', 'Расход комплектов материалов (разлито бутылок + брак)', 'шт', (i, c) => `=${X(c, 'prod_l')}*${P.bpl}/(1-${P.waste})`, 'int');
    const pp = (t, v) => `IF(${P['bpp' + t]}=0,0,${P['sh' + t]}/${v}/${P['bpp' + t]})`;
    row('use_pet', 'Расход преформ и крышек ПЭТ (если тара — ПЭТ)', 'шт', (i, c) => `=IF(${P.glass}=1,0,${X(c, 'use_pcs')})`, 'int');
    row('use_gl', 'Расход стеклянных бутылок и крышек к ним (если тара — стекло)', 'шт', (i, c) => `=IF(${P.glass}=1,${X(c, 'use_pcs')},0)`, 'int');
    row('pallets', 'Паллет под разлитую воду', 'шт', (i, c) => `=${X(c, 'prod_l')}*(${S.FMT.map(f => pp(f[0], f[1])).join('+')})`, 'dec1');
    }
    row('stretch_use', 'Расход стрейч-плёнки', 'кг', (i, c) => `=${X(c, 'pallets')}*${P.stretch_per}`, 'dec1');
    sub('Выручка и деньги от покупателей');
    row('rev', 'Выручка с НДС', '₽', (i, c) => `=(${S.FMT.map(f => `${X(c, 'b' + f[0])}*${P['p' + f[0]]}`).concat(MX ? S.FMT.map(f => `${X(c, 'q' + f[0])}*${P['pp' + f[0]]}`) : []).join('+')})*${idp(c)}`, 'money', 'total');
    row('receipts', 'Поступления денег', '₽', (i, c, pc) => `=${X(c, 'rev')}*(1-${P.defer})` + (pc ? `+${X(pc, 'rev')}*${P.defer}` : ''));
    row('rec_ytd', 'Поступления с начала года', '₽', (i, c, pc) => pc ? `=IF(${Y(c)}=${Y(pc)},${pc}${r},0)+${X(c, 'receipts')}` : `=${X(c, 'receipts')}`, 'money', null, null);
    row('osn', 'Общий режим налогов (1 — да): доход с начала года превысил лимит УСН', '0/1', (i, c, pc) => pc ? `=IF(OR(${pc}${r}=1,${X(c, 'rec_ytd')}>${P.usn_lim}),1,0)` : `=IF(${X(c, 'rec_ytd')}>${P.usn_lim},1,0)`, 'int', null, null);
    row('vat_rate', 'Ставка НДС в этом месяце', '%', (i, c, pc) => { if (!pc) return `=IF(${X(c, 'osn')}=1,${P.osn_vat},0)`;
      const ytdP = `IF(${Y(c)}=${Y(pc)},${X(pc, 'rec_ytd')},0)`, prevY = `SUMIF($${CF}$${YROW}:$${CL}$${YROW},${Y(c)}-1,$${CF}$${R.receipts}:$${CL}$${R.receipts})`;
      return `=IF(${X(c, 'osn')}=1,${P.osn_vat},IF(OR(${ytdP}>${P.vat_thr},${prevY}>${P.vat_thr}),IF(OR(${ytdP}>${P.vat7_thr},${prevY}>${P.vat7_thr}),${P.vat7_rate},${P.vat_rate}),0))`; }, 'pct', null, null);
    row('vat', 'НДС с выручки', '₽', (i, c) => `=${X(c, 'rev')}*${X(c, 'vat_rate')}/(1+${X(c, 'vat_rate')})`);
    row('rev_net', 'Выручка без НДС', '₽', (i, c) => `=${X(c, 'rev')}-${X(c, 'vat')}`, 'money', 'total');
    sub('Расходы');
    row('materials', 'Материалы на разлитое (с браком и боем), паллеты, стрейч и пилотные партии', '₽', (i, c) => `=${MX ? `(${X(c, 'prod1_l')}*(${S.FMT.map(f => `${P['sh' + f[0]]}/${f[1]}*${P['m' + f[0]]}`).join('+')})+${X(c, 'prod2_l')}*(${S.FMT.map(f => `${P['psh' + f[0]]}/${f[1]}*${P['xm' + f[0]]}`).join('+')}))` : `${X(c, 'prod_l')}*(${S.FMT.map(f => `${P['sh' + f[0]]}/${f[1]}*${P['m' + f[0]]}`).join('+')})`}/(1-${P.waste})*${idc(c)}+IF(${M(c)}=${P.pilots_m},${P.pilots},0)+${X(c, 'pallets')}*(${P.pallet_price}+${P.stretch_per}*${P.stretch_price})*${idc(c)}`);
    row('energy', 'Электричество и вода', '₽', (i, c) => `=${X(c, 'cap_l')}*${P.energy}*${idc(c)}`);
    row('staff', 'Персонал (оклады с листа «Персонал» × взносы)', '₽', (i, c) => `=${RS(L(5 + i) + sT)}*${P.tax_k}*${idc(c)}`);
    row('rent', 'Аренда', '₽', (i, c) => `=IF(${M(c)}>=${P.rent_start},${P.rent},0)*${idc(c)}`);
    row('maint', 'Обслуживание производства', '₽', (i, c) => `=IF(${M(c)}>=${P.maint_start},${P.maint},0)*${idc(c)}`);
    row('other', 'Прочие расходы', '₽', (i, c) => `=IF(${M(c)}>=${P.other_start},${P.other},0)*${idc(c)}`);
    row('mkt', 'Маркетинг (запуск + % выручки)', '₽', (i, c) => `=IF(AND(${P.mkt_n}>0,${M(c)}>=${P.mkt_start},${M(c)}<${P.mkt_start}+${P.mkt_n}),${P.mkt_launch}/MAX(1,${P.mkt_n}),0)+${X(c, 'rev_net')}*${P.mkt_pct}`);
    row('logist', 'Логистика и бонусы сетям', '₽', (i, c) => `=${X(c, 'rev')}*${P.logist}`);
    row('returns', 'Возвраты и списания', '₽', (i, c) => `=${X(c, 'rev')}*${P.returns}`);
    row('opex', 'ИТОГО операционные расходы', '₽', (i, c) => `=SUM(${X(c, 'materials')}:${X(c, 'returns')})`, 'money', 'total');
    row('vat_in', 'НДС к вычету по расходам (только на общем режиме)', '₽', (i, c) => `=IF(${X(c, 'osn')}=1,(${X(c, 'materials')}+${X(c, 'energy')}+${X(c, 'rent')}+${X(c, 'maint')}+${X(c, 'other')}+${X(c, 'mkt')}+${X(c, 'logist')})*${P.osn_in}*${P.osn_vat}/(1+${P.osn_vat}),0)`);
    row('ebitda', 'EBITDA (выручка без НДС − расходы + НДС к вычету)', '₽', (i, c) => `=${X(c, 'rev_net')}-${X(c, 'opex')}+${X(c, 'vat_in')}`, 'money', 'total');
    row('usn', 'Налог: УСН, а на общем режиме — налог на прибыль', '₽', (i, c) => `=IF(${X(c, 'osn')}=1,${P.osn_tax}*MAX(0,${X(c, 'ebitda')}),MAX(${P.usn_rate}*MAX(0,${X(c, 'ebitda')}),${P.usn_min}*${X(c, 'receipts')}))`);
    row('profit', 'ПРИБЫЛЬ после налогов', '₽', (i, c) => `=${X(c, 'ebitda')}-${X(c, 'usn')}`, 'money', 'total');
    sub('Вложения в основные средства');
    row('capex_sched', 'Вложения по списку (лист «Вложения»)', '₽', (i, c) => `=SUMIF(${V('D')},${M(c)},${V('C')})`);
    row('new_pay', 'Новые установки — оплата (50 % при заказе, 50 % при запуске)', '₽', (i, c) => `=0.5*(SUMPRODUCT((${U('C')}=${M(c)})*${U('B')}*${U('E')})+SUMPRODUCT((${U('C')}=${M(c)}+${P.lead})*${U('B')}*${U('E')})` + (i === 1 ? `+SUMPRODUCT((${U('C')}>=1)*(${U('C')}<=${P.lead})*${U('B')}*${U('E')})` : '') + ')');
    row('contingency', 'Резерв на непредвиденное', '₽', (i, c) => `=${P.contingency}*(SUMIFS(${V('C')},${V('D')},${M(c)},${V('B')},"Да")+${X(c, 'new_pay')})`);
    row('capex', 'ИТОГО вложения в основные средства', '₽', (i, c) => `=${X(c, 'capex_sched')}+${X(c, 'new_pay')}+${X(c, 'contingency')}`, 'money', 'total');
    sub('Запас материалов (платим заранее, целыми партиями)');
    const priceRef = { cap: P.cap_rub, pf: MX ? P.pf_avg2 : P.pf_avg, gb: P.gb_avg, gcap: P.gcap, label: `(${P.label}+${P.chz})`, pallet: P.pallet_price, stretch: P.stretch_price }, useRow = k => k === 'pallet' ? R.pallets : k === 'stretch' ? R.stretch_use : (k === 'cap' || k === 'pf') ? R.use_pet : (k === 'gb' || k === 'gcap') ? R.use_gl : MX ? R.use_all : R.use_pcs;
    s.mats.forEach(mt => { const k = mt.key, U_ = useRow(k), un = mt.unit || 'шт';
      row(k + '_ord', mt.name + ': заказано и оплачено', un, (i, c, pc) => `=IF(OR(${M(c)}<${P[k + '_first']},${P[k + '_moq']}<=0),0,CEILING(MAX(0,SUMIF(${MR},"<="&(${M(c)}+${P[k + '_lead']}),$${CF}$${U_}:$${CL}$${U_})+MAX(0,${M(c)}+${P[k + '_lead']}-${N})*$${CL}$${U_}` + (pc ? `-SUM($${CF}${r}:${pc}${r})` : '') + `),${P[k + '_moq']}))`, 'int');
      row(k + '_stock', mt.name + ': запас на складе и в пути', un, (i, c) => `=SUM($${CF}${R[k + '_ord']}:${c}${R[k + '_ord']})-SUM($${CF}${U_}:${c}${U_})`, 'int', null, 'MIN'); });
    row('wc_pay', 'Оплата закупок материалов и транспорта', '₽', (i, c) => '=' + s.mats.map(mt => `${X(c, mt.key + '_ord')}*${priceRef[mt.key]}*${idc(c)}+IF(AND(${X(c, mt.key + '_ord')}>0,${M(c)}>${P[mt.key + '_first']}),${P[mt.key + '_ship']},0)`).join('+'));
    row('wc_use', 'Израсходовано со склада (уже сидит в «Материалах»)', '₽', (i, c) => `=(${s.mats.map(mt => c + useRow(mt.key) + '*' + priceRef[mt.key]).join('+')})*${idc(c)}`);
    row('wc', 'ИЗМЕНЕНИЕ ЗАПАСА за месяц (плюс — докупили, минус — израсходовали больше)', '₽', (i, c) => `=${X(c, 'wc_pay')}-${X(c, 'wc_use')}`, 'money', 'total');
    row('wc_cum', 'Деньги в запасе материалов (накопленно)', '₽', (i, c, pc) => (pc ? `=${pc}${r}+` : '=') + X(c, 'wc'), 'money', null, 'MAX');
    sub('Деньги и взносы инвестора');
    row('cf', 'Денежный поток (поступления − расходы − налоги − вложения − запас)', '₽', (i, c) => `=${X(c, 'receipts')}-${X(c, 'opex')}-${X(c, 'vat')}+${X(c, 'vat_in')}-${X(c, 'usn')}-${X(c, 'capex')}-${X(c, 'wc')}`, 'money', 'total');
    row('cum_cf', 'Накопленный денежный поток (без денег инвестора)', '₽', (i, c, pc) => (pc ? `=${pc}${r}+` : '=') + X(c, 'cf'), 'money', null, 'MIN');
    row('contrib', 'Инвестор уже внёс — факт (вписывайте сюда)', '₽', (i) => +s.contrib[i] || 0, 'money', 'input');
    row('fixed', 'Постоянные расходы месяца (персонал, аренда, обслуживание, прочие)', '₽', (i, c) => `=${X(c, 'staff')}+${X(c, 'rent')}+${X(c, 'maint')}+${X(c, 'other')}`);
    row('reserve', 'Неснижаемый остаток', '₽', (i, c) => `=${P.reserve_m}*${X(c, 'fixed')}`, 'money', null, null);
    // Служебные строки для каждого дня. На последний день относим и платежи за 29–31-е в коротких месяцах.
    const firstHelper = r;
    for (let day = 1; day <= 31; day++) {
      row('daily' + day, 'Поток к концу дня ' + day, '₽', (i,c) => {
        const nd = S.MONTHS[i-1].nd, t = Math.min(nd, day), x = key => X(c,key);
        let f = '=(' + x('receipts')+'-'+x('opex')+'+'+x('staff')+'+'+x('rent')+'+'+x('wc_use')+')*'+t+'/'+nd+'-'+x('rent');
        f += t === nd ? '-'+x('capex_sched') : '-SUMIFS('+V('C')+','+V('D')+','+M(c)+','+V('E')+',"<='+t+'")';
        if (t >= 10) f += '-'+x('staff')+'/2-'+x('new_pay');
        if (t >= 15) f += '-'+x('wc_pay');
        if (t >= 20) f += '-'+x('contingency');
        if (t >= 25) f += '-'+x('staff')+'/2';
        if (t >= 28) f += '-'+x('vat')+'+'+x('vat_in')+'-'+x('usn');
        return f;
      }, 'money', null, null);
    }
    for (let j = firstHelper; j < r; j++) ws.getRow(j).hidden = true;
    row('required', 'Нужно на начало месяца с учётом дневного резерва', '₽', (i,c) =>
      '=MAX(0,'+X(c,'reserve')+'-MIN('+X(c,'daily1')+':'+X(c,'daily31')+')-'+X(c,'contrib')+')', 'money', null, 'MAX');
    row('keep', 'Подушка и обязательства на три месяца вперёд', '₽', (i,c) => {
      let f = '=MAX(MAX('+P.payout_keep+','+P.reserve_m+')*'+X(c,'fixed'), offset = '';
      for (let j=i+1; j<=Math.min(N,i+3); j++) {
        f += ','+X(col(j),'required')+offset;
        offset += '-'+X(col(j),'cf')+'-'+X(col(j),'contrib');
      }
      return f+')';
    }, 'money', null, 'MAX');
    row('full', 'Все очереди введены и розлив начат', '', (i,c,pc) =>
      `=IF(OR(${pc ? X(pc,'full')+'=1' : 'FALSE'},AND(${X(c,'prod_l')}>0,SUMPRODUCT((${U('C')}>=${M(c)})*(${U('B')}>0)*(${U('D')}>0))=0)),1,0)`, 'int', null, 'MAX');
    R.cash = r + 2;
    row('need', 'ИНВЕСТОР ВНОСИТ В ЭТОМ МЕСЯЦЕ — ПЛАН', '₽', (i,c,pc) =>
      '=MAX(0,ROUND('+X(c,'required')+'-'+(pc ? X(pc,'cash') : 0)+',6))', 'money','total');
    row('payout', 'Возврат инвестору после ввода всех очередей', '₽', (i,c,pc) =>
      '=IF(AND('+P.payout_on+'=1,'+X(c,'full')+'=1,'+X(c,'need')+'=0,'+X(c,'contrib')+'=0),MAX(0,'+(pc ? X(pc,'cash') : 0)+'+'+X(c,'cf')+'-'+X(c,'keep')+'),0)');
    row('cash', 'ДЕНЬГИ НА СЧЁТЕ на конец месяца', '₽', (i, c, pc) => `=${pc ? pc + R.cash : 0}+${X(c, 'cf')}+${X(c, 'contrib')}+${X(c, 'need')}-${X(c, 'payout')}`, 'money', 'total', 'LAST');
    row('inv_cum', 'Внесено инвестором накопленно (факт + план)', '₽', (i, c) => `=SUM($${CF}${R.contrib}:${c}${R.contrib})+SUM($${CF}${R.need}:${c}${R.need})`, 'money', null, 'LAST');
    row('pb_flag', 'Окупились: накопленный поток устойчиво ≥ 0 (служебная)', '', (i, c, pc) => pc ? `=IF(AND(MIN(${X(c, 'cum_cf')}:${CL}${R.cum_cf})>=0,${X(pc, 'cum_cf')}<0),1,0)` : '=0', '0', null, null);
    row('eb_flag', 'EBITDA впервые > 0 (служебная)', '', (i, c, pc) => `=IF(AND(${X(c, 'ebitda')}>0,${X(c, 'rev')}>0,${pc ? X(pc, 'ebitda') + '<=0' : 'TRUE'}),1,0)`, '0', null, null);
    r++;
    const TEND = r;
    // итоги и проверки справа от пульта
    const rng = k => `$${CF}$${R[k]}:$${CL}$${R[k]}`, labels = `$${CF}$${T0 + 1}:$${CL}$${T0 + 1}`, years = `$${CF}$${YROW}:$${CL}$${YROW}`, ENDL = S.MONTHS[N - 1].label;
    band(ws, 4, 'Итоги сценария за ' + N + ' месяцев (' + S.MONTHS[0].label + ' — ' + ENDL + ')', 16, 25);
    const kp = [
      ['invest', 'ОБЩАЯ СУММА ВЛОЖЕНИЙ ИНВЕСТОРА, ₽', `=SUM(${rng('contrib')})+SUM(${rng('need')})`, 'money'],
      ['peak', 'Пиковая потребность в деньгах, ₽', `=-MIN(0,MIN(${rng('cum_cf')}))`, 'money'],
      ['eb_m', 'EBITDA в плюс с', `=IFERROR(INDEX(${labels},MATCH(1,${rng('eb_flag')},0)),"не в горизонте")`, 'txt'],
      ['pb', 'Окупаемость (накопленный поток ≥ 0)', `=IFERROR(INDEX(${labels},MATCH(1,${rng('pb_flag')},0)),"за горизонтом")`, 'txt'],
      ['pb_n', 'Окупаемость, на каком месяце', `=IFERROR(MATCH(1,${rng('pb_flag')},0),"за горизонтом")`, 'int'],
      ['cum', 'Накопленный поток за ' + N + ' месяцев (на конец ' + ENDL + '), ₽', `=${CL}${R.cum_cf}`, 'money'],
      ['payout', 'Все выплаты инвестору, ₽', `=SUM(${rng('payout')})`, 'money'],
      ['profit', 'Прибыль после налогов за ' + N + ' месяцев, ₽', `=SUM(${rng('profit')})`, 'money'],
      ['ebitda', 'EBITDA за ' + N + ' месяцев, ₽', `=SUM(${rng('ebitda')})`, 'money'],
      ['ebm', 'Маржинальность по EBITDA за ' + N + ' месяцев', `=IF(SUM(${rng('rev_net')})>0,SUM(${rng('ebitda')})/SUM(${rng('rev_net')}),0)`, 'pct1'],
      ['util', 'Максимальная загрузка линии', `=MAX(${rng('line_util')})`, 'pct'],
      ['cash', 'Деньги на счёте на конец ' + ENDL + ', ₽', `=${CL}${R.cash}`, 'money'],
      ['irr', 'IRR проекта за 5 лет, годовых', `=IFERROR((1+IRR(${rng('cf')},0.02))^12-1,"нет")`, 'pct1']];
    const K = {};
    kp.forEach((a, k) => { put(ws, 'P' + (5 + k), a[1]); ws.mergeCells(`P${5 + k}:U${5 + k}`); put(ws, 'V' + (5 + k), a[2], { fmt: a[3], bold: true, color: C.pri, h: 'right' }); ws.mergeCells(`V${5 + k}:Y${5 + k}`); K[a[0]] = 'V' + (5 + k); });
    // по годам
    const YH = 5 + kp.length + 1, YS = []; S.MONTHS.forEach(mm => { if (YS.indexOf(mm.y) < 0) YS.push(mm.y); });
    band(ws, YH, 'По годам', 16, 25);
    ['Год', 'Месяцев', 'Выручка без НДС, ₽', 'EBITDA, ₽', 'Маржа EBITDA', 'Прибыль после налогов, ₽', 'Денежный поток, ₽', 'Накопленный поток, ₽'].forEach((t, k) => put(ws, L(16 + k) + (YH + 1), t, { bold: true, wrap: true, h: 'center' }));
    ws.getRow(YH + 1).height = 40;
    const sy = (y, k) => `SUMIF(${years},${y},${rng(k)})`;
    YS.forEach((y, k) => { const rr = YH + 2 + k;
      put(ws, 'P' + rr, y, { fmt: '0', bold: true }); put(ws, 'Q' + rr, `=COUNTIF(${years},${y})`, { fmt: 'int' });
      put(ws, 'R' + rr, `=${sy(y, 'rev_net')}`, { fmt: 'money' }); put(ws, 'S' + rr, `=${sy(y, 'ebitda')}`, { fmt: 'money' }); put(ws, 'T' + rr, `=IF(R${rr}>0,S${rr}/R${rr},0)`, { fmt: 'pct1' });
      put(ws, 'U' + rr, `=${sy(y, 'profit')}`, { fmt: 'money' }); put(ws, 'V' + rr, `=${sy(y, 'cf')}`, { fmt: 'money' }); put(ws, 'W' + rr, `=SUM($V$${YH + 2}:V${rr})`, { fmt: 'money' }); });
    const YT = YH + 2 + YS.length;
    put(ws, 'P' + YT, 'Итого', { kind: 'total' }); put(ws, 'Q' + YT, `=SUM(Q${YH + 2}:Q${YT - 1})`, { kind: 'total', fmt: 'int' });
    ['R', 'S', 'U', 'V'].forEach(c => put(ws, c + YT, `=SUM(${c}${YH + 2}:${c}${YT - 1})`, { kind: 'total', fmt: 'money' })); put(ws, 'T' + YT, `=IF(R${YT}>0,S${YT}/R${YT},0)`, { kind: 'total', fmt: 'pct1' }); put(ws, 'W' + YT, `=W${YT - 1}`, { kind: 'total', fmt: 'money' });
    const H0 = YT + 2; band(ws, H0, 'Проверки — во всех строках должно быть OK', 16, 25);
    const ch = [
      ['Доли бутылок в сумме 100 %', `=IF(ABS(${S.FMT.map(f => P['sh' + f[0]]).join('+')}-1)<0.0001,"OK","ОШИБКА: сумма долей не 100 %")`],
      ['Все вложения попали в график оплат', `=IF(ABS(SUM(${rng('capex_sched')})-SUM(${V('C')}))<1,"OK","ОШИБКА: месяц оплаты пустой или вне 1–${N}")`],
      ...s.mats.map(mt => [mt.name + ': запас не уходит в минус', `=IF(MIN(${rng(mt.key + '_stock')})<-0.5,"ОШИБКА: не хватает — партия или месяц 1-го заказа","OK")`]),
      ['Линия розлива успевает', `=IF(MAX(${rng('line_util')})>1.0001,"ВНИМАНИЕ: линия не успевает","OK")`],
      ['План продаж обеспечен производством', `=IF(SUM(${rng('lost_l')})>1,"ВНИМАНИЕ: план выше производства","OK")`],
      ['Налоговый режим: УСН с базовой ставкой НДС', `=IF(SUM(${rng('osn')})>0,"ВНИМАНИЕ: с "&INDEX(${labels},MATCH(1,${rng('osn')},0))&" общий режим — НДС и налог на прибыль",IF(MAX(${rng('vat_rate')})>${P.vat_rate},"ВНИМАНИЕ: НДС на УСН по повышенной ставке","OK"))`]];
    ch.forEach((a, k) => { put(ws, 'P' + (H0 + 1 + k), a[0]); ws.mergeCells(`P${H0 + 1 + k}:U${H0 + 1 + k}`); put(ws, 'V' + (H0 + 1 + k), a[1], { bold: true, h: 'left' }); ws.mergeCells(`V${H0 + 1 + k}:Y${H0 + 1 + k}`); });
    ws.addConditionalFormatting({ ref: `V${H0 + 1}:V${H0 + ch.length}`, rules: [{ type: 'cellIs', operator: 'notEqual', formulae: ['"OK"'], priority: 1, style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: C.err } }, font: { color: { argb: 'FFB00020' }, bold: true } } }] });
    ws.addConditionalFormatting({ ref: `${CF}${R.need}:${CL}${R.need}`, rules: [{ type: 'cellIs', operator: 'greaterThan', formulae: [0], priority: 2, style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: 'FFC6E0B4' } }, font: { bold: true } } }] });
    ws.addConditionalFormatting({ ref: `${CF}${R.line_util}:${CL}${R.line_util}`, rules: [{ type: 'cellIs', operator: 'greaterThan', formulae: [1], priority: 3, style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: 'FFFFE699' } } } }] });

    /* ---------- графики: сами диаграммы вставляются в файл после записи (addCharts), здесь — лист и описание ---------- */
    const wsG = wb.addWorksheet('Графики', { views: [{ showGridLines: false }] });
    put(wsG, 'A1', 'Графики сценария «' + s.name + '»', { bold: true, size: 14, color: C.pri });
    put(wsG, 'A2', 'Диаграммы построены по листу «Кейс» и пересчитываются вместе с ним: поменяйте жёлтую ячейку — графики обновятся.', { kind: 'note' });
    put(wsG, 'A3', 'Окупаемость:', { bold: true }); put(wsG, 'C3', `=${q('Кейс')}${K.pb}`, { bold: true, color: C.pri, h: 'left' });
    put(wsG, 'E3', 'на месяце №', {}); put(wsG, 'G3', `=${q('Кейс')}${K.pb_n}`, { bold: true, color: C.pri, h: 'left', fmt: 'int' });
    put(wsG, 'I3', 'Вносит инвестор, ₽:', {}); put(wsG, 'L3', `=${q('Кейс')}${K.invest}`, { bold: true, color: C.pri, h: 'left', fmt: 'money' });
    for (let c = 1; c <= 18; c++) wsG.getColumn(c).width = 12;
    wsG.pageSetup = { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 }; // печать: вся ширина листа на одну страницу
    const KS = q('Кейс'), cref = k => `${KS}$${CF}$${R[k]}:$${CL}$${R[k]}`, mcats = `${KS}$${CF}$${T0 + 1}:$${CL}$${T0 + 1}`, yref = c => `${KS}$${c}$${YH + 2}:$${c}$${YT - 1}`;
    const charts = { sheet: 'Графики', items: [
      { title: 'Окупаемость: накопленный денежный поток без денег инвестора, млн ₽', at: [0, 4, 15, 26], cats: mcats, skip: 3,
        bars: [{ name: 'Денежный поток за месяц', ref: cref('cf'), color: 'A9C4D4' }], lines: [{ name: 'Накопленный денежный поток', ref: cref('cum_cf'), color: '00533E' }] },
      { title: 'Деньги на счёте и взносы инвестора, млн ₽', at: [0, 27, 15, 49], cats: mcats, skip: 3,
        bars: [], lines: [{ name: 'Внесено инвестором накопленно', ref: cref('inv_cum'), color: 'C0392B' }, { name: 'Деньги на счёте на конец месяца', ref: cref('cash'), color: '2E75B6' }] },
      { title: 'Выручка без НДС, операционные расходы и EBITDA по месяцам, млн ₽', at: [0, 50, 15, 72], cats: mcats, skip: 3,
        bars: [{ name: 'EBITDA', ref: cref('ebitda'), color: 'A9D18E' }], lines: [{ name: 'Выручка без НДС', ref: cref('rev_net'), color: '00533E' }, { name: 'Операционные расходы', ref: cref('opex'), color: 'C0392B' }] },
      { title: 'По годам: EBITDA, прибыль после налогов и денежный поток, млн ₽', at: [0, 73, 15, 95], cats: yref('P'), catNum: true, skip: 1,
        bars: [{ name: 'EBITDA', ref: yref('S'), color: 'A9D18E' }, { name: 'Прибыль после налогов', ref: yref('U'), color: '00533E' }, { name: 'Денежный поток', ref: yref('V'), color: '2E75B6' }], lines: [] }] };

    /* ---------- по дням (значения) ---------- */
    if (res) {
      const wsD = wb.addWorksheet('По дням', { views: [{ showGridLines: false, state: 'frozen', ySplit: 3 }] });
      put(wsD, 'A1', 'Подневная раскладка — значения из модели (не формулы)', { bold: true, size: 14, color: C.pri });
      put(wsD, 'A2', 'Зарплата — 10-го и 25-го, аренда — 1-го, закупки материалов — 15-го, налоги — 28-го, взнос инвестора — 1-го; остальное равномерно по дням. Итог месяца совпадает с листом «Кейс».', { kind: 'note' });
      const hd = ['Дата', 'Деньги на счёте, ₽', 'Готовая вода, л'].concat(s.mats.map(mt => mt.name + ' на складе, ' + (mt.unit || 'шт')), s.mats.map(mt => mt.name + ' в пути, ' + (mt.unit || 'шт')), ['Событие дня']);
      hd.forEach((t, k) => put(wsD, L(k + 1) + 3, t, { kind: 'head', wrap: true }));
      const evd = {}; res.ev.forEach(e => { if (e.kind !== 'pay') (evd[e.day] = evd[e.day] || []).push(e.label + ': ' + Math.round(e.amt).toLocaleString('ru-RU') + ' ₽'); });
      for (let x = 0; x < S.DAYS; x++) { const dt = S.dateOf(x), rr = 4 + x;
        const c = wsD.getCell('A' + rr); c.value = new Date(Date.UTC(dt.y, dt.m, dt.dom)); c.numFmt = 'dd.mm.yyyy';
        const vals = [res.d.cash[x], res.d.fg_l[x]].concat(s.mats.map(mt => res.d[mt.key][x]), s.mats.map(mt => res.d[mt.key + '_way'][x]));
        vals.forEach((v, k) => { const cc = wsD.getCell(L(k + 2) + rr); cc.value = Math.round(v); cc.numFmt = '#,##0'; });
        if (evd[x]) wsD.getCell(L(vals.length + 2) + rr).value = evd[x].join('; '); }
      wsD.getColumn(1).width = 12; for (let k = 2; k <= hd.length - 1; k++) wsD.getColumn(k).width = 18; wsD.getColumn(hd.length).width = 90;
    }
    /* ---------- резюме: сценарий против базы (значения) ---------- */
    if (summary && summary.kpi) {
      const wsR = wb.addWorksheet('Резюме', { views: [{ showGridLines: false }] });
      put(wsR, 'A1', 'Резюме сценария «' + s.name + '»', { bold: true, size: 14, color: C.pri });
      put(wsR, 'A2', 'Значения на момент выгрузки. Вложения инвестора расписаны за срок, пока он вносит деньги: вложения, операционные расходы за вычетом поступлений от покупателей и остаток на счёте.', { kind: 'note' });
      let rr = 4; const inv = summary.inv || [];
      if (inv.length) { ['На что идут деньги инвестора', 'Сумма, ₽', 'Доля взносов'].forEach((t, k) => put(wsR, L(k + 1) + rr, t, { kind: 'head' })); const top = rr + 1;
        inv.forEach(r => { rr++; put(wsR, 'A' + rr, (r[2] === 2 ? '      ' : r[2] === 1 ? '   ' : '') + r[0], { kind: r[2] === 0 ? 'total' : null, bold: r[2] === 1 }); put(wsR, 'B' + rr, Math.round(r[1]), { fmt: 'money', h: 'right', kind: r[2] === 0 ? 'total' : null, bold: r[2] === 1 }); put(wsR, 'C' + rr, `=IF($B$${top}=0,0,B${rr}/$B$${top})`, { fmt: '0.0%', h: 'right', kind: r[2] === 0 ? 'total' : null }); if (r[3]) put(wsR, 'D' + rr, r[3], { kind: 'note' }); });
        rr += 2; }
      if ((summary.years || []).length) { ['По годам', 'Месяцев', 'Выручка без НДС, ₽', 'EBITDA, ₽', 'Маржа EBITDA', 'Прибыль после налогов, ₽', 'Денежный поток, ₽', 'Накопленный поток, ₽'].forEach((t, k) => put(wsR, L(k + 1) + rr, t, { kind: 'head', wrap: true })); wsR.getRow(rr).height = 30;
        summary.years.forEach(y => { rr++; put(wsR, 'A' + rr, y[0], { fmt: '0', bold: true, h: 'left' }); put(wsR, 'B' + rr, y[1], { fmt: 'int', h: 'right' }); [2, 3, 5, 6, 7].forEach(q => put(wsR, L(q + 1) + rr, Math.round(y[q]), { fmt: 'money', h: 'right' })); put(wsR, 'E' + rr, y[4], { fmt: '0.0%', h: 'right' }); });
        rr += 2; }
      ['Показатель', 'Значение'].forEach((t, k) => put(wsR, L(k + 1) + rr, t, { kind: 'head' }));
      summary.kpi.forEach(r => { rr++; const pct = r[2] === 'pct', v = r[1] === null ? 'нет' : (typeof r[1] === 'number' && !pct) ? Math.round(r[1]) : r[1]; put(wsR, 'A' + rr, r[0]); put(wsR, 'B' + rr, v, { fmt: pct ? '0.0%' : 'money', h: 'right', bold: true }); });
      wsR.getColumn(1).width = 74; wsR.getColumn(2).width = 22; [3, 4, 5, 6, 7, 8].forEach(q => { wsR.getColumn(q).width = 20; });
    }
    /* ---------- журнал и справка ---------- */
    const wsJ = wb.addWorksheet('Журнал', { views: [{ showGridLines: false }] });
    put(wsJ, 'A1', 'Журнал изменений сценария «' + s.name + '»', { bold: true, size: 14, color: C.pri });
    ['Когда', 'Что изменили', 'Вложения инвестора, Δ ₽', 'Окупаемость, Δ мес'].forEach((t, k) => put(wsJ, L(k + 1) + 3, t, { kind: 'head' }));
    (journal || []).forEach((j, k) => { put(wsJ, 'A' + (4 + k), j.t); put(wsJ, 'B' + (4 + k), j.text); put(wsJ, 'C' + (4 + k), Math.round(j.dInv || 0), { fmt: '+#,##0;-#,##0;0' }); put(wsJ, 'D' + (4 + k), j.dPb || 0, { fmt: '+0;-0;0' }); });
    wsJ.getColumn(1).width = 18; wsJ.getColumn(2).width = 80; wsJ.getColumn(3).width = 24; wsJ.getColumn(4).width = 20;
    const wsH = wb.addWorksheet('Как читать', { views: [{ showGridLines: false }] });
    put(wsH, 'A1', 'Как читать этот файл', { bold: true, size: 14, color: C.pri });
    (g.DOC_XLSX || []).forEach((t, k) => { put(wsH, 'A' + (3 + k), t, { wrap: true, bold: /^[А-ЯЁ0-9 «»—,.]+$/.test(t) && t.length < 60 }); });
    wsH.getColumn(1).width = 130;
    return { wb, charts, R, P, K, T0, TEND, years: { rows: YS.map((y, k) => ({ y, row: YH + 2 + k })), total: YT }, checks: { r0: H0 + 1, n: ch.length }, lists: { s0, s1, sT, c0, c1, u0, u1, q0, q1, t0, t1 } };
  }
  g.DOC_XLSX = [
    'ЧТО ЭТО', 'Файл выгружен из финансовой модели «АРКТИКА». Срок окупаемости отражает поток проекта. Для возврата взносов учитываются только выплаты инвестору.',
    'ЛИСТЫ', '«Кейс» — параметры (сверху) и расчёт по месяцам на 5 лет (ниже). Справа от параметров — итоги, таблица по годам и проверки.',
    '«Персонал» — список людей: оклад, с какого и по какой месяц работает. «Кейс» берёт отсюда сумму окладов за месяц.',
    '«Вложения» — список покупок и платежей: сумма, месяц, начислять ли резерв 10 % на непредвиденное.', '«Установки» — два типа установок (ТИП-А30 и ТИП-Б130): литры, цена, сколько на старте; ниже — партии докупки по типам.',
    '«Продажи» — план продаж в литрах в месяц; каждая строка задаёт новый уровень с указанного месяца.', '«Графики» — диаграммы по листу «Кейс»: окупаемость (накопленный денежный поток), деньги на счёте и взносы инвестора, выручка — расходы — EBITDA, итоги по годам.',
    '«По дням» — подневные остатки денег и склада (значения, не формулы). «Журнал» — что и когда меняли на сайте.', '«Резюме» — на что идут деньги инвестора, итоги по годам и главные показатели сценария (значения на момент выгрузки).',
    'ЦВЕТА', 'Жёлтое — ввод. Белое — формулы. Зелёное — итоги. Любую белую ячейку в таблице по месяцам можно перебить фактом.',
    'ГЛАВНЫЕ СТРОКИ', '«Инвестор вносит в этом месяце — план»: сколько внести, чтобы на счёте остался неснижаемый остаток. Столбец «Итого» — общая сумма.',
    '«Накопленный денежный поток (без денег инвестора)»: сколько проект заработал или потратил с первого дня. Стал ≥ 0 — проект окупился.',
    '«Склад готовой воды»: разлито минус продано. Растёт — производим больше, чем продаём.',
    '«Запас на складе и в пути» по крышкам, преформам или стеклянным бутылкам, этикеткам, паллетам и стрейч-плёнке: не должен уходить в минус.', 'Тара переключается одной жёлтой ячейкой «Тара» (0 — ПЭТ, 1 — стекло): цены, вес, размеры и закупки берутся по выбранному типу.', 'Бутылок на паллете считается из размеров бутылки, упаковки и ограничений паллеты по высоте и весу — блок «Паллеты и размеры бутылок».',
    'УПРОЩЕНИЯ', 'Материалы списываются в расходы при розливе, деньги за них уходят при оплате партии. Амортизации нет — считаем деньги.',
    'Взносы на зарплату — одним коэффициентом. НДС 5 % после 20 млн ₽ поступлений с начала года. УСН 5 % от прибыли месяца, минимум 1 % поступлений.'
  ];
  /* ---------- диаграммы Excel: ExcelJS их не умеет, поэтому части файла (chart, drawing, связи) дописываются в готовый xlsx ---------- */
  const xe = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const NSC = 'http://schemas.openxmlformats.org/drawingml/2006/chart', NSA = 'http://schemas.openxmlformats.org/drawingml/2006/main', NSR = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', XMLH = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  function chartXml(ch, n) {
    const ax1 = 5000 + n * 10, ax2 = ax1 + 1; let idx = 0;
    const cat = ch.catNum ? `<c:cat><c:numRef><c:f>${xe(ch.cats)}</c:f></c:numRef></c:cat>` : `<c:cat><c:strRef><c:f>${xe(ch.cats)}</c:f></c:strRef></c:cat>`;
    const head = sr => `<c:idx val="${idx}"/><c:order val="${idx++}"/><c:tx><c:v>${xe(sr.name)}</c:v></c:tx>`, val = sr => `<c:val><c:numRef><c:f>${xe(sr.ref)}</c:f></c:numRef></c:val>`;
    const bars = !ch.bars.length ? '' : `<c:barChart><c:barDir val="col"/><c:grouping val="clustered"/><c:varyColors val="0"/>` +
      ch.bars.map(sr => `<c:ser>${head(sr)}<c:spPr><a:solidFill><a:srgbClr val="${sr.color}"/></a:solidFill></c:spPr><c:invertIfNegative val="0"/>${cat}${val(sr)}</c:ser>`).join('') +
      `<c:gapWidth val="${ch.bars.length > 1 ? 80 : 40}"/><c:axId val="${ax1}"/><c:axId val="${ax2}"/></c:barChart>`;
    const lines = !ch.lines.length ? '' : `<c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/>` +
      ch.lines.map(sr => `<c:ser>${head(sr)}<c:spPr><a:ln w="28575" cap="rnd"><a:solidFill><a:srgbClr val="${sr.color}"/></a:solidFill><a:round/></a:ln></c:spPr><c:marker><c:symbol val="none"/></c:marker>${cat}${val(sr)}<c:smooth val="0"/></c:ser>`).join('') +
      `<c:marker val="1"/><c:axId val="${ax1}"/><c:axId val="${ax2}"/></c:lineChart>`;
    const grey = '<c:spPr><a:ln w="6350"><a:solidFill><a:srgbClr val="D9D9D9"/></a:solidFill></a:ln></c:spPr>';
    return XMLH + `<c:chartSpace xmlns:c="${NSC}" xmlns:a="${NSA}" xmlns:r="${NSR}"><c:roundedCorners val="0"/><c:chart>` +
      `<c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="1200" b="1"/></a:pPr><a:r><a:rPr lang="ru-RU" sz="1200" b="1"/><a:t>${xe(ch.title)}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title><c:autoTitleDeleted val="0"/>` +
      `<c:plotArea><c:layout/>${bars}${lines}` +
      `<c:catAx><c:axId val="${ax1}"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="b"/><c:numFmt formatCode="General" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="low"/><c:crossAx val="${ax2}"/><c:crosses val="autoZero"/><c:auto val="1"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/><c:tickLblSkip val="${ch.skip || 1}"/><c:noMultiLvlLbl val="0"/></c:catAx>` +
      `<c:valAx><c:axId val="${ax2}"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="l"/><c:majorGridlines>${grey}</c:majorGridlines><c:numFmt formatCode="#,##0.0,," sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:crossAx val="${ax1}"/><c:crosses val="autoZero"/><c:crossBetween val="between"/></c:valAx>` +
      `</c:plotArea><c:legend><c:legendPos val="b"/><c:overlay val="0"/></c:legend><c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart></c:chartSpace>`;
  }
  function drawingXml(items) {
    const NSX = 'http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing', pt = (t, c, r) => `<xdr:${t}><xdr:col>${c}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${r}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:${t}>`;
    return XMLH + `<xdr:wsDr xmlns:xdr="${NSX}" xmlns:a="${NSA}">` + items.map((ch, k) => `<xdr:twoCellAnchor editAs="oneCell">${pt('from', ch.at[0], ch.at[1])}${pt('to', ch.at[2], ch.at[3])}` +
      `<xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="${k + 2}" name="Диаграмма ${k + 1}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm>` +
      `<a:graphic><a:graphicData uri="${NSC}"><c:chart xmlns:c="${NSC}" xmlns:r="${NSR}" r:id="rId${k + 1}"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:twoCellAnchor>`).join('') + '</xdr:wsDr>';
  }
  /* buf — файл, записанный ExcelJS; возвращает новый файл с диаграммами на листе charts.sheet. Если что-то не сошлось — отдаёт исходный файл без диаграмм */
  async function addCharts(JSZip, buf, charts, outType) {
    const type = outType || 'uint8array';
    try {
      const zip = await JSZip.loadAsync(buf), RELP = 'http://schemas.openxmlformats.org/package/2006/relationships';
      const wbx = await zip.file('xl/workbook.xml').async('string'), rels = await zip.file('xl/_rels/workbook.xml.rels').async('string');
      const sm = new RegExp('<sheet\\b[^>]*name="' + xe(charts.sheet) + '"[^>]*>').exec(wbx); if (!sm) throw new Error('нет листа ' + charts.sheet);
      const rid = /r:id="([^"]+)"/.exec(sm[0])[1], rel = new RegExp('<Relationship\\b[^>]*Id="' + rid + '"[^>]*>').exec(rels), target = /Target="([^"]+)"/.exec(rel[0])[1].replace(/^\/?xl\//, '').replace(/^\//, '');
      const sheetPath = 'xl/' + target, sheetFile = sheetPath.split('/').pop(), relPath = 'xl/worksheets/_rels/' + sheetFile + '.rels';
      let sx = await zip.file(sheetPath).async('string'); if (/<drawing\b/.test(sx) || zip.file(relPath)) throw new Error('на листе уже есть рисунки');
      const D = 'drawing901.xml', cn = k => 'chart90' + (k + 1) + '.xml';
      sx = sx.replace('</worksheet>', `<drawing xmlns:r="${NSR}" r:id="rId1"/></worksheet>`); zip.file(sheetPath, sx);
      zip.file(relPath, XMLH + `<Relationships xmlns="${RELP}"><Relationship Id="rId1" Type="${NSR}/drawing" Target="../drawings/${D}"/></Relationships>`);
      zip.file('xl/drawings/' + D, drawingXml(charts.items));
      zip.file('xl/drawings/_rels/' + D + '.rels', XMLH + `<Relationships xmlns="${RELP}">` + charts.items.map((c, k) => `<Relationship Id="rId${k + 1}" Type="${NSR}/chart" Target="../charts/${cn(k)}"/>`).join('') + '</Relationships>');
      charts.items.forEach((c, k) => zip.file('xl/charts/' + cn(k), chartXml(c, k + 1)));
      let ct = await zip.file('[Content_Types].xml').async('string');
      ct = ct.replace('</Types>', `<Override PartName="/xl/drawings/${D}" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>` + charts.items.map((c, k) => `<Override PartName="/xl/charts/${cn(k)}" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>`).join('') + '</Types>');
      zip.file('[Content_Types].xml', ct);
      return { buf: await zip.generateAsync({ type, compression: 'DEFLATE' }), charts: charts.items.length };
    } catch (e) { return { buf, charts: 0, error: String(e && e.message || e) }; }
  }
  g.Xls = { build, addCharts };
})(typeof window !== 'undefined' ? window : globalThis);
