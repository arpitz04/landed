/* New-car explorer: by budget across every brand, or brand by brand. Every card opens the real-photo viewer. */
{
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const box=$('xGrid'),chips=$('xChips'),q=$('xQ'),more=$('xMore'),head=$('xHead'),tabs=$('xTabs'),fPhoto=$('xPhoto');
const LD=window.LD,S=window.LS||{dest:'IN',bud:0};
let index=[],priced=null,list=[],shown=0,cur=null,mode='budget',byBrand={};const PAGE=48;
const money=usd=>LD.fmt(usd,LD.D[S.dest].cur);
const yrs=m=>m.from?(m.to?m.from+'–'+m.to:m.from>=2015?m.from+'–now':'Nameplate since '+m.from):'';
const official=m=>m.url||m.burl||'https://www.google.com/search?q='+encodeURIComponent((m.make||'')+' official website');
const goLabel=m=>m.url?'Car page ↗':(m.make||'Brand')+' website ↗';
function card(m,i){const p=m.photo;
  return '<a class="xm nbord" href="'+esc(official(m))+'" target="_blank" rel="noopener" style="--i:'+i+';--go:&quot;'+esc(goLabel(m).replace(/["'\\]/g,''))+'&quot;" aria-label="'+esc(m.model)+': '+esc(goLabel(m).replace(' ↗',''))+' (opens in a new tab)"><div class="xi">'+(p&&p.src?'<img src="'+esc(p.src)+'" alt="'+esc(m.model)+'" loading="lazy">':'<div class="nophoto"><small>No professional photo yet</small></div>')+'</div>'
  +'<div class="xb"><div class="xt">'+esc(m.model)+'</div><div class="xy">'+esc([m.make,yrs(m)].filter(Boolean).join(' · '))+'</div>'
  +(m.price?'<div class="xp">'+money(m.price.usd)+'</div>':'')
  +(p&&p.src?'<span class="cred">Photo: '+esc(p.author)+' · '+esc(p.license)+'</span>':'')+'</div></a>'}
function page(){const part=list.slice(shown,shown+PAGE);box.insertAdjacentHTML('beforeend',part.map(card).join(''));shown+=part.length;more.hidden=shown>=list.length}
function show(arr,label){list=arr;shown=0;box.innerHTML=arr.length?'':'<div class="empty"><h3>No cars match</h3><p>Try a higher budget, or switch off a filter.</p></div>';head.textContent=label;page()}
function filt(arr){return arr.filter(m=>!fPhoto.checked||(m.photo&&m.photo.src))}
function budgetView(){
  chips.hidden=true;q.parentElement.hidden=true;
  if(!priced){box.innerHTML='<p class="note">Loading prices…</p>';return}
  const b=S.bud||0,arr=filt(priced).filter(m=>!b||m.price.usd<=b).sort((a,c)=>b?c.price.usd-a.price.usd:a.price.usd-c.price.usd);
  show(arr,(b?arr.length+' models at or under '+money(b):arr.length+' priced models')+' · prices are maker list prices converted roughly to '+LD.D[S.dest].cur+'; change the budget in the bar above')}
function brandView(){chips.hidden=false;q.parentElement.hidden=false;if(cur)pick(cur)}
function pick(s){const b=index.find(x=>x.slug===s);if(!b)return;cur=s;
  for(const c of chips.children)c.setAttribute('aria-pressed',c.dataset.s===s);
  box.innerHTML='<p class="note">Loading…</p>';
  const go=j=>{if(cur!==s||mode!=='brand')return;const arr=filt(j.map(m=>({...m,make:b.make})));show(arr,b.make+(b.country?' · '+b.country:'')+' · showing '+arr.length+' of '+b.models+' current models');if(b.url)head.insertAdjacentHTML('beforeend',' · <a href="'+esc(b.url)+'" target="_blank" rel="noopener" style="color:var(--blue)">'+esc(b.make)+' official site ↗</a>')};
  if(byBrand[s])return go(byBrand[s]);
  fetch('data/catalog/'+encodeURIComponent(s)+'.json').then(r=>r.json()).then(j=>{byBrand[s]=Array.isArray(j)?j:[];go(byBrand[s])}).catch(()=>{box.innerHTML='<p class="note">Couldn’t load this brand.</p>'})}
function chipsFor(arr){chips.innerHTML=arr.slice(0,48).map(b=>'<button type="button" data-s="'+esc(b.slug)+'" aria-pressed="'+(b.slug===cur)+'">'+esc(b.make)+'<small>'+b.models+'</small></button>').join('')}
function render(){for(const t of tabs.children)t.setAttribute('aria-pressed',t.dataset.m===mode);mode==='budget'?budgetView():brandView()}
tabs.onclick=e=>{const t=e.target.closest('button');if(t){mode=t.dataset.m;render()}};
chips.onclick=e=>{const b=e.target.closest('button');if(b)pick(b.dataset.s)};
more.onclick=page;fPhoto.onchange=render;
q.oninput=()=>{const t=q.value.trim().toLowerCase();chipsFor(t?index.filter(b=>b.make.toLowerCase().includes(t)):index)};
addEventListener('landed:change',()=>{if(mode==='budget')budgetView()});

/* real-photo viewer for a catalogue model */
const mv=$('mv');
function openModel(m){
  mv.hidden=false;requestAnimationFrame(()=>mv.classList.add('open'));document.body.style.overflow='hidden';
  const host=$('mvGal');host.className='';host.innerHTML='<p class="note" style="padding:90px 24px">Loading photos…</p>';
  const p=m.price;
  $('mvPanel').innerHTML='<div class="k">'+esc(m.make||'')+'</div><h3>'+esc(m.model)+'</h3>'+(p?'<div class="big">'+money(p.usd)+'</div><p class="note">Maker list price '+esc(Math.round(p.amount).toLocaleString())+' '+esc(p.currency)+(p.year?' ('+p.year+')':'')+', converted roughly. Local prices, taxes and import costs differ.</p>':'<p class="note" style="margin-top:8px">No published price yet for this model.</p>')
    +'<dl><dt>Brand</dt><dd>'+esc(m.make||'')+'</dd><dt>Years</dt><dd>'+esc(yrs(m)||'Not listed')+'</dd>'+(m.country?'<dt>Origin</dt><dd>'+esc(m.country)+'</dd>':'')+'</dl>'
    +'<p class="note">Photos are free-licence pictures from Wikimedia Commons, chosen for clean exterior angles. Catalogue data from <a href="https://www.wikidata.org/wiki/'+esc(m.id)+'" target="_blank" rel="noopener" style="color:var(--blue)">Wikidata</a>.</p>';
  const done=g=>{if(!g.length){host.innerHTML='<div class="nophoto big"><span>'+esc(m.model)+'</span><small>No professional photo yet</small></div>';return}Gallery(host,g,{name:m.model,wheel:true})};
  const base=m.photo&&m.photo.src?[{...m.photo,angle:'front'}]:[];
  if(m.g)fetch('data/g/'+encodeURIComponent(m.id)+'.json').then(r=>r.json()).then(g=>done(Array.isArray(g)&&g.length?g:base)).catch(()=>done(base));else done(base);
  $('mvBack').focus();
}
function closeModel(){mv.classList.remove('open');setTimeout(()=>{mv.hidden=true},250);document.body.style.overflow=''}
$('mvBack').onclick=closeModel;
addEventListener('keydown',e=>{if(!mv.hidden&&e.key==='Escape')closeModel()});

fetch('data/catalog/index.json').then(r=>{if(!r.ok)throw 0;return r.json()}).then(j=>{index=Array.isArray(j)?j:[];if(!index.length)throw 0;
  index.sort((a,b)=>(b.recent||0)-(a.recent||0)||b.models-a.models);
  $('xCount').textContent=index.length.toLocaleString()+' brands · '+index.reduce((s,b)=>s+b.models,0).toLocaleString()+' models';
  chipsFor(index);cur=(index.find(b=>b.make==='Toyota')||index[0]).slug;if(!priced||priced.length<30)mode='brand';render()})
 .catch(()=>{$('xCount').textContent='';box.innerHTML='<div class="empty"><h3>Catalogue loads after the first data run</h3><p>The daily pipeline fills this with every brand and model, with free-licence photos.</p></div>';more.hidden=true});
const noPrices=()=>{const t=tabs.querySelector('[data-m="budget"]');t.hidden=true;if(mode==='budget'){mode='brand';render()}};
fetch('data/priced.json').then(r=>{if(!r.ok)throw 0;return r.json()}).then(j=>{priced=Array.isArray(j)?j:[];if(priced.length<30)noPrices();else if(mode==='budget')budgetView()}).catch(()=>{priced=[];noPrices()});
}
