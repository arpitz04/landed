/* Real-photo car viewer: a stack of real photos you move through by scrolling, dragging, arrow keys or thumbnails */
window.Gallery=function(root,photos,opt){
  opt=opt||{};
  const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const LBL={front:'Front',side:'Side',rear:'Rear',interior:'Interior',unknown:'Exterior'};
  const n=photos.length;let i=-1;
  root.classList.add('gv');
  root.innerHTML='<div class="gv-st">'+photos.map((p,k)=>'<img src="'+esc(p.src)+'" alt="'+esc((opt.name||'Car')+' · '+(LBL[p.angle]||'Photo'))+'" data-k="'+k+'"'+(k>1?' loading="lazy"':'')+' draggable="false">').join('')
    +'<button class="gv-a gv-p" type="button" aria-label="Previous photo">‹</button><button class="gv-a gv-n" type="button" aria-label="Next photo">›</button>'
    +'<div class="gv-tag"></div><a class="cred gv-cr" target="_blank" rel="noopener"></a></div>'
    +(n>1?'<div class="gv-th">'+photos.map((p,k)=>'<button type="button" data-k="'+k+'" aria-label="Photo '+(k+1)+'"><img src="'+esc(p.src)+'" alt="" loading="lazy"></button>').join('')+'</div>':'');
  const imgs=[...root.querySelectorAll('.gv-st img')],th=[...root.querySelectorAll('.gv-th button')],tag=root.querySelector('.gv-tag'),cr=root.querySelector('.gv-cr');
  function set(k){k=Math.max(0,Math.min(n-1,k));if(k===i)return;i=k;
    imgs.forEach((im,j)=>im.classList.toggle('on',j===k));th.forEach((b,j)=>b.setAttribute('aria-current',j===k));
    const p=photos[k];tag.textContent=(LBL[p.angle]||'Photo')+(n>1?' · '+(k+1)+' of '+n:'');
    cr.href=p.page||'#';cr.textContent='Photo: '+(p.author||'Unknown')+' · '+(p.license||'');
    const t=th[k];if(t)t.scrollIntoView({block:'nearest',inline:'center',behavior:'smooth'});opt.onChange&&opt.onChange(k,p)}
  root.querySelector('.gv-p').onclick=()=>set(i-1);root.querySelector('.gv-n').onclick=()=>set(i+1);
  th.forEach(b=>b.onclick=()=>set(+b.dataset.k));
  if(n<2)root.querySelectorAll('.gv-a').forEach(b=>b.hidden=true);
  // drag to turn: every 70px moves one photo, like spinning the car
  const st=root.querySelector('.gv-st');let d=null;
  st.addEventListener('pointerdown',e=>{if(e.target.closest('a,button'))return;d={x:e.clientX,k:i};st.setPointerCapture(e.pointerId);st.classList.add('drag')});
  st.addEventListener('pointermove',e=>{if(!d)return;set(d.k-Math.round((e.clientX-d.x)/70))});
  const up=()=>{d=null;st.classList.remove('drag')};st.addEventListener('pointerup',up);st.addEventListener('pointercancel',up);
  if(opt.wheel){let acc=0;st.addEventListener('wheel',e=>{e.preventDefault();acc+=e.deltaY+e.deltaX;if(Math.abs(acc)>60){set(i+Math.sign(acc));acc=0}},{passive:false})}
  set(0);
  return {set,progress:p=>set(Math.floor(Math.min(.999,Math.max(0,p))*n)),get index(){return i},count:n};
};
