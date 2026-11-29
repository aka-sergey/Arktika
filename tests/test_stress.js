// Стресс-тест: цены без НДС, пороги уровня цен, порог «бутылка в ноль», сценарий не меняется
require('../src/engine.js'); const S=globalThis.Sim; const fs=require('fs');
const mk=f=>{const s=S.defaults(); f&&f(s); return s;}, B=(type,qty,month)=>({id:'b'+Math.random(),type,qty,month});
const SC={ base:mk(), glass:mk(s=>{s.p.glass=1;}), big:mk(s=>{s.p.glass=1; s.batches.push(B('B',60,8)); s.plan.push({id:'p2',month:8,liters:260000}); s.p.shifts=3;}),
  mix:mk(s=>{Object.assign(s.p,{glass:1,mix:1,pet_m:14,psh03:0,psh05:0.7,psh07:0,psh10:0.3,pp05:85,pp10:130}); s.plan=[{id:'q',month:1,liters:25650},{id:'q1',month:12,liters:50000,pet:0.4}]; s.batches.push(B('B',10,12));}) };
try { const d=JSON.parse(fs.readFileSync(process.argv[2]||__dirname+'/../scenarios.json','utf8')).scenarios; Object.keys(d).forEach((n,i)=>{ const z=S.defaults(), s=JSON.parse(JSON.stringify(d[n])); s.p=Object.assign({},z.p,s.p); z.mats.forEach(t=>{ if(!s.mats.find(q=>q.key===t.key)) s.mats.push(t); }); s.contrib=s.contrib||{}; s.batches=s.batches||[]; SC['файл'+(i+1)]=s; }); } catch(e) {}
let bad=0; const fail=t=>{ bad++; if (bad<15) console.log('НЕ СОШЛОСЬ:',t); };
for (const n of Object.keys(SC)) { const s=SC[n], before=JSON.stringify(s), o=S.stressDefaults(s), r=S.stress(s,o), m=r.res.m, p=r.z.p, SK=S.skus(p); let w=0;
  for (let k=0;k<S.N;k++) { const net=SK.reduce((q,z)=>q+m[z.bk][k]*p[z.pk],0)*S.idxP(p,k+1); w=Math.max(w,Math.abs(m.rev_net[k]-net),Math.abs(m.vat[k]-net*m.vat_rate[k]),Math.abs(m.rev[k]-net*(1+m.vat_rate[k]))); }
  if (w>1e-4) fail(n+': выручка без НДС ≠ бутылки × цена '+w);
  SK.forEach(z=>{ const want=o.rr[z.id]/(1+o.rvat)*(1-(z.mat==='g'?o.mg:o.mp)); if (Math.abs(p[z.pk]-want)>1e-9) fail(n+': цена '+z.id); });
  if (JSON.stringify(s)!==before) fail(n+': сценарий изменился');
  const L=S.stressLimits(s,o), chk=(k,ok,t)=>{ if (k==null) return; const a=S.stress(s,o,k).k, b=S.stress(s,o,k-0.002).k; if (!ok(a)||ok(b)) fail(n+': порог '+t+' '+k); };
  chk(L.kT,k=>k.paybackM>0&&k.paybackM<=L.T,'окупаемости'); chk(L.k0,k=>k.paybackM>0,'нуля');
  if (L.kT!=null && L.k0!=null && L.kT<L.k0-1e-9) fail(n+': порог окупаемости ниже порога нуля');
  const Z=S.stressZeroRR(s,o); let zw=0, zn=0; for (const key of Object.keys(Z)) { if (Z[key]==null) continue; const o2=JSON.parse(JSON.stringify(o)); o2.rr[key]=Z[key]; const q=S.stress(s,o2,1), P=S.unitPeriods(q.res).y5, u=S.unit(q.z,q.res,P[0],P[1]); zw=Math.max(zw,Math.abs(u.fm.find(x=>x.key===key).profit)); zn++; if (Math.abs(u.check)>0.01) fail(n+': раскладка стресс-расчёта'); }
  if (zw>0.05) fail(n+': порог «бутылка в ноль» '+zw);
  console.log((n+':').padEnd(8),'сценарий окуп.',S.sim(s).k.paybackM||'нет','| стресс 100 %: окуп.',r.k.paybackM||'нет','| порог '+L.T+' мес.:',L.kT==null?'нет':(L.kT*100).toFixed(1)+' %','| в ноль за 5 лет:',L.k0==null?'нет':(L.k0*100).toFixed(1)+' %','| «бутылка в ноль»: бутылок',zn,'остаток прибыли, ₽',zw.toFixed(3),'| выручка, расх.',w.toExponential(1)); }
console.log(bad?'ЕСТЬ РАСХОЖДЕНИЯ: '+bad:'все сходится'); process.exitCode=bad?1:0;
