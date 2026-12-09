/* LANDED app: search, globe, shortlist, showroom, customiser, garage */
{
const {FX,D,O,DK,CARS,fmt,unit,quote,parse,svgCar}=LD;
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
const S={dest:'IN',bud:0,cond:'any',fuel:'any',body:'any',seats:0,from:''};
const IMG={};
const byId=id=>CARS.find(c=>c.id===id);
const PH=Object.assign({},window.PHOTOS||{});
const psrc=p=>typeof p==='string'?p:p&&p.src;
const cred=c=>{const p=PH[c.id];return p&&typeof p==='object'?'<a class="cred" href="'+esc(p.page)+'" target="_blank" rel="noopener">Photo: '+esc(p.author)+' · '+esc(p.license)+'</a>':''};
const pic=(c,col)=>!col&&psrc(PH[c.id])?'<img class="photo" src="'+esc(psrc(PH[c.id]))+'" alt="'+esc(c.n)+'" loading="lazy">':IMG[c.id]&&!col?'<img src="'+IMG[c.id]+'" alt="'+esc(c.n)+'">':svgCar(c,col||c.col);
const heart='<svg viewBox="0 0 24 24"><path d="M12 21s-7.5-4.6-9.5-9.2C1 8.4 3.2 5 6.6 5c2.1 0 3.6 1.2 5.4 3.2C13.8 6.2 15.3 5 17.4 5 20.8 5 23 8.4 21.5 11.8 19.5 16.4 12 21 12 21z"/></svg>';

/* ---------- budget slider: log scale, right end = no limit ---------- */
const b2v=usd=>usd?Math.max(0,Math.min(99,Math.log(usd/5000)/Math.log(80)*100)):100;
const v2b=v=>v>=100?0:5000*Math.pow(80,v/100);

/* ---------- count-up numbers ---------- */
function countUp(el){const to=+el.dataset.usd,cur=el.dataset.cur,from=el._v!=null?el._v:to*.55;el._v=to;
  if(RM||from===to){el.textContent=fmt(to,cur);return}const t0=performance.now();
  const f=t=>{const k=Math.min(1,(t-t0)/650),e=1-Math.pow(1-k,3);el.textContent=fmt(from+(to-from)*e,cur);if(k<1)requestAnimationFrame(f)};requestAnimationFrame(f)}

/* ---------- globe ---------- */
const PINS=[...new Set([...DK,...Object.keys(O)])].map(k=>({code:k,name:(D[k]||O[k]).n,lat:(D[k]||O[k]).lat,lon:(D[k]||O[k]).lon,dest:!!D[k],a:{GB:'left',KR:'down',TH:'down',AE:'left'}[k]}));
const RULES={IN:['70% under $40k, 110% over; used 125%. EU and UK deals add lower quotas','GST 40% (EVs 5%)','Under 3 years old only','Right-hand only'],
AE:['5%','VAT 5%','Allowed','Left-hand only'],
US:['15% Japan and Korea, 10% UK, about 25% most others','State sales tax','25+ years old unless built to US rules','Either'],
GB:['0% for EU, Japan and Korea origin; 10% others; 0% over 30 years','VAT 20% (5% historic)','Allowed; IVA test for most under 10 years','Either'],
AU:['0% for most trade partners; 5% others','GST 10% + luxury car tax 33% above A$80,809','25+ years, or a SEVS-listed model','Right-hand (left-hand at 25+ years)'],
CA:['0% for US, EU, Japan, Korea, UK; 6.1% others; 100% surtax on China-made EVs','GST 5% + provincial','15+ years, or US cars on the RIV list','Either'],
DE:['0% for Japan, Korea, UK origin; 10% others; extra duty on China-made EVs','VAT 19%','Allowed; individual approval','Either'],
NZ:['0%','GST 15%','Allowed; entry certification','Right-hand (left-hand by permit)']};
let G=null;const tip=$('tip');
function hover(code,e){
  if(!code){tip.classList.remove('on');return}
  let h;
  if(D[code]){const n=CARS.filter(c=>quote(c,code).st!=='no').length;h='<b>'+esc(D[code].n)+'</b>Click to deliver here. '+n+' of '+CARS.length+' listed cars can land. Duty: '+esc(RULES[code][0].split(';')[0])+'.'}
  else{const n=CARS.filter(c=>c.o===code).length;h='<b>'+esc(O[code].n)+'</b>Click to shop only from here. '+n+' cars listed, shipping from '+esc(O[code].port)+'.'}
  if(D[code]&&O[code]&&!D[code])h+='';
  tip.innerHTML=h;tip.classList.add('on');
  if(e){tip.style.left=Math.min(innerWidth-250,e.clientX+16)+'px';tip.style.top=(e.clientY+16)+'px'}
}
function pickCountry(code){if(D[code]){S.dest=code}else{S.from=S.from===code?'':code}run();G&&G.focus(code)}
if(window.GLOBE){try{G=new GLOBE($('globe'),$('labels'),PINS,{pick:pickCountry,hover})}catch(e){G=null}}
if(!G)document.querySelector('.gwrap').style.display='none';

/* ---------- controls ---------- */
$('destRow').innerHTML=DK.map(k=>'<button type="button" data-d="'+k+'">'+D[k].n+'</button>').join('');
$('destRow').onclick=e=>{const b=e.target.closest('button');if(b)pickCountry(b.dataset.d)};
$('from').innerHTML+=Object.keys(O).map(k=>'<option value="'+k+'">From '+O[k].n+'</option>').join('');
for(const k of['cond','fuel','body','seats','from'])$(k).onchange=e=>{S[k]=k==='seats'?+e.target.value:e.target.value;run()};
$('budR').oninput=e=>{S.bud=v2b(+e.target.value);budOut();readout();render(false)};
const budOut=()=>{$('budO').textContent=S.bud?'up to '+fmt(S.bud,D[S.dest].cur):'No limit'};
function setCtl(){
  for(const k of['cond','fuel','body','seats','from']){const el=$(k);el.value=String(S[k]);el.classList.toggle('set',!!S[k]&&S[k]!=='any')}
  $('budR').value=b2v(S.bud);budOut();
  for(const b of $('destRow').children)b.setAttribute('aria-pressed',b.dataset.d===S.dest);
}
function readout(){
  const ch=['To '+D[S.dest].n];if(S.bud)ch.push('Up to '+fmt(S.bud,D[S.dest].cur));if(S.seats)ch.push(S.seats+'+ seats');
  if(S.body!=='any')ch.push($('body').selectedOptions[0].text);if(S.fuel!=='any')ch.push($('fuel').selectedOptions[0].text);
  if(S.cond!=='any')ch.push($('cond').selectedOptions[0].text);if(S.from)ch.push('From '+O[S.from].n);
  $('read').innerHTML='<b>We read:</b>'+ch.map((c,i)=>'<span class="chip" style="animation-delay:'+i*50+'ms">'+esc(c)+'</span>').join('');
}

/* ---------- shortlist ---------- */
let lastTop=null;
function results(){
  const m=CARS.filter(c=>(S.cond==='any'||(S.cond==='used')===c.used)&&(S.fuel==='any'||c.f===S.fuel)&&(S.body==='any'||c.b===S.body||(S.body==='suv'&&c.b==='pickup'))&&c.seats>=S.seats&&(!S.from||c.o===S.from)).map(c=>quote(c,S.dest));
  const ok=m.filter(q=>q.st!=='no'),bad=m.filter(q=>q.st==='no');
  ok.forEach(q=>q.inB=!S.bud||q.total<=S.bud);
  ok.sort((a,b)=>(b.inB-a.inB)||((a.st==='ok'?0:1)-(b.st==='ok'?0:1))||(a.inB?b.total-a.total:a.total-b.total));
  return {ok,bad};
}
const dk=p=>p[0].replace(/[^a-z]/gi,'');
function legend(q,cur){return '<div class="leg">'+q.parts.map(p=>{const k=' data-k="'+dk(p)+'"';return '<span class="sw"'+k+' style="background:'+p[2]+';color:'+p[2]+'"></span><span'+k+' style="--c:'+p[2]+'">'+esc(p[0])+'</span><span class="a"'+k+'>'+fmt(p[1],cur)+'</span><span class="pc"'+k+'>'+Math.round(p[1]/q.total*100)+'%</span>'}).join('')+'</div>'}
const bar=(q,cls,cur)=>'<div class="'+cls+'">'+q.parts.map(p=>'<i data-k="'+dk(p)+'" data-t="'+esc(p[0])+'|'+esc(fmt(p[1],cur||D[S.dest].cur))+' · '+Math.round(p[1]/q.total*100)+'% of the landed price'+(p[3]?'. '+esc(p[3]):'')+'" style="width:'+(p[1]/q.total*100).toFixed(2)+'%;background:'+p[2]+';color:'+p[2]+'"></i>').join('')+'</div>';
const fitTxt=(q,cur)=>S.bud?(q.inB?'<span class="fit">Fits budget</span>':'<span class="over">Over by '+fmt(q.total-S.bud,cur)+'</span>'):'';
function render(anim){
  const {ok,bad}=results(),cur=D[S.dest].cur;
  $('lt').textContent=ok.length?ok.length+(ok.length>1?' cars can':' car can')+' land in '+D[S.dest].n:'Nothing lands in '+D[S.dest].n+' yet';
  const t=ok[0];
  if(!t){$('topPick').innerHTML='<div class="empty"><h3>Nothing lands yet</h3><p>No car matches all of that for '+esc(D[S.dest].n)+'. Loosen a filter, or spin the globe to another country.</p><div class="acts" style="justify-content:center"><button class="btn pri" id="loosen" type="button">Loosen filters</button></div></div>';
    $('loosen').onclick=()=>{Object.assign(S,{fuel:'any',body:'any',cond:'any',from:'',seats:0});run()};$('grid').innerHTML='';G&&G.route(null)}
  else{const c=t.c;
    $('topPick').innerHTML='<div class="top nbord"><div class="tstage" data-open="'+c.id+'"><span class="tlabel">Top pick for you</span><span data-img="'+c.id+'" style="display:contents">'+pic(c)+'</span>'+cred(c)+'<button class="t3d" type="button" data-open="'+c.id+'">Explore in 3D</button></div>'
    +'<div class="tinfo"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><div><h3>'+esc(c.n)+'</h3><p class="meta">'+(c.used?'Used, '+c.y:'New, '+c.y)+' · '+c.seats+' seats · '+({ev:'electric',petrol:'petrol',diesel:'diesel',hybrid:'hybrid'}[c.f])+' · from '+O[c.o].n+'</p></div>'+(c.o===S.dest?'<span class="badge ok">Local car</span>':t.st==='ok'?'<span class="badge ok">Clear to import</span>':'<span class="badge warn">Allowed, extra steps</span>')+'</div>'
    +'<div class="tot"><span class="big" data-usd="'+t.total+'" data-cur="'+cur+'">'+fmt(t.total,cur)+'</span><small>at your door in about '+t.days+' days · car alone '+fmt(c.p,cur)+'<br>'+fitTxt(t,cur)+'</small></div>'
    +bar(t,'stack')+legend(t,cur)+'<ul class="notes">'+t.n.map(x=>'<li class="'+(x[0]==='w'?'w':x[0]==='x'?'x':'')+'">'+esc(x[1])+'</li>').join('')+'</ul>'
    +'<div class="acts"><button class="btn pri" type="button" data-open="'+c.id+'">Explore in 3D and customise</button><button class="btn" type="button" id="copyTop">Copy quote</button></div></div></div>';
    $('copyTop').onclick=e=>copy(e.target,quoteText(t,cur));
    $('grid').innerHTML=ok.slice(1).map((q,i)=>{const c=q.c;return '<article class="cc nbord" tabindex="0" data-open="'+c.id+'" data-o="'+c.o+'" style="--i:'+i+'"><div class="cimg"><span class="org">'+O[c.o].n+'</span><button class="fav'+(inG(c.id)?' on':'')+'" type="button" data-fav="'+c.id+'" aria-label="Save '+esc(c.n)+'">'+heart+'</button><span class="glare"></span><span data-img="'+c.id+'" style="display:contents">'+pic(c)+'</span>'+cred(c)+'</div>'
      +'<div class="cb"><div class="nm">'+esc(c.n)+'</div><div class="sm">'+(c.used?'Used '+c.y:'New')+' · '+c.seats+' seats · '+(c.s==='R'?'right':'left')+'-hand drive</div>'+bar(q,'mini')+'<div class="crow"><span class="cp" data-usd="'+q.total+'" data-cur="'+cur+'">'+fmt(q.total,cur)+'</span>'+(q.st==='warn'?'<span class="badge warn">Extra steps</span>':'')+fitTxt(q,cur)+'</div></div><span class="peek">View in 3D</span></article>'}).join('');
    if(G){G.route(c.o,S.dest);lastTop=c.o}
  }
  if(anim!==false)document.querySelectorAll('.big[data-usd],.cp').forEach(countUp);
  $('blocked').hidden=!bad.length;
  $('bs').textContent=bad.length+(bad.length>1?' matching cars can’t':' matching car can’t')+' be imported to '+D[S.dest].n;
  $('brows').innerHTML=bad.map(q=>'<div class="brow"><div><b>'+esc(q.c.n)+'</b><div class="note">'+(q.c.used?'Used '+q.c.y:'New')+' · '+O[q.c.o].n+'</div></div><div>'+esc(q.why)+'</div></div>').join('');
}
function quoteText(q,cur){const c=q.c;return [c.n+' ('+(c.used?'used '+c.y:'new')+', from '+O[c.o].n+') to '+D[q.d].n,...q.parts.map(p=>p[0]+': '+fmt(p[1],cur)),'Landed total: '+fmt(q.total,cur),'About '+q.days+' days. Estimate only; confirm duty with a customs broker.'].join('\n')}
async function copy(btn,t){const o=btn.textContent;try{await navigator.clipboard.writeText(t);btn.textContent='Copied'}catch(_){btn.textContent='Copy blocked here'}setTimeout(()=>btn.textContent=o,1600)}

/* card hover: tilt, spotlight, route preview */
const grid=$('grid');
grid.addEventListener('pointermove',e=>{const cc=e.target.closest('.cc');if(!cc||RM)return;const b=cc.getBoundingClientRect(),x=(e.clientX-b.left)/b.width,y=(e.clientY-b.top)/b.height;
  cc.style.setProperty('--ry',((x-.5)*10).toFixed(2)+'deg');cc.style.setProperty('--rx',((.5-y)*8).toFixed(2)+'deg');cc.style.setProperty('--mx',x*100+'%');cc.style.setProperty('--my',y*100+'%')});
grid.addEventListener('pointerover',e=>{const cc=e.target.closest('.cc');if(cc&&G)G.route(cc.dataset.o,S.dest)});
grid.addEventListener('pointerout',e=>{const cc=e.target.closest('.cc');if(cc&&!cc.contains(e.relatedTarget)){cc.style.setProperty('--rx','0deg');cc.style.setProperty('--ry','0deg');G&&G.route(lastTop,S.dest)}});
document.addEventListener('click',e=>{const f=e.target.closest('[data-fav]');if(f){e.stopPropagation();toggleFav(f.dataset.fav,f);return}
  if(e.target.closest('a.cred'))return;const o=e.target.closest('[data-open]');if(o&&!e.target.closest('#copyTop'))openCar(o.dataset.open)});
grid.addEventListener('keydown',e=>{const cc=e.target.closest('.cc');if(cc&&e.key==='Enter')openCar(cc.dataset.open)});

/* ---------- search ---------- */
function run(fromText){
  if(fromText){const r=parse($('q').value,S.dest);Object.assign(S,{fuel:'any',body:'any',cond:'any',seats:0,from:''},r);if(!('bud' in r))S.bud=0;try{localStorage.setItem('landed-q',$('q').value)}catch(_){}}
  setCtl();readout();render();if(G){G.select(S.dest);G.focus(S.dest)}
}
$('askForm').addEventListener('submit',e=>{e.preventDefault();run(true)});
$('q').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();run(true)}});

const ROUTES=[
['Japan','New Zealand','Used Japanese cars, right-hand drive, no duty','used petrol car from japan to auckland under NZ$40k','#00e5ff','mx5'],
['Japan','UK','Alphard, Land Cruiser and other JDM icons','7 seats from japan to london, under £90k','#ff2e88','alp'],
['Korea','UAE','Left-hand electric SUVs for Dubai','electric SUV, 7 seats, Dubai, under AED 300k','#c6ff00','ev9'],
['Thailand','India','Fortuner and Hilux, right-hand drive','diesel, 7 seater, Bengaluru, under 1.5 crore','#a855ff','for'],
['Japan','USA','25-year-old classics, now legal','classic from japan to texas under $120k','#ffb000','sup'],
['Thailand','Australia','Utes at 0% duty under the trade deal','diesel pickup to sydney under A$60k','#39ff9f','hil'],
['USA','Canada','Muscle cars and SUVs, North American spec','petrol from usa to toronto under CA$90k','#ff5cf0','mus'],
['Anywhere','Germany','EVs from Korea, China and the USA','electric car to berlin under €60k','#4d8bff','sea']];
$('rgrid').innerHTML=ROUTES.map((r,i)=>'<button class="rc" type="button" data-r="'+i+'" style="--bgc:'+r[4]+'"><span class="lane">'+r[0]+' to '+r[1]+'</span><span>'+r[2]+'</span><em>See the shortlist</em>'+svgCar(byId(r[5]),'#ffffff')+'</button>').join('');
$('rgrid').onclick=e=>{const b=e.target.closest('.rc');if(!b)return;$('q').value=ROUTES[b.dataset.r][3];run(true);$('find').scrollIntoView({behavior:RM?'auto':'smooth'})};
let ex=0;$('surprise').onclick=()=>{ex=(ex+1+Math.floor(Math.random()*3))%ROUTES.length;$('q').value=ROUTES[ex][3];run(true)};
const TK=['Japan to New Zealand: 0% duty','UAE: left-hand drive only','India: used imports under 3 years only','USA: foreign-market cars at 25 years','UK: 0% duty on Japanese and Korean cars that meet origin rules','Australia: 33% luxury car tax above A$80,809','Canada: 15-year rule for non-US cars','Germany: 19% VAT on import','Thailand to Australia: utes at 0% duty'];
$('tick').innerHTML=[...TK,...TK].map(t=>'<span>'+esc(t)+'</span>').join('');
$('tb').innerHTML=DK.map(k=>'<tr><td data-l="Country">'+D[k].n+'</td>'+RULES[k].map((c,i)=>'<td data-l="'+['Import duty','Tax on import','Used cars','Steering'][i]+'">'+esc(c)+'</td>').join('')+'</tr>').join('');

/* ---------- showroom + customiser ---------- */
const PAINTS=[['Factory colour',null,0,1],['Glacier white','#f3f4f6',0,0],['Acid lime','#c6ff00',600,0],['Hot magenta','#ff2e88',900,1],['Electric blue','#2346ff',900,1],['Racing green','#0f5132',900,1],['Liquid silver','#c4c9d1',900,1],['Midnight black','#0e0f13',900,1],['Candy purple','#6b2fd6',2500,1],['Copper flame','#b8673a',2500,1]];
const RIMS=[['Silver','#cfd4dc',0],['Gloss black','#16171b',300],['Bronze','#9c6b3a',300],['Gold','#d4a017',400]];
const WHEELS=[['sport','Sport',0],['aero','Aero',800],['offroad','Off-road',1200]];
const EXTRAS=[['rack','Roof rack',600,k=>!['roadster','fastback'].includes(k)],['steps','Side steps',450,k=>['box','suv','pickup','mpv'].includes(k)],['spoiler','Rear spoiler',700,k=>!['box','mpv','pickup'].includes(k)],['bar','Roof light bar',350,k=>['box','pickup'].includes(k)]];
const CH=[[0,'Front three-quarter','The face you’ll see in your driveway every morning.'],[.125,'Side profile','Length and height, so you know it fits your garage and your street.'],[.375,'From behind','Width across the back, for tight gates and parking bays.'],[.6,'From above','Roof, glass and any rack or light bar you add.'],[.85,'Make it yours','Change paint, wheels and extras. The landed price updates as you go, duty and tax included.']];
const defWheel=c=>['box','pickup'].includes(c.k)?'offroad':'sport';
const GLOWS=[['off','Off',null,0],['cyan','Cyan','#00e5ff',400],['magenta','Magenta','#ff2e88',400],['lime','Lime','#c6ff00',400]];
const defCfg=c=>({glow:'off',paint:0,finish:'gloss',wheel:defWheel(c),rim:0,roof:'body',tint:'light',rack:false,steps:false,spoiler:false,bar:false,plate:'LANDED'});
function cost(c,f){let s=PAINTS[f.paint][2]+(f.finish==='matte'?2500:0)+(f.wheel===defWheel(c)?0:WHEELS.find(w=>w[0]===f.wheel)[2])+RIMS[f.rim][2]+(f.roof==='black'?600:0)+(f.tint==='dark'?250:0)+(f.glow&&f.glow!=='off'?400:0);for(const x of EXTRAS)if(f[x[0]]&&x[3](c.k))s+=x[2];return s}
const to3d=(c,f)=>({paint:PAINTS[f.paint][1]||c.col,metal:!!PAINTS[f.paint][3],finish:f.finish,wheel:f.wheel,rim:RIMS[f.rim][1],roof:f.roof,tint:f.tint,rack:f.rack&&EXTRAS[0][3](c.k),steps:f.steps&&EXTRAS[1][3](c.k),spoiler:f.spoiler&&EXTRAS[2][3](c.k),bar:f.bar&&EXTRAS[3][3](c.k),plate:f.plate,dest:S.dest,glow:(GLOWS.find(g=>g[0]===f.glow)||GLOWS[0])[2]});
let V=null,car=null,cfg=null,chapI=-1;const det=$('det'),dsc=$('dsc');
function openCar(id,f){
  car=byId(id);cfg=f?Object.assign(defCfg(car),f):defCfg(car);
  det.hidden=false;requestAnimationFrame(()=>det.classList.add('open'));document.body.style.overflow='hidden';G&&G.pause(true);tip.classList.remove('on');
  $('dName').textContent=car.n;const q0=quote(car,S.dest);
  $('dSub').textContent=O[car.o].n+' to '+D[S.dest].n+' · '+(q0.st==='no'?'can’t be imported':q0.st==='warn'?'allowed, extra steps':'clear to import');
  if(window.C3D&&C3D.ok&&!V){try{V=new C3D.Viewer($('dcv'),$('dims'))}catch(e){V=null}}
  if(V){V.set(car,to3d(car,cfg),true);sizeV();V.start()}else{$('dstage').insertAdjacentHTML('beforeend','<div id="flat" style="position:absolute;inset:10% 40% 30% 5%;display:grid;place-items:center">'+svgCar(car,PAINTS[cfg.paint][1]||car.col)+'</div>')}
  dsc.scrollTop=0;chapI=-1;onScroll();panel();price();$('dBack').focus();
}
function closeCar(){det.classList.remove('open');setTimeout(()=>{det.hidden=true;V&&V.stop();const f=$('flat');f&&f.remove()},300);document.body.style.overflow='';G&&G.pause(false)}
$('dBack').onclick=closeCar;
addEventListener('keydown',e=>{if(e.key==='Escape'){if($('drawer').classList.contains('open'))closeDrawer();else if(!det.hidden)closeCar()}
  if(!det.hidden&&V&&(e.key==='ArrowLeft'||e.key==='ArrowRight')&&!e.target.closest('input'))V.nudge(e.key==='ArrowLeft'?-.06:.06)});
function sizeV(){if(!V)return;const st=$('dstage'),cu=$('cust'),W=st.clientWidth,H=st.clientHeight,wide=innerWidth>900;V.size(W,H,wide?cu.offsetWidth/2+10:0,wide?0:cu.offsetHeight*.42)}
addEventListener('resize',()=>{if(!det.hidden)sizeV()});
$('ctog').onclick=()=>{const c=$('cust');c.classList.toggle('min');$('ctog').textContent=c.classList.contains('min')?'Show':'Hide';setTimeout(sizeV,380)};
function onScroll(){const p=dsc.scrollTop/Math.max(1,dsc.scrollHeight-dsc.clientHeight);V&&V.progress(p);
  $('ringP').style.strokeDashoffset=(119.4*(1-p)).toFixed(1);$('hint').style.opacity=p>.02?0:1;
  let i=0;CH.forEach((c,j)=>{if(p>=c[0]-.06)i=j});
  if(i!==chapI){chapI=i;const ch=$('chap');ch.innerHTML='<div class="k">'+(i+1)+' of '+CH.length+'</div><h3>'+CH[i][1]+'</h3><p>'+CH[i][2]+'</p>';ch.classList.remove('swap');void ch.offsetWidth;ch.classList.add('swap');
    for(const [j,b] of [...$('dots').children].entries())b.classList.toggle('on',j===i)}}
dsc.addEventListener('scroll',onScroll,{passive:true});
$('dots').innerHTML=CH.map((c,i)=>'<button type="button" aria-label="'+c[1]+'" data-c="'+i+'"></button>').join('');
$('dots').onclick=e=>{const b=e.target.closest('button');if(b)dsc.scrollTo({top:CH[b.dataset.c][0]*(dsc.scrollHeight-dsc.clientHeight)+2,behavior:RM?'auto':'smooth'})};
// drag to turn
{let d=null;const cv=$('dcv');cv.addEventListener('pointerdown',e=>{d=e.clientX;cv.setPointerCapture(e.pointerId)});cv.addEventListener('pointermove',e=>{if(d!==null&&V){V.nudge((e.clientX-d)*.0025);d=e.clientX}});cv.addEventListener('pointerup',()=>{d=null})}

function panel(){
  const c=car,cur=D[S.dest].cur,pr=v=>v?'+'+fmt(v,cur):'Included';
  const seg=(key,opts)=>'<div class="seg">'+opts.map(o=>'<button type="button" data-k="'+key+'" data-v="'+o[0]+'" aria-pressed="'+(String(cfg[key])===String(o[0]))+'">'+o[1]+'<small>'+o[2]+'</small></button>').join('')+'</div>';
  const ph=PH[c.id];$('cscroll').innerHTML=(psrc(ph)?'<figure class="rph"><img src="'+esc(psrc(ph))+'" alt="'+esc(c.n)+'">'+(typeof ph==='object'?'<figcaption>Real car · '+cred(c)+'</figcaption>':'')+'</figure>':'')+'<h4>Paint <span>'+PAINTS[cfg.paint][0]+'</span></h4><div class="sws">'+PAINTS.map((p,i)=>'<button type="button" class="sw" data-k="paint" data-v="'+i+'" style="--c:'+(p[1]||c.col)+'" aria-label="'+p[0]+' '+pr(p[2])+'" title="'+p[0]+' · '+pr(p[2])+'" aria-pressed="'+(cfg.paint===i)+'"></button>').join('')+'</div>'
  +'<h4>Finish</h4>'+seg('finish',[['gloss','Gloss',pr(0)],['matte','Matte',pr(2500)]])
  +'<h4>Wheels</h4>'+seg('wheel',WHEELS.map(w=>[w[0],w[1],w[0]===defWheel(c)?'Standard':pr(w[2])]))
  +'<h4>Rim colour <span>'+RIMS[cfg.rim][0]+'</span></h4><div class="sws">'+RIMS.map((r,i)=>'<button type="button" class="sw" data-k="rim" data-v="'+i+'" style="--c:'+r[1]+'" aria-label="'+r[0]+'" title="'+r[0]+' · '+pr(r[2])+'" aria-pressed="'+(cfg.rim===i)+'"></button>').join('')+'</div>'
  +'<h4>Roof</h4>'+seg('roof',[['body','Body colour',pr(0)],['black','Black',pr(600)]])
  +'<h4>Glass</h4>'+seg('tint',[['light','Clear',pr(0)],['dark','Dark tint',pr(250)]])
  +'<h4>Underglow</h4><div class="seg">'+GLOWS.map(g=>'<button type="button" data-k="glow" data-v="'+g[0]+'" aria-pressed="'+(cfg.glow===g[0])+'">'+(g[2]?'<span class="gdot" style="--c:'+g[2]+'"></span>':'')+g[1]+'<small>'+(g[3]?'+'+fmt(g[3],cur):'Included')+'</small></button>').join('')+'</div>'
  +'<h4>Extras</h4>'+EXTRAS.filter(x=>x[3](c.k)).map(x=>'<label class="tog"><span>'+x[1]+'<small>+'+fmt(x[2],cur)+'</small></span><input type="checkbox" data-k="'+x[0]+'"'+(cfg[x[0]]?' checked':'')+'></label>').join('')
  +'<h4>Number plate <span>Free</span></h4><input class="plate" id="plate" maxlength="8" value="'+esc(cfg.plate)+'" aria-label="Number plate text">';
}
$('cscroll').addEventListener('click',e=>{const b=e.target.closest('button[data-k]');if(!b)return;const k=b.dataset.k;cfg[k]=(k==='paint'||k==='rim')?+b.dataset.v:b.dataset.v;apply(true)});
$('cscroll').addEventListener('change',e=>{if(e.target.type==='checkbox'){cfg[e.target.dataset.k]=e.target.checked;apply(true)}});
let pt=null;$('cscroll').addEventListener('input',e=>{if(e.target.id==='plate'){cfg.plate=e.target.value.toUpperCase().replace(/[^A-Z0-9 ]/g,'');clearTimeout(pt);pt=setTimeout(()=>apply(false),250)}});
function apply(redraw){if(V)V.set(car,to3d(car,cfg),false);else{const f=$('flat');if(f)f.innerHTML=svgCar(car,PAINTS[cfg.paint][1]||car.col)}if(redraw){const y=$('cscroll').scrollTop;panel();$('cscroll').scrollTop=y}price()}
function price(){
  const cur=D[S.dest].cur,ex=cost(car,cfg),q=quote(car,S.dest,ex),q0=quote(car,S.dest,0);
  $('cDest').textContent='Landed in '+D[S.dest].n;$('cDays').textContent='about '+q.days+' days';
  const el=$('cTotal');el.dataset.usd=q.total;el.dataset.cur=cur;countUp(el);
  $('cIns').innerHTML=q.st==='no'?'<b style="color:var(--cor)">Can’t be imported here.</b> '+esc(q.why):ex?'Your extras cost '+fmt(ex,cur)+'. After shipping, duty and tax they add <b>'+fmt(q.total-q0.total,cur)+'</b> to the landed price.':'Add-ons are taxed on import too. Pick some and see what they really cost delivered.';
  $('cRes').disabled=q.st==='no';$('cRes').style.opacity=q.st==='no'?.5:1;$('cSave').textContent=inG(car.id,cfg)?'Saved':'Save to garage';
}

/* ---------- garage ---------- */
let GA=[];try{GA=JSON.parse(localStorage.getItem('landed-garage')||'[]').filter(g=>byId(g.id)&&D[g.dest])}catch(_){GA=[]}
const persist=()=>{try{localStorage.setItem('landed-garage',JSON.stringify(GA))}catch(_){}};
function inG(id,f){return GA.some(g=>g.id===id&&(!f||JSON.stringify(g.cfg)===JSON.stringify(f)))}
function gCount(b){$('gCount').textContent=GA.length;if(b){const x=$('gOpen');x.classList.remove('bump');void x.offsetWidth;x.classList.add('bump')}}
function addG(id,f){const c=byId(id);GA.unshift({id,cfg:JSON.parse(JSON.stringify(f)),dest:S.dest,total:quote(c,S.dest,cost(c,f)).total});GA=GA.slice(0,24);persist();gCount(true)}
function toggleFav(id,btn){if(inG(id)){GA=GA.filter(g=>g.id!==id);btn.classList.remove('on')}else{addG(id,defCfg(byId(id)));btn.classList.add('on')}persist();gCount(true)}
$('cSave').onclick=()=>{if(!inG(car.id,cfg))addG(car.id,cfg);price()};
function drawG(){$('gList').innerHTML=GA.length?GA.map((g,i)=>{const c=byId(g.id),p=PAINTS[g.cfg.paint];return '<div class="gi">'+svgCar(c,p[1]||c.col)+'<div><div class="nm">'+esc(c.n)+'</div><div class="sm">'+p[0]+' · to '+D[g.dest].n+'</div><div style="font-weight:800">'+fmt(g.total,D[g.dest].cur)+'</div></div><div style="display:grid;gap:6px"><button class="btn" style="min-height:36px;padding:0 10px" type="button" data-go="'+i+'">Open</button><button class="x" type="button" data-rm="'+i+'" aria-label="Remove">✕</button></div></div>'}).join(''):'<div class="empty"><h3>Empty garage</h3><p>Tap the heart on a car, or save a build from the showroom.</p></div>'}
const openDrawer=()=>{drawG();$('drawer').classList.add('open')},closeDrawer=()=>$('drawer').classList.remove('open');
$('gOpen').onclick=openDrawer;$('gClose').onclick=closeDrawer;$('dSh').onclick=closeDrawer;
$('gList').onclick=e=>{const o=e.target.closest('[data-go]'),r=e.target.closest('[data-rm]');
  if(r){GA.splice(+r.dataset.rm,1);persist();gCount();drawG();render(false)}
  if(o){const g=GA[+o.dataset.go];closeDrawer();S.dest=g.dest;run();openCar(g.id,g.cfg)}};

/* ---------- reserve: confetti + stamp ---------- */
$('cRes').onclick=()=>{
  const st=document.createElement('div');st.className='stamp';st.innerHTML='RESERVED<small>Concept only: no payment taken</small>';document.body.appendChild(st);setTimeout(()=>st.remove(),2700);
  if(!inG(car.id,cfg))addG(car.id,cfg);price();if(RM)return;
  const cv=$('fx'),x=cv.getContext('2d'),W=cv.width=innerWidth,H=cv.height=innerHeight,cols=['#c6ff00','#ff2e88','#00e5ff','#a855ff','#ffffff','#39ff9f'];
  const ps=Array.from({length:180},()=>({x:W*.5,y:H*.45,vx:(Math.random()-.5)*16,vy:-Math.random()*15-4,r:Math.random()*6.28,vr:(Math.random()-.5)*.4,w:6+Math.random()*8,h:4+Math.random()*6,c:cols[Math.floor(Math.random()*cols.length)]}));
  const t0=performance.now();(function f(t){x.clearRect(0,0,W,H);for(const p of ps){p.vy+=.38;p.vx*=.99;p.x+=p.vx;p.y+=p.vy;p.r+=p.vr;x.save();x.translate(p.x,p.y);x.rotate(p.r);x.fillStyle=p.c;x.fillRect(-p.w/2,-p.h/2,p.w,p.h);x.restore()}
    if(t-t0<2600)requestAnimationFrame(f);else x.clearRect(0,0,W,H)})(t0);
};

/* ---------- boot ---------- */
fetch('data/photos.json').then(r=>r.ok?r.json():{}).then(j=>{if(j&&typeof j==='object'){for(const k in j)if(j[k]&&j[k].src)PH[k]=j[k];render(false)}}).catch(()=>{});
fetch('data/status.json').then(r=>r.ok?r.json():null).then(j=>{const el=document.getElementById('dataStatus');if(j&&el&&j.updated)el.textContent='Data refreshed '+new Date(j.updated).toLocaleString()+(j.catalog&&j.catalog.result?' · '+j.catalog.result.brands+' brands, '+j.catalog.result.models+' models':'')}).catch(()=>{});
gCount();
let saved='';try{saved=localStorage.getItem('landed-q')||''}catch(_){}
$('q').value=saved||'Family of 7, hill roads, under 1.5 crore, delivered to Bengaluru';
run(true);
if(window.C3D&&C3D.ok){const order=[...results().ok.map(q=>q.c),...CARS].filter((c,i,a)=>a.indexOf(c)===i);
  C3D.thumbs(order,(id,url)=>{IMG[id]=url;if(psrc(PH[id]))return;document.querySelectorAll('[data-img="'+id+'"]').forEach(el=>{el.innerHTML='<img src="'+url+'" alt="'+esc(byId(id).n)+'">'})})}
}
