/* Brand explorer: every make and model from the daily Wikidata pull, with free-licence photos */
{
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const box=$('xGrid'),chips=$('xChips'),q=$('xQ'),more=$('xMore'),head=$('xHead');
let index=[],models=[],shown=0,cur=null;const PAGE=48;
const yrs=m=>m.from?(m.from+(m.to?'–'+m.to:m.from>=2020?'–now':'')):'';
function card(m,i){const p=m.photo;
  return '<article class="xm nbord" style="--i:'+(i%PAGE)+'"><div class="xi">'+(p&&p.src?'<img src="'+esc(p.src)+'" alt="'+esc(m.model)+'" loading="lazy">':'<span class="xn">No free photo yet</span>')+'</div>'
  +'<div class="xb"><div class="xt">'+esc(m.model)+'</div><div class="xy">'+esc(yrs(m))+'</div>'
  +(p&&p.src?'<a class="cred" href="'+esc(p.page)+'" target="_blank" rel="noopener">Photo: '+esc(p.author)+' · '+esc(p.license)+'</a>':'')
  +'<a class="xw" href="https://www.wikidata.org/wiki/'+esc(m.id)+'" target="_blank" rel="noopener">Data</a></div></article>'}
function page(){box.insertAdjacentHTML('beforeend',models.slice(shown,shown+PAGE).map((m,i)=>card(m,shown+i)).join(''));shown+=PAGE;more.hidden=shown>=models.length}
function pick(s){const b=index.find(x=>x.slug===s);if(!b)return;cur=s;
  for(const c of chips.children)c.setAttribute('aria-pressed',c.dataset.s===s);
  head.textContent=b.make+(b.country?' · '+b.country:'')+' · '+b.models+' models';box.innerHTML='<p class="note">Loading…</p>';
  fetch('data/catalog/'+encodeURIComponent(s)+'.json').then(r=>r.json()).then(j=>{if(cur!==s)return;models=Array.isArray(j)?j:[];
    models.sort((a,b)=>(!!(b.photo&&b.photo.src))-(!!(a.photo&&a.photo.src))||(b.from||0)-(a.from||0));box.innerHTML='';shown=0;page()}).catch(()=>{box.innerHTML='<p class="note">Couldn’t load this brand.</p>'})}
function chipsFor(list){chips.innerHTML=list.slice(0,40).map(b=>'<button type="button" data-s="'+esc(b.slug)+'" aria-pressed="'+(b.slug===cur)+'">'+esc(b.make)+'<small>'+b.models+'</small></button>').join('')}
chips.onclick=e=>{const b=e.target.closest('button');if(b)pick(b.dataset.s)};
more.onclick=page;
q.oninput=()=>{const t=q.value.trim().toLowerCase();chipsFor(t?index.filter(b=>b.make.toLowerCase().includes(t)):index)};
fetch('data/catalog/index.json').then(r=>{if(!r.ok)throw 0;return r.json()}).then(j=>{index=Array.isArray(j)?j:[];if(!index.length)throw 0;
  $('xCount').textContent=index.length.toLocaleString()+' brands · '+index.reduce((s,b)=>s+b.models,0).toLocaleString()+' models';
  chipsFor(index);pick((index.find(b=>b.make==='Toyota')||index[0]).slug)})
 .catch(()=>{$('xCount').textContent='';box.innerHTML='<div class="empty"><h3>Catalogue loads after the first data run</h3><p>The daily pipeline fills this with every brand and model from Wikidata, with free-licence photos from Wikimedia Commons.</p></div>';more.hidden=true});
}
