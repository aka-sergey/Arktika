// Две тары (стекло + ПЭТ): 1) без режима всё бит-в-бит как в прежнем ядре; 2) режим включён, но плана ПЭТ нет — деньги те же;
// 3) «весь план в ПЭТ через вторую тару» = обычный сценарий ПЭТ; 4) балансы литров, бутылок и материалов; 5) раскладка цены сходится
const fs=require('fs'), vm=require('vm'); const load=f=>{ const g={}; g.globalThis=g; vm.runInNewContext(fs.readFileSync(__dirname+'/'+f,'utf8'),g); return g.Sim; };
const S=load('../src/engine.js'), O=null;
const mk=f=>{const s=S.defaults(); f&&f(s); return s;}, B=(type,qty,month)=>({id:'b'+Math.random(),type,qty,month});
const SC={ base:mk(), glass:mk(s=>{s.p.glass=1;}), f075:mk(s=>{s.p.sh05=0.2;s.p.sh07=0.26;}), fg:mk(s=>{s.p.fg_days=20;}), idx:mk(s=>{s.p.idx_rep=1;}),
  osn:mk(s=>{s.batches.push(B('B',60,8)); s.plan.push({id:'p2',month:8,liters:260000}); s.p.shifts=3;}), units:mk(s=>{s.batches.push(B('B',10,9),B('A',5,30)); s.plan.push({id:'p2',month:9,liters:62700});}) };
let file={}; try { file=JSON.parse(fs.readFileSync(process.argv[2]||__dirname+'/../scenarios.json','utf8')).scenarios; } catch(e) {}
Object.keys(file).forEach((n,i)=>{ const z=S.defaults(), s=JSON.parse(JSON.stringify(file[n])); s.p=Object.assign({},z.p,s.p); z.mats.forEach(t=>{ if(!s.mats.find(q=>q.key===t.key)) s.mats.push(t); }); s.contrib=s.contrib||{}; s.batches=s.batches||[]; SC['файл'+(i+1)]=s; });
let bad=0; const fail=t=>{ bad++; if (bad<=12) console.log('НЕ СОШЛОСЬ:',t); };
// 1
if (O) { let n=0; for (const k of Object.keys(SC)) { const a=S.sim(SC[k]), b=O.sim(SC[k]); for (const key of Object.keys(b.m)) for (let i=0;i<S.N;i++) { n++; if (!Object.is(a.m[key][i],b.m[key][i])) { fail(k+' '+key+(i+1)+' '+a.m[key][i]+' / '+b.m[key][i]); break; } }
    for (const key of ['invest','paybackM','cumEnd','profitTotal','minCash','irr']) if (!Object.is(a.k[key],b.k[key])) fail(k+' k.'+key);
    for (const key of Object.keys(b.d)) for (let x=0;x<S.DAYS;x++) if (!Object.is(a.d[key][x],b.d[key][x])) { fail(k+' d.'+key+' день '+x); break; }
    if (JSON.stringify(a.alerts)!==JSON.stringify(b.alerts)) fail(k+' тревоги'); }
  console.log('1. прежнее ядро и новое, одна тара: сценариев',Object.keys(SC).length,'| сверено чисел',n,'|',bad?'есть расхождения':'бит в бит'); } else console.log('1. прежнего ядра рядом нет — пропущено');
// 2
{ const b0=bad; for (const k of ['glass','файл1','файл6']) { if(!SC[k]) continue; const s=JSON.parse(JSON.stringify(SC[k])); if(!s.p.glass || s.p.mix) continue; const a=S.sim(s); s.p.mix=1; s.plan.forEach(x=>{x.pet=0;}); const b=S.sim(s);
    for (const key of ['rev','cf','cash','materials','wc','pallets','bottles','sold_l','prod_l','line_util','need']) for (let i=0;i<S.N;i++) if (Math.abs(a.m[key][i]-b.m[key][i])>1e-6) { fail('доля ПЭТ 0: '+k+' '+key+(i+1)); break; } }
  console.log('2. режим двух тар с долей ПЭТ 0 % — деньги те же:',bad===b0?'да':'НЕТ'); }
// 3
{ const b0=bad; const A=mk(s=>{ s.p.sh03=0.1; s.p.sh05=0.3; s.p.sh07=0.2; s.p.sh10=0.4; s.p.fg_days=10; s.plan=[{id:'a',month:1,liters:20000},{id:'b',month:20,liters:40000}]; s.batches.push(B('B',10,18)); });
  const M=JSON.parse(JSON.stringify(A)); Object.assign(M.p,{glass:1,mix:1,pet_m:1,psh03:0.1,psh05:0.3,psh07:0.2,psh10:0.4,pp03:A.p.p03,pp05:A.p.p05,pp07:A.p.p07,pp10:A.p.p10}); M.plan=A.plan.map(x=>Object.assign({pet:1},x));
  const a=S.sim(A), b=S.sim(M); let w=0, wk='';
  for (const key of ['rev','receipts','vat','materials','energy','opex','ebitda','usn','wc_pay','wc_use','cf','cash','need','pallets','bottles','sold_l','prod_l','fg_l','line_util']) for (let i=0;i<S.N;i++) { const d=Math.abs(a.m[key][i]-b.m[key][i]); if (d>w) { w=d; wk=key+(i+1); } }
  if (w>1e-4) fail('ПЭТ второй тарой ≠ сценарий ПЭТ: '+wk+' '+w);
  for (const f of S.FMT) for (let i=0;i<S.N;i++) if (Math.abs(a.m['b'+f[0]][i]-b.m['q'+f[0]][i])>1e-6) { fail('бутылки '+f[0]); break; }
  for (const key of ['cap','pf','label','pallet','stretch']) for (let i=0;i<S.N;i++) if (a.ord[key][i]!==b.ord[key][i]) { fail('заказы '+key+' мес '+(i+1)); break; }
  console.log('3. весь план в ПЭТ через вторую тару = обычный сценарий ПЭТ: макс. расхождение',w.toExponential(1),wk,'|',bad===b0?'сходится':'НЕТ'); }
// 4, 5
{ const b0=bad; const cases={ 'обе тары':mk(s=>{ Object.assign(s.p,{glass:1,mix:1,pet_m:14,psh03:0,psh05:0.7,psh07:0,psh10:0.3,fg_days:7}); s.plan=[{id:'q',month:1,liters:25650},{id:'q1',month:12,liters:50000,pet:0.4},{id:'q2',month:30,liters:60000,pet:0.7}]; s.batches.push(B('B',10,12)); }),
    'воды не хватает':mk(s=>{ Object.assign(s.p,{glass:1,mix:1,pet_m:10}); s.plan=[{id:'q',month:1,liters:90000,pet:0.5}]; }),
    'линия не успевает':mk(s=>{ Object.assign(s.p,{glass:1,mix:1,pet_m:10,bph:300}); s.plan=[{id:'q',month:1,liters:70000,pet:0.3}]; s.batches.push(B('B',20,8)); }) };
  if (SC['файл6']) { const s=JSON.parse(JSON.stringify(SC['файл6'])); Object.assign(s.p,{glass:1,mix:1,pet_m:20,psh03:0,psh05:0.5,psh07:0,psh10:0.5}); s.plan.forEach(x=>{x.pet=0.3;}); cases['общий сценарий + ПЭТ']=s; }
  for (const n of Object.keys(cases)) { const s=cases[n], p=s.p, r=S.sim(s), m=r.m, pr=r.prices; let e=0; const E=(x,t)=>{ if (Math.abs(x)>e) e=Math.abs(x); if (Math.abs(x)>1e-6) fail(n+': '+t+' '+x); };
    let fg1=0, fg2=0;
    for (let k=0;k<S.N;k++) { E(m.plan1_l[k]+m.plan2_l[k]-m.plan_l[k],'план'); E(m.prod1_l[k]+m.prod2_l[k]-m.prod_l[k],'розлив'); E(m.sold1_l[k]+m.sold2_l[k]-m.sold_l[k],'продажи');
      E(m.prod_l[k]-m.cap_l[k]>1e-9?1:0,'розлив выше мощности'); E(m.prod_b[k]-r.k.lineCapB>1e-6?1:0,'розлив выше линии');
      fg1+=m.prod1_l[k]-m.sold1_l[k]; fg2+=m.prod2_l[k]-m.sold2_l[k]; E(fg1-m.fg1_l[k],'склад стекла'); E(fg2-m.fg2_l[k],'склад ПЭТ'); E(Math.min(0,m.fg1_l[k]+1e-9,m.fg2_l[k]+1e-9),'склад ниже нуля');
      if (k+1<p.pet_m) E(m.sold2_l[k],'ПЭТ до срока'); { let sh=0.5; s.plan.slice().sort((a,b)=>a.month-b.month).forEach(z=>{ if (z.month<=k+1) sh=z.pet==null?0.5:z.pet; }); const se=k+1>=p.pet_m?sh:0; E(m.plan2_l[k]-m.plan_l[k]*se,'доля ПЭТ в плане'); }
      E(S.FMT.reduce((q,f)=>q+m['b'+f[0]][k]*f[1],0)-m.sold1_l[k]*S.shOf(p).reduce((a,b)=>a+b,0),'литры стекла в бутылках'); E(S.FMT.reduce((q,f)=>q+m['q'+f[0]][k]*f[1],0)-m.sold2_l[k]*S.shOf(p,'psh').reduce((a,b)=>a+b,0),'литры ПЭТ в бутылках');
      E(r.useBy.gb[k]-m.use_pcs[k],'расход стекла'); E(r.useBy.pf[k]-m.use2_pcs[k],'расход преформ'); E(r.useBy.cap[k]-m.use2_pcs[k],'расход крышек ПЭТ'); E(r.useBy.label[k]-m.use_pcs[k]-m.use2_pcs[k],'расход этикеток');
      const ic=S.idxC(p,k+1), mat=(S.FMT.reduce((q,f,j)=>q+m.prod1_l[k]*p['sh'+f[0]]/f[1]*pr.m[j]+m.prod2_l[k]*p['psh'+f[0]]/f[1]*pr.pet.m[j],0)/(1-p.waste)+m.pallets[k]*(p.pallet_price+p.stretch_per*p.stretch_price))*ic+(k+1===p.pilots_m?p.pilots:0);
      E((mat-m.materials[k])/Math.max(1,mat),'материалы'); const noPk=(S.FMT.reduce((q,f,j)=>q+m.prod1_l[k]*p['sh'+f[0]]/f[1]*(pr.m[j]-p.pack-pr.tray[j])+m.prod2_l[k]*p['psh'+f[0]]/f[1]*(pr.pet.m[j]-p.pack-pr.pet.tray[j]),0)/(1-p.waste)+m.pallets[k]*(p.pallet_price+p.stretch_per*p.stretch_price))*ic;
      E((m.wc_use[k]-noPk)/Math.max(1,noPk),'расход со склада = материалы без плёнки и лотка'); }
    const P=S.unitPeriods(r); let uw=0, cnt=0; for (const key of ['y1','y5','all']) { const u=S.unit(s,r,P[key][0],P[key][1]); if (!(u.B>0)) continue; cnt=u.fm.length; uw=Math.max(uw,Math.abs(u.check),Math.abs(u.profitUnit-u.profitModel));
      u.fm.forEach(f=>{ const parts=f.vat+f.tare.total+f.energy+f.staffP+f.staffO+f.rent+f.maint+f.dep+f.logist+f.returns+f.mkt+f.tax+f.profit; if (Math.abs(parts-f.price)>1e-6) fail(n+': части цены '+f.key); }); }
    if (uw>0.01) fail(n+': раскладка цены '+uw);
    const pet=S.FMT.reduce((q,f)=>q+m['q'+f[0]].reduce((a,b)=>a+b,0),0), gl=S.FMT.reduce((q,f)=>q+m['b'+f[0]].reduce((a,b)=>a+b,0),0);
    console.log('4.',n.padEnd(22),'| бутылок стекло',Math.round(gl),'ПЭТ',Math.round(pet),'| недопродано л',Math.round(r.k.lostL),'| загрузка линии',Math.round(r.k.maxUtil*100)+'%','| балансы, макс',e.toExponential(1),'| раскладка цены:',cnt,'бутылок, расх.',uw.toFixed(4),'| окуп.',r.k.paybackM||'нет','| тревоги',r.alerts.length); }
  console.log('   балансы и раскладка:',bad===b0?'сходится':'НЕТ'); }
console.log(bad?'ЕСТЬ РАСХОЖДЕНИЯ: '+bad:'все сходится'); process.exitCode=bad?1:0;
