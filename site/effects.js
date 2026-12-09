/* Photo fallback: Wikimedia refuses some direct thumbnail links; retry through Special:FilePath at a standard width */
addEventListener('error',e=>{const im=e.target;if(!(im instanceof HTMLImageElement)||im.dataset.fb)return;
  const m=(im.currentSrc||im.src).match(/\/commons\/(?:thumb\/)?[0-9a-f]\/[0-9a-f]{2}\/([^/?#]+)/);if(!m)return;
  im.dataset.fb=1;im.src='https://commons.wikimedia.org/wiki/Special:FilePath/'+m[1]+'?width=960'},true);

/* Hover and motion effects: glow cursor, magnetic buttons, click ripples, text scramble, spotlights, linked cost bars */
{
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches,fine=matchMedia('(pointer: fine)').matches;
const tip=document.getElementById('tip');
// glowing cursor that grows over anything clickable
if(fine&&!RM){
  const d=document.createElement('div'),r=document.createElement('div');d.className='cur';r.className='curR';document.body.append(d,r);
  let x=-99,y=-99,rx=-99,ry=-99;
  addEventListener('pointermove',e=>{x=e.clientX;y=e.clientY;d.style.transform='translate('+x+'px,'+y+'px)';
    r.classList.toggle('big',!!e.target.closest('a,button,select,input,textarea,label,.cc,.tstage,.rc,[data-open],.gl'))},{passive:true});
  (function f(){rx+=(x-rx)*.18;ry+=(y-ry)*.18;r.style.transform='translate('+rx+'px,'+ry+'px)';requestAnimationFrame(f)})();
  document.addEventListener('pointerleave',()=>{d.style.opacity=r.style.opacity=0});document.addEventListener('pointerenter',()=>{d.style.opacity=r.style.opacity=1});
}
// magnetic pull on primary buttons
const MAG='.mag,.btn,.t3d,.dest button';let magEl=null;
if(fine&&!RM)addEventListener('pointermove',e=>{const m=e.target.closest(MAG);
  if(magEl&&magEl!==m){magEl.style.transform='';magEl=null}
  if(m){const b=m.getBoundingClientRect(),dx=e.clientX-(b.left+b.width/2),dy=e.clientY-(b.top+b.height/2);m.style.transform='translate('+(dx*.18).toFixed(1)+'px,'+(dy*.25).toFixed(1)+'px)';magEl=m}},{passive:true});
// click ripple on every button
document.addEventListener('pointerdown',e=>{const b=e.target.closest('button');if(!b||RM)return;const cs=getComputedStyle(b);if(cs.overflow!=='hidden')return;
  const r=b.getBoundingClientRect(),s=Math.max(r.width,r.height),sp=document.createElement('span');sp.className='rip';sp.style.width=sp.style.height=s+'px';sp.style.left=(e.clientX-r.left-s/2)+'px';sp.style.top=(e.clientY-r.top-s/2)+'px';b.appendChild(sp);setTimeout(()=>sp.remove(),650)});
// text scramble on hover
const CH='ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#$%&';
function scramble(el){if(RM||el._run)return;const nodes=[...el.childNodes].filter(n=>n.nodeType===3&&n.textContent.trim());if(!nodes.length)return;el._run=1;
  const orig=nodes.map(n=>n.textContent);let f=0;const tot=14;
  (function step(){f++;nodes.forEach((n,i)=>{const o=orig[i],k=Math.floor(o.length*f/tot);n.textContent=o.slice(0,k)+o.slice(k).replace(/[^\s]/g,()=>CH[Math.floor(Math.random()*CH.length)])});
    if(f<tot)setTimeout(step,32);else{nodes.forEach((n,i)=>n.textContent=orig[i]);el._run=0}})()}
document.addEventListener('mouseover',e=>{const s=e.target.closest('[data-scr],.cc .nm,.rc .lane,.st h3');if(s&&!s.contains(e.relatedTarget))scramble(s)});
// spotlights that follow the pointer
const hero=document.getElementById('find');
hero.addEventListener('pointermove',e=>{const b=hero.getBoundingClientRect();hero.style.setProperty('--hx',((e.clientX-b.left)/b.width*100).toFixed(1)+'%');hero.style.setProperty('--hy',((e.clientY-b.top)/b.height*100).toFixed(1)+'%')},{passive:true});
document.addEventListener('pointermove',e=>{const t=e.target.closest('.tstage,.rc');if(!t)return;const b=t.getBoundingClientRect();t.style.setProperty('--mx',((e.clientX-b.left)/b.width*100).toFixed(1)+'%');t.style.setProperty('--my',((e.clientY-b.top)/b.height*100).toFixed(1)+'%')},{passive:true});
// cost bar and legend light each other up, with a tooltip
document.addEventListener('mouseover',e=>{const k=e.target.closest('[data-k]');if(!k||!k.closest('.stack,.leg,.mini'))return;const box=k.closest('.tinfo,.cfoot,.cb')||document;
  box.querySelectorAll('[data-k="'+k.dataset.k+'"]').forEach(x=>x.classList.add('hl'));
  if(k.dataset.t){tip.innerHTML='<b>'+k.dataset.t.split('|')[0]+'</b>'+k.dataset.t.split('|')[1];tip.classList.add('on')}});
document.addEventListener('mouseout',e=>{const k=e.target.closest('[data-k]');if(!k||!k.closest('.stack,.leg,.mini'))return;document.querySelectorAll('.hl[data-k]').forEach(x=>x.classList.remove('hl'));tip.classList.remove('on')});
document.addEventListener('mousemove',e=>{if(e.target.closest('.stack [data-k],.leg [data-k]')){tip.style.left=Math.min(innerWidth-260,e.clientX+16)+'px';tip.style.top=(e.clientY+16)+'px'}},{passive:true});
}
