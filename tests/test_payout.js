const assert = require('node:assert/strict');
require('../src/engine.js');
const E = globalThis.Sim, scenarios = Object.values(require('../scenarios.json').scenarios);
const near = (x,y) => assert(Math.abs(x-y)<0.01, x+' != '+y);
function check(s) {
  const r = E.sim(s), {m, d, k, calendar} = r;
  assert.equal(calendar.MONTHS.length,60);
  for (const mm of calendar.MONTHS) {
    const j = mm.i-1;
    near(d.cash[mm.d0+mm.nd-1],m.cash[j]);
    near(m.cash[j], (m.cash[j-1]||0)+m.cf[j]+m.need[j]+m.contrib[j]-m.payout[j]);
    for (let x=mm.d0; x<mm.d0+mm.nd; x++) assert(d.cash[x]+0.01>=m.reserve[j]);
    if (m.payout[j]) assert(k.fullM && mm.i>=k.fullM && !m.need[j] && !m.contrib[j]);
  }
  near(k.cashEnd,k.invest+k.cumEnd-k.payout);
  return r;
}
scenarios.forEach(check);
const main = scenarios.find(s=>s.utypes.some(t=>t.start===150));
const {m,k,calendar}=check(main);
assert.equal(calendar.start,'2027-02-01');
assert.equal(calendar.MONTHS[59].label,'янв 2032');
assert.equal(calendar.MONTHS[12].nd,29);
assert.equal(m.sold_l[4],64100);
assert.equal(m.new_pay[10],22500000);
assert.equal(m.new_pay[13],22500000);
assert.equal(m.prod_l[14],313400);
assert.deepEqual([k.fullM,k.firstPayoutM,k.investorM,k.paybackM],[15,15,15,15]);
near(k.invest,123403696.95);
near(m.payout[14],127159692.76);
assert(m.need.slice(5).every(n=>!n));
for (const date of ['2028-01-01','2029-03-01','2030-12-01']) {
  const r=check({...main,projectStart:date});
  assert.equal(r.calendar.start,date);
  assert.equal(r.k.firstPayoutM,15);
  assert.equal(r.calendar.MONTHS[0].y,+date.slice(0,4));
}
assert.equal(calendar.MONTHS[0].label,'фев 2027');
for (const patch of [{payout_on:0},{caution:0},{bph:0}])
  assert.equal(check({...main,p:{...main.p,...patch}}).k.payout,0);
const delayed = JSON.parse(JSON.stringify(main));
delayed.batches[0].month=20;
assert.equal(check(delayed).k.firstPayoutM,21);
for (const [caution,month] of [[.999,15],[.99,15],[.90,16],[.7,17],[.5,20]]) {
  const x=check({...main,p:{...main.p,caution}});
  assert.equal(x.k.firstPayoutM,15);
  assert.equal(x.k.investorM,month);
  assert.equal(x.k.lastInvM,5);
  if (caution===.99) near(x.m.payout[14],125687484.02);
}
for (const month of [60,61]) {
  const x=check({...main,batches:[{...main.batches[0],month}]});
  assert.equal(x.k.payout,0);
}

const future = JSON.parse(JSON.stringify(main));
future.capex.push({name:'Проверка',month:18,day:1,amount:200000000});
assert(check(future).m.payout[14] < m.payout[14]);
future.capex.at(-1).amount=300000000;
assert.equal(check(future).m.payout[14],0);
console.log('OK: calendar, daily reserves, full output, delayed expansion, investor flows');
