(()=>{
const $=id=>document.getElementById(id);
const {market,scenario}=JSON.parse($('data').textContent);
const fmt=(x,n=1)=>x.toLocaleString('ru-RU',{maximumFractionDigits:n,minimumFractionDigits:n});
const money=n=>fmt(n/1e6)+' млн ₽';
let material='glass', result, points, selected;
const svg=$('scatter'), pick=$('brandPick');
function selectPoint(i){
 selected=i;
 const v=points[i];
 pick.value=String(i);
 $('pointInfo').textContent=fmt(v.price)+' ₽/л · '+(v.future?'цель':v.y>0?'технология':v.y<0?'происхождение':'баланс');
 svg.querySelectorAll('g[data-i]').forEach(g=>g.firstElementChild.setAttribute('opacity',Number(g.dataset.i)===i?1:0));
}
function plot(reset){
 const glass=material==='glass';
 const rows=market[material].slice().sort((a,b)=>a.price-b.price);
 const median=(rows[Math.floor(rows.length/2)].price+rows[Math.ceil(rows.length/2)-1].price)/2;
 const expensive=rows.filter(b=>b.y>0&&b.price>median);
 const target=glass?329/.75:149/.5;
 points=[{name:'PRISTINAM',price:target,y:1,future:true},...rows];
 if(reset)selected=0;
 pick.replaceChildren(...points.map((p,i)=>new Option(p.name,String(i))));
 const W=Math.max(270,Math.round(svg.getBoundingClientRect().width)||630), small=W<475;
 const H=small?345:Math.max(390,Math.min(W*.69,540)),cx=W/2,cy=H/2-2;
 const a=glass?Math.log(4.4):Math.log(5.5);
 const x=v=>cx+Math.log(v/median)/a*(cx-14), y=v=>cy-v*(cy-54)/3.45;
 const tx=(x,y,t,align='start',sz=12,c='#516c7d',wt=400)=>'<text x="'+x+'" y="'+y+'" text-anchor="'+align+'" fill="'+c+'" font-size="'+sz+'" font-weight="'+wt+'">'+t+'</text>';
 let html='<rect width="'+W+'" height="'+(H-24)+'" fill="#ecf1f3"/><rect x="'+cx+'" y="0" width="'+cx+'" height="'+cy+'" fill="#cfe9f3"/>';
 for(let n=-3;n<=3;n++)html+='<path stroke="#d7e1e6" d="M0 '+y(n)+'H'+W+'"/>';
 html+='<path stroke="#7894a4" stroke-width="1.1" d="M0 '+cy+'H'+W+'M'+cx+' 0V'+(H-24)+'"/>';
 const q=(xx,yy,label)=>tx(xx,yy,label,'start',small?11:13,'#244963',600);
 html+=q(10,21,small?'Очистка · доступно':'Технология · доступно')+q(cx+10,21,small?'Очистка · дорого':'Технология · дорого')+q(10,H-35,'Природа · доступно')+q(cx+10,H-35,'Природа · дорого');
 if(glass)html+=tx(cx+cx*.52,cy*.45,'0 из '+rows.length,'middle',small?24:35,'#155371')+tx(cx+cx*.52,cy*.45+18,'марок в секторе','middle',small?11:14);
 else html+=tx(cx+cx*.53,cy*.61,'1 из '+rows.length,'middle',small?18:26,'#155371');
 html+=tx(cx,H-5,'Медиана '+fmt(median)+' ₽/л','middle',12,'#274c61',600);
 const ticks=glass?[150,1200]:[60,1000];
 html+=tx(x(ticks[0]),H-5,String(ticks[0]),'middle',11)+tx(x(ticks[1]),H-5,fmt(ticks[1],0),'middle',11);
 const labels=glass?{'BonAqua':[0,-12],'Azure':[0,-12],'Архыз Vita':[0,-11],'Evian':[0,-12],'Voss':[-1,-12],'Sever':[0,-11],'PRISTINAM':[12,4],'Nedra':[0,-11],'Legend of Baikal':[14,-11]}:{'BonAqua':[-8,-11],'Лангвей':[-5,-12],'Aqua Minerale':[-2,-10],'Архыз Vita':[0,-11],'Evian':[0,-12],'PRISTINAM':[11,4],'Voss':[-3,-12]};
 points.forEach((v,i)=>{
  const px=x(v.price),py=y(v.y),c=v.future?'#00537c':'#385e72';
  html+='<g data-i="'+i+'" transform="translate('+px+' '+py+')" style="cursor:pointer"><circle r="11" fill="none" stroke="#146d99" opacity="0"/><circle r="10" fill="transparent"/>'+
  (v.future?'<path d="M0 -8L8 0 0 8 -8 0Z" fill="#046393"/>':'<circle r="4.3" fill="'+(v.ru?c:'#f9fbfc')+'" stroke="'+c+'" stroke-width="1.8"/>');
  if(labels[v.name]&&(!small||!['Nedra','Legend of Baikal','Voss','Sever'].includes(v.name))){
   const [dx,dy]=labels[v.name],offset=small?Math.min(dx,9):dx;
   html+=tx(offset,dy,v.name,v.future||px<50?'start':px>W-50?'end':'middle',small?10:12,c,v.future?700:500);
  }
  html+='<title>'+v.name+' · '+fmt(v.price)+' ₽/л</title></g>';
 });
 svg.setAttribute('viewBox','0 0 '+W+' '+H);
 svg.setAttribute('aria-label','Из '+rows.length+' марок в секторе дорогой технологической воды '+expensive.length+'. Доступ к данным через список под графиком.');
 svg.innerHTML=html;selectPoint(selected);
 $('verdict').innerHTML=glass&&!expensive.length?'<b>В выборке из '+rows.length+' марок в стекле</b> нет ни одной, которая стоит выше медианы и делает ставку на технологию. Целевая цена PRISTINAM — 329 ₽ за 0,75 л.':'<b>В ПЭТ сектор уже занят.</b> Из '+rows.length+' марок выше медианы с акцентом на технологию — '+expensive.map(v=>'«'+v.name+'»').join(', ')+'. Для PRISTINAM показана гипотеза 149 ₽ за 0,5 л.';
}
document.querySelectorAll('[data-mat]').forEach(b=>b.onclick=()=>{material=b.dataset.mat;document.querySelectorAll('[data-mat]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));plot(true)});
pick.onchange=()=>selectPoint(+pick.value);
for(const event of ['pointerover','click'])svg.addEventListener(event,e=>{const g=e.target.closest('g[data-i]');if(g)selectPoint(+g.dataset.i)});
function chart(){
 const {m,calendar}=result,v=m.cum_cf.slice(0,18).map(x=>x/1e6),max=Math.max(1,...v.map(Math.abs));
 const g=$('flow'),w=Math.max(280,Math.round(g.getBoundingClientRect().width)||870),step=w/18;
 g.setAttribute('viewBox','0 0 '+w+' 210');
 g.setAttribute('aria-label',v.map((q,i)=>calendar.MONTHS[i].label+' '+fmt(q)+' млн ₽').join(', '));
 let h='<path d="M0 94H'+w+'" stroke="#8da7b7"/>';
 v.forEach((q,i)=>{
  const x=step*(i+.5),y=94-q/max*68;
  h+='<rect x="'+(x-step*.38)+'" y="'+Math.min(94,y)+'" width="'+step*.76+'" height="'+Math.max(.5,Math.abs(y-94))+'" fill="'+(q<0?'#ab6446':'#175c80')+'"><title>'+calendar.MONTHS[i].label+' · '+fmt(q)+' млн ₽</title></rect>';
  if(i===v.indexOf(Math.min(...v))||i===17)h+='<text x="'+(i===17?w-3:x)+'" y="'+(y+(q<0?16:-8))+'" fill="#18384c" font-size="13" text-anchor="'+(i===17?'end':'middle')+'">'+fmt(q)+'</text>';
  if([0,5,11,17].includes(i))h+='<text y="204" x="'+(i===0?2:i===17?w-2:x)+'" text-anchor="'+(i===0?'start':i===17?'end':'middle')+'" font-size="12" fill="#3c596b">'+calendar.MONTHS[i].label+'</text>';
 });
 g.innerHTML=h;
}
function calc(){
 const pct=Number($('demand').value),s=JSON.parse(JSON.stringify(scenario));s.p.caution=pct/100;
 result=window.Sim.sim(s);
 const {k,m,calendar}=result;
 const label=n=>n?calendar.MONTHS[n-1].label:'За 5 лет нет';
 $('pct').textContent=pct+'%';
 $('invest').textContent=money(k.invest);
 $('payback').textContent=k.paybackM?k.paybackM+' мес.':'За 5 лет нет';
 $('payout').textContent=label(k.firstPayoutM);
 $('refund').textContent=label(k.investorM);
 $('payment').textContent=k.firstPayoutM?'Первая выплата по модели — '+money(m.payout[k.firstPayoutM-1])+'. В счёт возврата идёт '+money(Math.min(k.invest,m.payout[k.firstPayoutM-1]))+'.':'За пять лет выплат нет.';
 const peak=Math.max(...m.sold_l), peakMonth=m.sold_l.indexOf(peak);
 $('volume').textContent=fmt(peak,0)+' л в месяц при выполнении плана на '+pct+'%.';
 $('volumeMix').textContent='Из них в стекле — '+fmt(m.sold1_l[peakMonth],0)+' л, в ПЭТ — '+fmt(m.sold2_l[peakMonth],0)+' л.';
 $('openmodel').href='model.html#plan='+pct;
 chart();
}
$('demand').oninput=calc;$('reset').onclick=()=>{$('demand').value=100;calc()};
plot(true);calc();window.addEventListener('resize',()=>{plot(false);chart()});
})();
