/* Shared data: cars, countries, rules, landed-cost quote, text parser, car side profiles */
(function(){
const FX={USD:1,INR:90,AED:3.67,GBP:0.75,EUR:0.86,AUD:1.52,CAD:1.38,NZD:1.70};
const D={IN:{n:'India',cur:'INR',port:'Chennai',lat:22,lon:79},AE:{n:'UAE',cur:'AED',port:'Jebel Ali',lat:24,lon:54},US:{n:'USA',cur:'USD',port:'Baltimore',lat:39,lon:-98},GB:{n:'UK',cur:'GBP',port:'Southampton',lat:53,lon:-2},AU:{n:'Australia',cur:'AUD',port:'Melbourne',lat:-25,lon:134},CA:{n:'Canada',cur:'CAD',port:'Halifax',lat:57,lon:-101},DE:{n:'Germany',cur:'EUR',port:'Bremerhaven',lat:51,lon:10},NZ:{n:'New Zealand',cur:'NZD',port:'Auckland',lat:-41,lon:174}};
const O={JP:{n:'Japan',port:'Yokohama',lat:36,lon:138},KR:{n:'South Korea',port:'Pyeongtaek',lat:36,lon:128},DE:{n:'Germany',port:'Bremerhaven',lat:51,lon:10},GB:{n:'UK',port:'Southampton',lat:53,lon:-2},US:{n:'USA',port:'Baltimore',lat:39,lon:-98},AE:{n:'UAE',port:'Jebel Ali',lat:24,lon:54},CN:{n:'China',port:'Shanghai',lat:35,lon:104},TH:{n:'Thailand',port:'Laem Chabang',lat:15,lon:101}};
const DK=['IN','AE','US','GB','AU','CA','DE','NZ'];
const SHIP={JP:[1800,1900,2200,2800,1600,2300,2800,1500],KR:[1800,1900,2200,2800,1700,2300,2800,1700],DE:[2000,1600,1900,900,3200,2000,0,3400],GB:[2100,1700,1900,0,3000,1900,900,3200],US:[2600,2300,0,1900,3000,900,1900,3000],AE:[900,0,2500,1900,2200,2700,1900,2500],CN:[1700,1600,2400,2600,1500,2400,2600,1600],TH:[1200,1500,2600,2500,1300,2700,2500,1500]};
// id, name, origin, used, year, fuel, body filter, seats, steering, price USD, 3D kind, L, W, H (m), default colour
const CARS=[
['lc','Toyota Land Cruiser 300 ZX','JP',0,2026,'petrol','suv',7,'R',58000,'box',4.99,1.98,1.93,'#f4f4f0'],
['alp','Toyota Alphard Executive Lounge','JP',0,2026,'hybrid','mpv',7,'R',62000,'mpv',5.00,1.85,1.94,'#15171c'],
['lx','Lexus LX 600','JP',0,2026,'petrol','suv',7,'R',105000,'box',5.10,1.99,1.89,'#8a8f98'],
['gtr','Nissan GT-R Premium','JP',1,2021,'petrol','coupe',4,'R',88000,'fastback',4.71,1.90,1.37,'#ff6a13'],
['pri','Toyota Prius Z','JP',1,2023,'hybrid','hatch',5,'R',21000,'fastback',4.60,1.78,1.43,'#2c6bff'],
['mx5','Mazda MX-5 RF','JP',1,2022,'petrol','coupe',2,'R',19500,'roadster',3.92,1.74,1.24,'#c8102e'],
['sup','Toyota Supra RZ (A80)','JP',1,1998,'petrol','coupe',4,'R',72000,'fastback',4.52,1.81,1.28,'#ffd60a'],
['i5n','Hyundai Ioniq 5 N','KR',0,2026,'ev','hatch',5,'L',44000,'hatch',4.72,1.94,1.59,'#7fa7d9'],
['ev9','Kia EV9 GT-Line','KR',0,2026,'ev','suv',7,'L',55000,'box',5.01,1.98,1.76,'#2f6b4f'],
['x5','BMW X5 xDrive40i','DE',0,2026,'petrol','suv',5,'L',72000,'suv',4.94,2.00,1.77,'#1b3b8f'],
['g5','Mercedes-Benz G 500','DE',0,2026,'petrol','suv',5,'L',150000,'box',4.83,1.93,1.97,'#101114'],
['911','Porsche 911 Carrera','DE',1,2024,'petrol','coupe',4,'L',118000,'fastback',4.52,1.85,1.30,'#e8e6e1'],
['rrs','Range Rover Sport P400','GB',0,2026,'petrol','suv',5,'R',105000,'suv',4.95,2.05,1.82,'#3a3f45'],
['min','Mini Cooper S','GB',1,2024,'petrol','hatch',4,'R',26000,'hatch',3.88,1.74,1.43,'#0f7a5a'],
['mus','Ford Mustang GT','US',0,2026,'petrol','coupe',4,'L',46000,'fastback',4.81,1.92,1.39,'#e0201b'],
['tmy','Tesla Model Y Long Range','US',0,2026,'ev','suv',5,'L',48000,'suv',4.79,1.92,1.62,'#f2f2f2'],
['wra','Jeep Wrangler Rubicon','US',0,2026,'petrol','suv',5,'L',52000,'box',4.88,1.89,1.85,'#ffb000'],
['pat','Nissan Patrol Platinum','AE',0,2026,'petrol','suv',8,'L',85000,'box',5.35,2.03,1.94,'#d9d4c7'],
['lcu','Toyota Land Cruiser 300 GXR','AE',1,2024,'petrol','suv',7,'L',68000,'box',4.99,1.98,1.93,'#6d5a45'],
['sea','BYD Seal Premium','CN',0,2026,'ev','sedan',5,'L',26000,'fastback',4.80,1.88,1.46,'#5ad1e6'],
['hil','Toyota Hilux Revo','TH',0,2026,'diesel','pickup',5,'R',30000,'pickup',5.33,1.86,1.82,'#b11d23'],
['for','Toyota Fortuner Legender','TH',0,2026,'diesel','suv',7,'R',46000,'suv',4.80,1.86,1.84,'#e9e9ea']
].map(a=>({id:a[0],n:a[1],o:a[2],used:!!a[3],y:a[4],f:a[5],b:a[6],seats:a[7],s:a[8],p:a[9],k:a[10],L:a[11],W:a[12],H:a[13],col:a[14]}));
const NOW=2026;
const fmt=(usd,cur)=>{const v=usd*FX[cur];if(cur==='INR'){if(Math.abs(v)>=1e7)return '₹'+(v/1e7).toFixed(2)+' crore';if(Math.abs(v)>=1e5)return '₹'+(v/1e5).toFixed(1)+' lakh'}return new Intl.NumberFormat('en',{style:'currency',currency:cur,maximumFractionDigits:0}).format(v)};
const unit=cur=>cur==='INR'?{m:1e5,l:'lakh ₹'}:{m:1000,l:'thousand '+cur};

function quote(c,d,extras){
  extras=extras||0;const price=c.p+extras;
  const local=c.o===d,age=NOW-c.y,i=DK.indexOf(d);
  const ship=local?0:SHIP[c.o][i],ins=local?0:price*.015,cif=price+ship+ins;
  let st='ok',why='',dR=0,tR=0,tL='Tax',extra=0;const n=[];
  const W=t=>{n.push(['w',t]);if(st==='ok')st='warn'},X=t=>{st='no';why=t;n.push(['x',t])};
  if(local){n.push(['i','Bought inside '+D[d].n+': no import duty, local taxes are in the price.'])}
  else if(d==='IN'){
    if(c.s!=='R')X('India registers right-hand-drive cars only.');
    else if(c.used&&age>3)X('India allows used imports only when under 3 years old.');
    dR=c.used?1.25:(cif<=40000?.70:1.10);tR=c.f==='ev'?.05:.40;tL=c.f==='ev'?'GST 5%':'GST 40%';
    n.push(['i','Duty '+Math.round(dR*100)+'% on the shipped value'+(c.used?' (used car rate).':(cif<=40000?' (under $40k).':' (over $40k).'))]);
    if(c.o==='DE')n.push(['i','The India–EU deal could cut this to 30–35% from 2027, within a yearly quota.']);
    if(c.o==='GB')n.push(['i','May get a lower rate under the India–UK deal (quota, from July 2026).']);
    if(st!=='no')W('Needs homologation testing in India before registration. Plan a few weeks.');
  }else if(d==='AE'){
    if(c.s==='R')X('The UAE does not allow right-hand-drive cars.');
    dR=.05;tR=.05;tL='VAT 5%';
    if(st!=='no'&&c.o!=='US'&&c.o!=='DE')n.push(['i','GCC-spec cars register most easily; others need a spec check.']);
  }else if(d==='US'){
    if(age<25)X('Cars not built to US rules can only come in once 25 years old.');
    dR={JP:.15,KR:.15,GB:.10}[c.o]??.25;tL='Sales tax';
    n.push(['i','Tariff '+Math.round(dR*100)+'% for cars from '+O[c.o].n+'. US state sales tax not included.']);
  }else if(d==='GB'){
    if(age>=30){dR=0;tR=.05;tL='VAT 5% (historic)';n.push(['i','Over 30 years old: historic rate, no duty.'])}
    else{dR=['DE','JP','KR'].includes(c.o)?0:.10;tR=.20;tL='VAT 20%';
      n.push(['i',dR?'Duty 10%.':'0% duty if the car meets the trade deal origin rules.']);
      if(age<10)W('Most imports under 10 years need an IVA test.')}
    if(c.s==='L')W('Left-hand drive is legal but harder to sell on.');
  }else if(d==='AU'){
    if(c.s==='L'&&age<25)X('Left-hand-drive cars under 25 years old usually can’t be registered.');
    else if(age<25)W(c.used?'Allowed only if the model is on the SEVS specialist list.':'Private new imports need RAV approval; usually done through a specialist.');
    dR={DE:.05,AE:.05}[c.o]??0;tR=.10;tL='GST 10%';
    if(c.o==='DE')n.push(['i','The Australia–EU deal is set to remove this 5%.']);
    if(age<2){const v=(cif*(1+dR))*(1+tR)*FX.AUD,th=c.f==='ev'?91661:80809;if(v>th){extra=(v-th)*10/11*.33/FX.AUD;n.push(['i','Luxury car tax: 33% on the value above A$'+th.toLocaleString('en')+'.'])}}
  }else if(d==='CA'){
    if(c.o!=='US'&&age<15)X('Cars not built to Canadian rules can only come in once 15 years old.');
    dR=['US','JP','KR','DE','GB'].includes(c.o)?0:.061;tR=.05;tL='GST 5%';
    if(c.o==='US')W('Must be on the RIV admissible list. A 25% counter-tariff applies if not CUSMA-compliant.');
    if(c.o==='CN'&&c.f==='ev'){dR=1.061;n.push(['i','China-made EVs carry a 100% surtax; a small quota may enter lower.'])}
    n.push(['i','Provincial sales tax not included.']);
  }else if(d==='DE'){
    dR=['JP','KR','GB'].includes(c.o)?0:.10;tR=.19;tL='VAT 19%';
    if(c.o==='CN'&&c.f==='ev'){dR=.27;n.push(['i','China-made EVs pay an extra EU countervailing duty (about 17% for BYD).'])}
    if(c.o==='US')n.push(['i','The EU has proposed dropping duty on US cars; 10% until it passes.']);
    W('Non-EU-spec cars need an individual approval before registration.');
    if(c.s==='R')W('Right-hand drive is legal but harder to sell on.');
  }else if(d==='NZ'){
    if(c.s==='L'&&age<20)X('Left-hand-drive cars need a special permit in New Zealand.');
    dR=0;tR=.15;tL='GST 15%';
    if(st!=='no')n.push(['i','No duty. The car must pass entry certification.']);
  }
  const duty=cif*dR,tax=(cif+duty)*tR+extra,fees=(local?200:600)+price*.02;
  const parts=[['Car',c.p,'var(--c-car)','Seller price in '+O[c.o].n],['Your extras',extras,'var(--c-ext)','Paint, wheels and add-ons'],['Ship and insure',ship+ins,'var(--c-ship)',local?'Local pickup':'Roll-on roll-off to '+D[d].port+', insured'],['Import duty',duty,'var(--c-duty)',''],[tL,tax,'var(--c-tax)',extra?'Includes luxury car tax':''],['Checks and fees',fees,'var(--c-fee)','Inspection, port, broker and our 2% fee']].filter(p=>p[0]!=='Your extras'||extras>0);
  const total=parts.reduce((s,p)=>s+p[1],0);
  return {c,d,st,why,n,parts,total,extras,days:local?5:Math.round(8+ship/75)+7};
}

function parse(t,curDest){
  t=' '+t.toLowerCase()+' ';
  const r={},orig=[[/\b(jdm|japan|japanese)\b/,'JP'],[/\b(korea|korean)\b/,'KR'],[/\b(germany|german)\b/,'DE'],[/\b(uk|britain|british|england)\b/,'GB'],[/\b(usa|america|american)\b/,'US'],[/\b(uae|dubai)\b/,'AE'],[/\b(china|chinese)\b/,'CN'],[/\b(thailand|thai)\b/,'TH']];
  const fm=t.match(/\bfrom\s+(?:the\s+)?([a-z]+)/)||(t.match(/\bjdm\b/)?[0,'jdm']:null);
  if(fm){for(const[re,k]of orig)if(re.test(' '+fm[1]+' ')){r.from=k;break}}
  const t2=t.replace(/\bfrom\s+(?:the\s+)?[a-z]+/g,' ');
  const dest=[[/\b(new zealand|nz|auckland|wellington|christchurch)\b/,'NZ'],[/\b(india|delhi|mumbai|bengaluru|bangalore|chennai|hyderabad|pune|kolkata)\b/,'IN'],[/\b(uae|dubai|abu dhabi|sharjah)\b/,'AE'],[/\b(usa|america|texas|california|new york|florida)\b/,'US'],[/\b(uk|london|england|britain|manchester|scotland)\b/,'GB'],[/\b(australia|sydney|melbourne|brisbane|perth)\b/,'AU'],[/\b(canada|toronto|vancouver|montreal|calgary)\b/,'CA'],[/\b(germany|berlin|munich|hamburg|frankfurt)\b/,'DE']];
  for(const[re,k]of dest)if(re.test(t2)){r.dest=k;break}
  let m,b=null;
  if(m=t.match(/(\d+(?:\.\d+)?)\s*(crores?|cr)\b/))b={v:+m[1]*1e7,cur:'INR'};
  else if(m=t.match(/(\d+(?:\.\d+)?)\s*(lakhs?|lacs?)\b/))b={v:+m[1]*1e5,cur:'INR'};
  else{const C=[['nz\\$','NZD'],['nzd','NZD'],['ca\\$','CAD'],['cad','CAD'],['a\\$','AUD'],['aud','AUD'],['aed','AED'],['£','GBP'],['gbp','GBP'],['€','EUR'],['eur','EUR'],['₹','INR'],['\\brs\\.?','INR'],['inr','INR'],['usd','USD'],['\\$','USD']];
    for(const[p,cur]of C){m=t.match(new RegExp(p+'\\s*(\\d[\\d,]*(?:\\.\\d+)?)\\s*(k|m)?\\b'));if(m){b={v:+m[1].replace(/,/g,'')*(m[2]==='k'?1e3:m[2]==='m'?1e6:1),cur};break}}
    if(!b&&(m=t.match(/(\d[\d,]*(?:\.\d+)?)\s*(k|m)\b/)))b={v:+m[1].replace(/,/g,'')*(m[2]==='k'?1e3:1e6),cur:null};
    if(!b&&(m=t.match(/\b(?:under|below|max|up to|upto|budget)\s+(\d[\d,]{3,})/)))b={v:+m[1].replace(/,/g,''),cur:null}}
  if(b)r.bud=b.v/FX[b.cur||D[r.dest||curDest].cur];
  if(m=t.match(/family of (\d+)/)||t.match(/(\d+)\s*-?\s*(?:seats?|seater|people)\b/))r.seats=+m[1];
  if(/\b(electric|ev|evs|battery)\b/.test(t))r.fuel='ev';else if(/\bhybrid\b/.test(t))r.fuel='hybrid';else if(/\bdiesel\b/.test(t))r.fuel='diesel';else if(/\b(petrol|gasoline|gas)\b/.test(t))r.fuel='petrol';
  if(/\b(pickup|ute|truck)\b/.test(t))r.body='pickup';else if(/\b(suv|4x4|off-?road|mountain|hills?|desert|snow)\b/.test(t))r.body='suv';else if(/\b(mpv|van|chauffeur|minivan)\b/.test(t))r.body='mpv';else if(/\b(sedan|saloon)\b/.test(t))r.body='sedan';else if(/\b(coupe|sports?|fast|track|roadster|classic|legend)\b/.test(t))r.body='coupe';else if(/\b(hatch|hatchback|city car|small)\b/.test(t))r.body='hatch';
  const t3=t.replace(/new zealand|new york/g,'');
  if(/\b(used|second-?hand|pre-?owned|classic|vintage)\b/.test(t3))r.cond='used';else if(/\bnew\b/.test(t3))r.cond='new';
  return r;
}

/* Side profile of a car in metres: x along length (front = +L/2), y up. Shared by SVG and 3D. */
const KIND={
  box:{wr:.40,gc:.42,fo:.85,ro:.90,nose:.56,belt:.60,wsB:.28,wsT:.20,rwT:-.47,rwB:-.49,tail:0,Wc:.90},
  suv:{wr:.38,gc:.36,fo:.95,ro:1.0,nose:.50,belt:.57,wsB:.24,wsT:.08,rwT:-.40,rwB:-.47,tail:0,Wc:.85},
  mpv:{wr:.34,gc:.28,fo:.90,ro:1.0,nose:.45,belt:.50,wsB:.40,wsT:.20,rwT:-.47,rwB:-.49,tail:0,Wc:.88},
  sedan:{wr:.33,gc:.22,fo:.95,ro:1.1,nose:.50,belt:.60,wsB:.20,wsT:.02,rwT:-.20,rwB:-.34,tail:.60,Wc:.82},
  fastback:{wr:.34,gc:.20,fo:1.0,ro:1.0,nose:.45,belt:.60,wsB:.16,wsT:-.02,rwT:-.16,rwB:-.43,tail:.56,Wc:.80},
  roadster:{wr:.31,gc:.18,fo:.75,ro:.80,nose:.50,belt:.62,wsB:.10,wsT:-.08,rwT:-.24,rwB:-.34,tail:.62,Wc:.78},
  hatch:{wr:.33,gc:.24,fo:.70,ro:.60,nose:.50,belt:.58,wsB:.27,wsT:.08,rwT:-.40,rwB:-.48,tail:0,Wc:.84},
  pickup:{wr:.40,gc:.45,fo:.95,ro:1.35,nose:.56,belt:.60,wsB:.26,wsT:.12,rwT:-.08,rwB:-.10,tail:0,Wc:.88}
};
function qc(a,c,b,n,out){for(let i=1;i<=n;i++){const t=i/n,u=1-t;out.push([u*u*a[0]+2*u*t*c[0]+t*t*b[0],u*u*a[1]+2*u*t*c[1]+t*t*b[1]])}}
function profile(car){
  const K=KIND[car.k],L=car.L,H=car.H,h=L/2,wr=K.wr,gc=K.gc,ra=wr+.07;
  const belt=K.belt*H,nose=K.nose*H,roof=H*.985,tail=(K.tail||K.belt)*H;
  const fx=h-K.fo,rx=-h+K.ro,X=f=>f*L,sq=car.k==='box'?.06:.2;
  const B=[[-h+sq,gc]];
  const arch=xc=>{B.push([xc-ra,gc]);if(gc<wr){B.push([xc-ra,wr]);for(let i=0;i<=14;i++){const t=Math.PI-i*Math.PI/14;B.push([xc+ra*Math.cos(t),wr+ra*Math.sin(t)])}B.push([xc+ra,gc])}
    else{const a0=Math.asin(Math.min(.99,(gc-wr)/ra));for(let i=0;i<=14;i++){const t=Math.PI-a0-i*(Math.PI-2*a0)/14;B.push([xc+ra*Math.cos(t),wr+ra*Math.sin(t)])}}};
  arch(rx);arch(fx);
  B.push([h-sq,gc]);qc([h-sq,gc],[h,gc],[h,gc+sq],4,B);
  B.push([h,nose-sq*.6]);qc([h,nose-sq*.6],[h,nose],[h-sq*1.2,nose],4,B);
  const wsB=X(K.wsB),rwB=X(K.rwB);
  qc([h-sq*1.2,nose],[(h+wsB)/2,Math.max(nose,belt)+.03],[wsB,belt],8,B);
  B.push([rwB,belt]);
  if(K.tail){B.push([-h+.3,tail]);qc([-h+.3,tail],[-h,tail],[-h,tail-.15],4,B)}
  else{B.push([-h+.12,belt]);qc([-h+.12,belt],[-h,belt],[-h,belt-.14],4,B)}
  B.push([-h,gc+sq]);qc([-h,gc+sq],[-h,gc],[-h+sq,gc],4,B);
  const wsT=X(K.wsT),rwT=X(K.rwT),r=Math.min(.18,(roof-belt)*.3);
  const C=[[wsB-.02,belt]];
  const dy=roof-belt;
  C.push([wsT+(wsB-wsT)*(r/dy),roof-r]);qc([wsT+(wsB-wsT)*(r/dy),roof-r],[wsT,roof],[wsT-r,roof],5,C);
  C.push([rwT+r,roof]);qc([rwT+r,roof],[rwT,roof],[rwT+(rwB-rwT)*(r/dy),roof-r],5,C);
  C.push([rwB+.02,belt]);
  return {B,C,wr,fx,rx,belt,nose,roof,tail,wsB,wsT,rwT,rwB,gc,Wc:car.W*K.Wc,k:car.k};
}

function svgCar(car,col){
  const P=profile(car),L=car.L,H=car.H,pad=.25,w=L+pad*2,hh=H+pad;
  const m=p=>(p[0]+L/2+pad).toFixed(3)+' '+(hh-p[1]).toFixed(3);
  const path=a=>'M'+a.map(m).join('L')+'Z';
  const wheel=x=>'<circle cx="'+(x+L/2+pad).toFixed(3)+'" cy="'+(hh-P.wr).toFixed(3)+'" r="'+P.wr+'" fill="#14161c"/><circle cx="'+(x+L/2+pad).toFixed(3)+'" cy="'+(hh-P.wr).toFixed(3)+'" r="'+(P.wr*.62)+'" fill="#c9ced8"/>';
  return '<svg viewBox="0 0 '+w.toFixed(2)+' '+hh.toFixed(2)+'" xmlns="http://www.w3.org/2000/svg"><ellipse cx="'+(w/2)+'" cy="'+(hh-.02)+'" rx="'+(L*.52)+'" ry=".07" fill="rgba(0,0,0,.18)"/><path d="'+path(P.C)+'" fill="#1a2233"/><path d="'+path(P.B)+'" fill="'+col+'"/>'+wheel(P.fx)+wheel(P.rx)+'</svg>';
}

window.LD={FX,D,O,DK,CARS,NOW,fmt,unit,quote,parse,profile,svgCar,KIND};
})();
