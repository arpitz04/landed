/* Dotted 3D globe: drag to spin, hover pins for details, click to choose where to deliver or shop from */
(function(){
if(!window.THREE){window.GLOBE=null;return}
const T=THREE;
function vec(lat,lon,r){const ph=(90-lat)*Math.PI/180,th=(lon+180)*Math.PI/180;return new T.Vector3(-r*Math.sin(ph)*Math.cos(th),r*Math.cos(ph),r*Math.sin(ph)*Math.sin(th))}
function dotTex(){const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');x.fillStyle='#fff';x.beginPath();x.arc(32,32,26,0,7);x.fill();return new T.CanvasTexture(c)}

function Globe(host,labels,pins,opt){
  const r=new T.WebGLRenderer({antialias:true,alpha:true});r.setPixelRatio(Math.min(2,devicePixelRatio||1));r.setClearColor(0,0);
  host.appendChild(r.domElement);
  const sc=new T.Scene(),cam=new T.PerspectiveCamera(32,1,.1,50);cam.position.set(0,0,4.25);
  const G=new T.Group();sc.add(G);
  const ocean=new T.Mesh(new T.SphereGeometry(1,64,48),new T.ShaderMaterial({uniforms:{a:{value:new T.Color('#03050d')},b:{value:new T.Color('#0b3a52')}},
    vertexShader:'varying vec3 n;varying vec3 v;void main(){n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',
    fragmentShader:'uniform vec3 a;uniform vec3 b;varying vec3 n;varying vec3 v;void main(){float f=pow(1.-max(dot(n,v),0.),2.2);gl_FragColor=vec4(mix(a,b,f),1.);}'}));
  G.add(ocean);
  const glow=new T.Mesh(new T.SphereGeometry(1.13,48,32),new T.ShaderMaterial({transparent:true,side:T.BackSide,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:'varying float i;void main(){vec3 n=normalize(normalMatrix*normal);i=pow(max(0.,.72-dot(n,vec3(0.,0.,1.))),2.6);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying float i;void main(){gl_FragColor=vec4(0.,.85,1.,1.)*i*.95;}'}));
  sc.add(glow);
  // land dots from a packed Fibonacci-sphere bitmask
  const L=window.LAND,bin=atob(L.b),pos=[],ga=Math.PI*(3-Math.sqrt(5));
  for(let i=0;i<L.n;i++)if(bin.charCodeAt(i>>3)&(1<<(i&7))){const y=1-2*(i+.5)/L.n,lat=Math.asin(y)*180/Math.PI;let lon=(ga*i*180/Math.PI)%360;if(lon>180)lon-=360;const v=vec(lat,lon,1.004);pos.push(v.x,v.y,v.z)}
  const dg=new T.BufferGeometry();dg.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  G.add(new T.Points(dg,new T.PointsMaterial({size:.024,map:dotTex(),transparent:true,alphaTest:.3,color:0x00e5ff,opacity:.85})));
  // pins
  const M={},hits=[];
  for(const p of pins){
    const g=new T.Group(),base=vec(p.lat,p.lon,1),n=base.clone().normalize();
    const col=p.dest?'#c6ff00':'#ff2e88';
    const stem=new T.Mesh(new T.CylinderGeometry(.005,.005,.09,6),new T.MeshBasicMaterial({color:col}));stem.position.copy(n.clone().multiplyScalar(1.045));stem.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),n);g.add(stem);
    const head=new T.Mesh(new T.SphereGeometry(.03,20,14),new T.MeshBasicMaterial({color:col}));head.position.copy(n.clone().multiplyScalar(1.095));g.add(head);
    const ring=new T.Mesh(new T.RingGeometry(.035,.048,32),new T.MeshBasicMaterial({color:col,transparent:true,side:T.DoubleSide}));ring.position.copy(n.clone().multiplyScalar(1.006));ring.lookAt(n.clone().multiplyScalar(2));g.add(ring);
    const hit=new T.Mesh(new T.SphereGeometry(.085,8,6),new T.MeshBasicMaterial({visible:false}));hit.position.copy(head.position);hit.userData.code=p.code;hits.push(hit);g.add(hit);
    G.add(g);const lb=document.createElement('button');lb.className='gl';lb.type='button';lb.textContent=p.name;lb.dataset.code=p.code;lb.classList.toggle('o',!p.dest);labels.appendChild(lb);
    lb.addEventListener('click',()=>opt.pick(p.code));lb.addEventListener('pointerenter',()=>{hov=p.code});lb.addEventListener('pointerleave',()=>{hov=null});
    M[p.code]={g,head,ring,lb,p,n};
  }
  // route arc and ship
  let arc=null,ship=null,arcT=0,shipT=0,curve=null;
  this.route=(a,b)=>{if(arc){G.remove(arc);arc.geometry.dispose();arc=null}if(ship){G.remove(ship);ship=null}
    if(!a||!b||a===b||!M[a]||!M[b])return;const A=vec(M[a].p.lat,M[a].p.lon,1.01),B=vec(M[b].p.lat,M[b].p.lon,1.01),d=A.distanceTo(B);
    const mid=A.clone().add(B).normalize().multiplyScalar(1.02+d*.42);curve=new T.QuadraticBezierCurve3(A,mid,B);
    arc=new T.Mesh(new T.TubeGeometry(curve,80,.0075,6,false),new T.MeshBasicMaterial({color:'#ff2e88'}));arc.geometry.setDrawRange(0,0);G.add(arc);arcT=0;
    ship=new T.Mesh(new T.SphereGeometry(.022,12,10),new T.MeshBasicMaterial({color:'#ffffff'}));G.add(ship);};
  // rotation state
  let rx=.35,ry=0,vx=0,vy=0,tx=null,ty=null,down=null,moved=0,hov=null,sel=null,idle=0,vis=true,w=1,h=1;
  this.focus=code=>{const m=M[code];if(!m)return;tx=m.p.lat*Math.PI/180*.75;let t=-Math.PI/2-m.p.lon*Math.PI/180;while(t-ry>Math.PI)t-=2*Math.PI;while(t-ry<-Math.PI)t+=2*Math.PI;ty=t};
  this.select=code=>{sel=code;for(const k in M)M[k].lb.classList.toggle('on',k===code)};
  const ray=new T.Raycaster(),mp=new T.Vector2(),el=r.domElement;
  const pick=e=>{const b=el.getBoundingClientRect();mp.set((e.clientX-b.left)/b.width*2-1,-(e.clientY-b.top)/b.height*2+1);ray.setFromCamera(mp,cam);const x=ray.intersectObjects(hits)[0];
    if(!x)return null;const c=x.object.userData.code,wp=M[c].head.getWorldPosition(new T.Vector3());return wp.dot(cam.position)>0?c:null};
  el.addEventListener('pointerdown',e=>{down={x:e.clientX,y:e.clientY};moved=0;el.setPointerCapture(e.pointerId);tx=ty=null});
  el.addEventListener('pointermove',e=>{if(down){const dx=e.clientX-down.x,dy=e.clientY-down.y;moved+=Math.abs(dx)+Math.abs(dy);vy=dx*.006;vx=dy*.006;down={x:e.clientX,y:e.clientY};idle=0}
    else{const c=pick(e);if(c!==hov){hov=c;opt.hover(c,e)}else if(c)opt.hover(c,e);el.style.cursor=c?'pointer':'grab'}});
  el.addEventListener('pointerup',e=>{if(down&&moved<6){const c=pick(e);if(c)opt.pick(c)}down=null});
  el.addEventListener('pointerleave',()=>{if(!down&&hov){hov=null;opt.hover(null)}});
  new ResizeObserver(()=>{w=host.clientWidth;h=host.clientHeight;r.setSize(w,h);cam.aspect=w/h;cam.updateProjectionMatrix()}).observe(host);
  new IntersectionObserver(en=>{vis=en[0].isIntersecting}).observe(host);
  this.pause=v=>{vis=!v};
  const wp=new T.Vector3(),cd=new T.Vector3();
  (function loop(){requestAnimationFrame(loop);if(!vis)return;const t=performance.now()/1000;
    if(down){ry+=vy;rx+=vx;vx*=.5;vy*=.5}else{ry+=vy;rx+=vx;vx*=.93;vy*=.93;idle++;
      if(tx!==null){rx+=(tx-rx)*.07;ry+=(ty-ry)*.07;if(Math.abs(ty-ry)<.002&&Math.abs(tx-rx)<.002){tx=ty=null}}
      else if(idle>180&&!hov)ry+=.0016}
    rx=Math.max(-1.1,Math.min(1.1,rx));G.rotation.set(rx,ry,0);
    if(arc){arcT=Math.min(1,arcT+.02);arc.geometry.setDrawRange(0,Math.floor(arc.geometry.index.count*arcT));shipT=(shipT+.004)%1;ship.position.copy(curve.getPoint(arcT<1?arcT:shipT))}
    for(const k in M){const m=M[k],on=k===sel,hv=k===hov,s=on?1.55:hv?1.35:1;m.head.scale.lerp(new T.Vector3(s,s,s),.2);
      const ph=(t*.8+m.p.lat*.01)%1;m.ring.scale.setScalar(1+ph*(on?2.4:1.4));m.ring.material.opacity=(1-ph)*(on?.9:.5);
      m.head.getWorldPosition(wp);cd.copy(cam.position).normalize();const f=wp.clone().normalize().dot(cd);
      const v=wp.clone().project(cam);m.lb.style.transform='translate('+((v.x+1)/2*w).toFixed(1)+'px,'+((1-v.y)/2*h).toFixed(1)+'px) '+({left:'translate(-112%,-50%)',down:'translate(-50%,60%)',right:'translate(12%,-50%)'}[m.p.a]||'translate(-50%,-150%)');
      m.lb.style.opacity=f>.18?Math.min(1,(f-.18)*4):0;m.lb.style.pointerEvents=f>.3?'auto':'none';m.lb.classList.toggle('hv',hv)}
    r.render(sc,cam)})();
}
window.GLOBE=Globe;
})();
