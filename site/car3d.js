/* Procedural 3D cars (three.js r128): models, thumbnails, and the scroll-driven showroom viewer */
(function(){
if(!window.THREE){window.C3D={ok:false};return}
const T=THREE,LD=window.LD;
const lin=h=>new T.Color(h).convertSRGBToLinear();

function envFor(renderer){
  const pm=new T.PMREMGenerator(renderer),s=new T.Scene();
  const g=new T.SphereGeometry(20,32,16),cols=[];const top=new T.Color('#2a2f45'),bot=new T.Color('#020308'),mid=new T.Color('#0b0e1c');
  const p=g.attributes.position;for(let i=0;i<p.count;i++){const y=p.getY(i)/20;const c=y>0?mid.clone().lerp(top,y):mid.clone().lerp(bot,-y);cols.push(c.r,c.g,c.b)}
  g.setAttribute('color',new T.Float32BufferAttribute(cols,3));
  s.add(new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.BackSide})));
  const pan=(w,h,x,y,z,ry,rx,k,c)=>{const col=c?new T.Color(c).multiplyScalar(k):new T.Color(k,k,k);const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:col,side:T.DoubleSide}));m.position.set(x,y,z);m.rotation.set(rx||0,ry||0,0);s.add(m)};
  pan(14,2.4,0,9,0,0,Math.PI/2,2.6);pan(2,12,-12,4,0,Math.PI/2,0,3,'#00e5ff');pan(2,12,12,4,3,-Math.PI/2,0,3,'#ff2e88');pan(12,1.2,0,3,-12,0,0,2.2,'#a855ff');pan(12,1,0,2,12,Math.PI,0,1.5,'#ffffff');
  const t=pm.fromScene(s,.03).texture;pm.dispose();return t;
}
function radial(stops,size){const c=document.createElement('canvas');c.width=c.height=size||256;const x=c.getContext('2d'),g=x.createRadialGradient(c.width/2,c.height/2,0,c.width/2,c.height/2,c.width/2);stops.forEach(s=>g.addColorStop(s[0],s[1]));x.fillStyle=g;x.fillRect(0,0,c.width,c.height);const t=new T.CanvasTexture(c);return t}
function plateTex(text,yellow){const c=document.createElement('canvas');c.width=512;c.height=120;const x=c.getContext('2d');x.fillStyle=yellow?'#ffd60a':'#f7f7f2';x.fillRect(0,0,512,120);x.strokeStyle='#111';x.lineWidth=8;x.strokeRect(4,4,504,112);x.fillStyle='#111';x.font='800 76px Inter, Arial, sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText((text||'LANDED').slice(0,8),256,64);const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;t.anisotropy=4;return t}

const box=(w,h,d,m,x,y,z)=>{const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);return o};
function shapeOf(pts){const s=new T.Shape();s.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++)s.lineTo(pts[i][0],pts[i][1]);s.closePath();return s}

function build(car,cfg){
  cfg=cfg||{};const P=LD.profile(car),L=car.L,W=car.W,H=car.H,h=L/2,g=new T.Group();
  const matte=cfg.finish==='matte',paintHex=cfg.paint||car.col,metal=cfg.metal!==false;
  const paint=new T.MeshPhysicalMaterial({color:lin(paintHex),metalness:matte?.1:(metal?.32:.08),roughness:matte?.72:.34,clearcoat:matte?0:1,clearcoatRoughness:.05,envMapIntensity:.9});
  const glass=new T.MeshPhysicalMaterial({color:lin(cfg.tint==='dark'?'#030409':'#16202f'),metalness:.3,roughness:.03,clearcoat:1,envMapIntensity:1.8});
  const trim=new T.MeshStandardMaterial({color:lin('#121418'),roughness:.45,metalness:.25});
  const chrome=new T.MeshStandardMaterial({color:lin('#e3e6ec'),roughness:.12,metalness:1});
  const tire=new T.MeshStandardMaterial({color:lin('#141518'),roughness:.88,metalness:0});
  const rimM=new T.MeshStandardMaterial({color:lin(cfg.rim||'#cfd4dc'),roughness:.22,metalness:.9});
  const head=new T.MeshStandardMaterial({color:lin('#ffffff'),emissive:lin('#eaf2ff'),emissiveIntensity:2.2});
  const tailM=new T.MeshStandardMaterial({color:lin('#ff2a2a'),emissive:lin('#ff1a1a'),emissiveIntensity:1.6});
  const roofM=cfg.roof==='black'?new T.MeshPhysicalMaterial({color:lin('#0b0c10'),roughness:.25,clearcoat:1,metalness:.2}):paint;
  const eb={bevelEnabled:true,bevelSegments:4,curveSegments:4};
  const bg=new T.ExtrudeGeometry(shapeOf(P.B),Object.assign({depth:W-.12,bevelThickness:.06,bevelSize:.035},eb));bg.translate(0,0,-(W-.12)/2);
  g.add(new T.Mesh(bg,paint));
  const cg=new T.ExtrudeGeometry(shapeOf(P.C),Object.assign({depth:P.Wc-.1,bevelThickness:.05,bevelSize:.025},eb));cg.translate(0,0,-(P.Wc-.1)/2);
  g.add(new T.Mesh(cg,glass));
  g.add(box(P.wsT-P.rwT+.02,.035,P.Wc-.04,roofM,(P.wsT+P.rwT)/2,P.roof+.02,0));
  // pillars give the glass a frame
  const pil=(x0,y0,x1,y1)=>{for(const s of[-1,1]){const len=Math.hypot(x1-x0,y1-y0),m=new T.Mesh(new T.BoxGeometry(len,.07,.03),cfg.roof==='black'?roofM:paint);m.position.set((x0+x1)/2,(y0+y1)/2,s*(P.Wc/2+.012));m.rotation.z=Math.atan2(y1-y0,x1-x0);g.add(m)}};
  pil(P.wsB,P.belt,P.wsT,P.roof);pil(P.rwB,P.belt,P.rwT,P.roof);
  if(car.k!=='roadster'&&car.k!=='fastback'){const bx=P.wsB-(P.wsB-P.rwB)*.42;pil(bx,P.belt,bx+.04,P.roof)}
  const ev=car.f==='ev',sides=[-1,1];
  for(const s of sides){
    g.add(box(.06,.075,W*.22,head,h+.03,P.nose-.1,s*W*.3));
    g.add(box(.06,.07,W*.22,tailM,-h-.03,(KD(car).tail?P.tail:P.belt)-.13,s*W*.31));
    const mir=box(.12,.08,.16,paint,P.wsB-.06,P.belt+.1,s*(W/2+.06));g.add(mir);
    g.add(box(.14,.025,.02,chrome,P.wsB-.45,P.belt-.1,s*(W/2+.012)));
    if(P.wsB-P.rwB>1.4)g.add(box(.14,.025,.02,chrome,(P.wsB+P.rwB)/2-.25,P.belt-.1,s*(W/2+.012)));
    g.add(box(P.fx-P.rx-2*(P.wr+.07)-.05,.08,.03,trim,(P.fx+P.rx)/2,P.gc+.06,s*(W/2+.004)));
  }
  if(ev)g.add(box(.04,.022,W*.78,head,h+.04,P.nose-.03,0));
  else g.add(box(.05,Math.max(.12,(P.nose-P.gc)*.32),W*.34,trim,h+.02,P.nose-.22,0));
  if(car.k==='fastback'||car.k==='sedan'||ev)g.add(box(.04,.02,W*.8,tailM,-h-.035,(KD(car).tail?P.tail:P.belt)-.06,0));
  const ptxt=cfg.plate||'LANDED',yel=cfg.dest==='GB';
  const pf=new T.Mesh(new T.PlaneGeometry(.52,.12),new T.MeshBasicMaterial({map:plateTex(ptxt,false)}));pf.position.set(h+.042,P.gc+(P.nose-P.gc)*.28,0);pf.rotation.y=Math.PI/2;g.add(pf);
  const pr=new T.Mesh(new T.PlaneGeometry(.52,.12),new T.MeshBasicMaterial({map:plateTex(ptxt,yel)}));pr.position.set(-h-.042,P.gc+(P.belt-P.gc)*.42,0);pr.rotation.y=-Math.PI/2;g.add(pr);
  if(car.k==='pickup'){const bl=P.rwB-(-h+.18);const bed=new T.Mesh(new T.PlaneGeometry(bl,W-.26),trim);bed.rotation.x=-Math.PI/2;bed.position.set((P.rwB+(-h+.18))/2-.04,P.belt+.002,0);g.add(bed)}
  // wheels
  const wheels=[];
  for(const x of[P.fx,P.rx])for(const s of sides){
    const wg=new T.Group(),sp=new T.Group();wg.position.set(x,P.wr,s*(W/2-.13));wg.add(sp);
    const tg=new T.CylinderGeometry(P.wr,P.wr,.26,40,1);tg.rotateX(Math.PI/2);sp.add(new T.Mesh(tg,tire));
    const rr=P.wr*.66,face=s*.132;
    const dg=new T.CylinderGeometry(rr,rr,.265,40);dg.rotateX(Math.PI/2);
    const style=cfg.wheel||'sport';
    sp.add(new T.Mesh(dg,style==='sport'?trim:rimM));
    const lip=new T.Mesh(new T.TorusGeometry(rr,.016,8,40),rimM);lip.position.z=face;sp.add(lip);
    if(style==='sport'){for(let i=0;i<5;i++){const a=i*Math.PI*2/5,m=box(rr*.95,.07,.03,rimM,Math.cos(a)*rr*.48,Math.sin(a)*rr*.48,face);m.rotation.z=a;sp.add(m)}
      const cal=box(.14,.09,.05,new T.MeshStandardMaterial({color:lin('#e01b24'),roughness:.4}),-rr*.55,rr*.4,s*.09);wg.add(cal)}
    else if(style==='aero'){for(let i=0;i<5;i++){const a=i*Math.PI*2/5+.3,c=new T.Mesh(new T.CylinderGeometry(rr*.17,rr*.17,.02,16),trim);c.rotation.x=Math.PI/2;c.position.set(Math.cos(a)*rr*.6,Math.sin(a)*rr*.6,face+s*.004);sp.add(c)}}
    else{for(let i=0;i<8;i++){const a=i*Math.PI/4,m=box(rr*.5,.09,.035,trim,Math.cos(a)*rr*.55,Math.sin(a)*rr*.55,face+s*.004);m.rotation.z=a;sp.add(m)}
      for(let i=0;i<12;i++){const a=i*Math.PI/6,b=new T.Mesh(new T.CylinderGeometry(.012,.012,.02,6),chrome);b.rotation.x=Math.PI/2;b.position.set(Math.cos(a)*rr*.9,Math.sin(a)*rr*.9,face+s*.01);sp.add(b)}}
    const hub=new T.Mesh(new T.CylinderGeometry(rr*.18,rr*.18,.02,20),chrome);hub.rotation.x=Math.PI/2;hub.position.z=face+s*.012;sp.add(hub);
    g.add(wg);wheels.push(sp);
  }
  // extras
  if(cfg.rack){const y=P.roof+.1,len=(P.wsT-P.rwT)*.85,cx=(P.wsT+P.rwT)/2;for(const s of sides){g.add(box(len,.035,.04,trim,cx,y,s*P.Wc*.4));g.add(box(.05,.07,.05,trim,cx+len*.42,y-.04,s*P.Wc*.4));g.add(box(.05,.07,.05,trim,cx-len*.42,y-.04,s*P.Wc*.4))}
    for(let i=-1;i<=1;i++)g.add(box(.045,.03,P.Wc*.9,trim,cx+i*len*.33,y+.03,0))}
  if(cfg.steps)for(const s of sides)g.add(box(P.fx-P.rx-2*(P.wr+.07)-.1,.04,.16,chrome,(P.fx+P.rx)/2,P.gc-.06,s*(W/2+.05)));
  if(cfg.spoiler){if(KD(car).tail){const y=P.tail+.17;g.add(box(.26,.025,W*.86,cfg.roof==='black'?roofM:trim,-h+.26,y,0));for(const s of sides)g.add(box(.05,.16,.04,trim,-h+.28,y-.09,s*W*.3))}
    else{const m=box(.3,.035,P.Wc*.92,roofM,P.rwT-.08,P.roof+.005,0);m.rotation.z=-.12;g.add(m)}}
  if(cfg.bar){g.add(box(.09,.08,P.Wc*.82,trim,P.wsT-.06,P.roof+.1,0));g.add(box(.02,.05,P.Wc*.78,new T.MeshStandardMaterial({color:lin('#fff4d6'),emissive:lin('#ffe2a1'),emissiveIntensity:2.5}),P.wsT-.01,P.roof+.1,0))}
  if(cfg.glow){const gm=new T.Mesh(new T.PlaneGeometry(L*1.25,W*1.9),new T.MeshBasicMaterial({map:radial([[0,cfg.glow],[.5,cfg.glow+'66'],[1,cfg.glow+'00']]),transparent:true,depthWrite:false,blending:T.AdditiveBlending}));gm.rotation.x=-Math.PI/2;gm.position.y=.012;g.add(gm);
    for(const s of sides)g.add(box(P.fx-P.rx,.02,.03,new T.MeshStandardMaterial({color:lin(cfg.glow),emissive:lin(cfg.glow),emissiveIntensity:3}),(P.fx+P.rx)/2,P.gc-.02,s*(W/2-.1)))}
  // contact shadow
  const sh=new T.Mesh(new T.PlaneGeometry(L*1.3,W*1.7),new T.MeshBasicMaterial({map:SHADOW(),transparent:true,depthWrite:false}));sh.rotation.x=-Math.PI/2;sh.position.y=.004;g.add(sh);
  g.userData.wheels=wheels;return g;
}
function KD(car){return LD.KIND[car.k]}
let _sh=null;const SHADOW=()=>_sh||(_sh=radial([[0,'rgba(0,0,0,.55)'],[.45,'rgba(0,0,0,.28)'],[1,'rgba(0,0,0,0)']]));

function lights(scene){
  scene.add(new T.HemisphereLight(0xbfd4ff,0x10061a,.35));
  const k=new T.DirectionalLight(0xffffff,1.35);k.position.set(4,8,5);scene.add(k);
  const r=new T.DirectionalLight(0x00e5ff,1.6);r.position.set(-6,3,-5);scene.add(r);
  const m=new T.DirectionalLight(0xff2e88,1.3);m.position.set(6,2,-6);scene.add(m);
}
function setupRenderer(r){r.outputEncoding=T.sRGBEncoding;r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1;r.setClearColor(0,0)}

/* Thumbnails: one off-screen renderer draws every car once */
function thumbs(cars,done){
  const W=720,H=420,cv=document.createElement('canvas');cv.width=W;cv.height=H;
  let r;try{r=new T.WebGLRenderer({canvas:cv,antialias:true,alpha:true,preserveDrawingBuffer:true})}catch(e){return}
  setupRenderer(r);r.setSize(W,H,false);
  const sc=new T.Scene();sc.environment=envFor(r);lights(sc);
  const cam=new T.PerspectiveCamera(26,W/H,.1,100);
  let i=0;const step=()=>{
    if(i>=cars.length){r.dispose();r.forceContextLoss&&r.forceContextLoss();return}
    const c=cars[i++],g=build(c,{});g.rotation.y=-.62;sc.add(g);
    const d=c.L*1.7;cam.position.set(Math.sin(.35)*d,c.H*.95+.6,Math.cos(.35)*d);cam.lookAt(0,c.H*.42,0);
    r.render(sc,cam);done(c.id,cv.toDataURL('image/png'));sc.remove(g);
    setTimeout(step,16);
  };step();
}

/* Showroom viewer: scroll position drives a turntable spin, camera height and distance */
function Viewer(canvas,svg){
  const r=new T.WebGLRenderer({canvas,antialias:true,alpha:true});setupRenderer(r);r.setPixelRatio(Math.min(2,devicePixelRatio||1));
  const sc=new T.Scene();sc.environment=envFor(r);lights(sc);
  const cam=new T.PerspectiveCamera(30,1,.1,200);
  const table=new T.Group();sc.add(table);
  const floor=new T.Mesh(new T.CircleGeometry(14,64),new T.MeshBasicMaterial({map:radial([[0,'rgba(0,229,255,.35)'],[.3,'rgba(0,229,255,.12)'],[.6,'rgba(168,85,255,.06)'],[1,'rgba(0,0,0,0)']],512),transparent:true,depthWrite:false}));floor.rotation.x=-Math.PI/2;sc.add(floor);
  const disc=new T.Mesh(new T.CylinderGeometry(3.4,3.5,.06,96),new T.MeshPhysicalMaterial({color:lin('#07080f'),roughness:.3,metalness:.4,clearcoat:.8,clearcoatRoughness:.15,envMapIntensity:.3}));disc.position.y=-.03;table.add(disc);
  const ring=new T.Mesh(new T.TorusGeometry(3.45,.012,8,160),new T.MeshStandardMaterial({color:lin('#00e5ff'),emissive:lin('#00e5ff'),emissiveIntensity:2.5}));ring.rotation.x=Math.PI/2;ring.position.y=.002;table.add(ring);
  const ring2=new T.Mesh(new T.TorusGeometry(2.9,.008,8,160),new T.MeshStandardMaterial({color:lin('#ff2e88'),emissive:lin('#ff2e88'),emissiveIntensity:2.5}));ring2.rotation.x=Math.PI/2;ring2.position.y=.003;table.add(ring2);
  let car=null,model=null,p=0,ps=0,drag=0,dv=0,intro=0,lastP=0,w=1,h=1,offX=0,offY=0,run=false,t0=0;
  const K=[[0,1.3,13],[.125,1.08,5],[.375,1.2,12],[.6,1.15,58],[.85,1.35,16],[1,1.3,13]];
  const kf=(x,j)=>{for(let i=1;i<K.length;i++)if(x<=K[i][0]){const a=K[i-1],b=K[i],t=(x-a[0])/(b[0]-a[0]),s=t*t*(3-2*t);return a[j]+(b[j]-a[j])*s}return K[K.length-1][j]};
  this.set=(c,cfg,fresh)=>{if(model)table.remove(model);car=c;model=build(c,cfg);table.add(model);if(fresh){intro=1;t0=performance.now()}disc.scale.setScalar(Math.max(.75,c.L/4.9))};
  this.progress=v=>{p=Math.max(0,Math.min(1,v))};
  this.size=(W,H,ox,oy)=>{w=W;h=H;offX=ox||0;offY=oy||0;r.setSize(W,H,false);cam.aspect=W/H;cam.updateProjectionMatrix();if(offX||offY)cam.setViewOffset(W,H,offX,offY,W,H);else cam.clearViewOffset()};
  this.nudge=dx=>{dv+=dx};
  this.start=()=>{if(run)return;run=true;loop()};this.stop=()=>{run=false};
  const v3=new T.Vector3(),pr=(x,y,z)=>{v3.set(x,y,z);model.localToWorld(v3);v3.project(cam);return[(v3.x+1)/2*w,(1-v3.y)/2*h]};
  function dims(th,el){
    if(!car||!svg)return;const c=Math.cos(th),s=Math.sin(th),side=c>0?1:-1,low=el<25;
    const a1=low?Math.max(0,(Math.abs(c)-.86)/.14):0,a2=low?Math.max(0,(Math.abs(s)-.86)/.14):0,L=car.L/2,W=car.W/2,o=.35;
    let out='';
    if(a1>.01){const A=pr(-L,.02,side*(W+o)),B=pr(L,.02,side*(W+o)),C0=pr(-L-o,0,side*W),C1=pr(L+o,0,side*W),f=C1[0]>C0[0]?1:-1,C=f>0?C1:C0,D=pr(f*(L+o),car.H,side*W);
      out+=ln(A,B,car.L.toFixed(2)+' m long',a1)+ln(C,D,car.H.toFixed(2)+' m tall',a1)}
    if(a2>.01){const e=s<0?1:-1,A=pr(e*(L+o),.02,-W),B=pr(e*(L+o),.02,W);out+=ln(A,B,car.W.toFixed(2)+' m wide',a2)}
    svg.innerHTML=out;
  }
  function ln(A,B,t,a){const mx=(A[0]+B[0])/2,my=(A[1]+B[1])/2,ang=Math.atan2(B[1]-A[1],B[0]-A[0]),nx=-Math.sin(ang)*7,ny=Math.cos(ang)*7;
    return '<g opacity="'+a.toFixed(2)+'"><line x1="'+A[0]+'" y1="'+A[1]+'" x2="'+B[0]+'" y2="'+B[1]+'" class="dl"/><line x1="'+(A[0]-nx)+'" y1="'+(A[1]-ny)+'" x2="'+(A[0]+nx)+'" y2="'+(A[1]+ny)+'" class="dl"/><line x1="'+(B[0]-nx)+'" y1="'+(B[1]-ny)+'" x2="'+(B[0]+nx)+'" y2="'+(B[1]+ny)+'" class="dl"/><text x="'+mx+'" y="'+(my-12)+'" text-anchor="middle" class="dt">'+t+'</text></g>'}
  function loop(){
    if(!run)return;requestAnimationFrame(loop);if(!car)return;
    ps+=(p-ps)*.12;drag+=dv;dv*=.92;
    const th=-Math.PI/4+ps*Math.PI*2+drag;table.rotation.y=th;
    const spin=(ps-lastP)*40+dv*3;lastP=ps;
    let ix=0;if(intro>0){const t=Math.min(1,(performance.now()-t0)/1300),e=1-Math.pow(1-t,3);ix=(1-e)*-car.L*2.6;intro=t<1?1:0;model.userData.wheels.forEach(wh=>wh.rotation.z-=(1-e)*.35)}
    model.position.x=ix;model.userData.wheels.forEach(wh=>wh.rotation.z-=spin);
    const ea=Math.max(.5,Math.min(1.5,(w-2*offX)/Math.max(1,h-2*offY))),el=kf(ps,2),dist=kf(ps,1)*Math.max(car.L,3.6)*.62/(.268*ea)*(w<600?1.25:1),tgt=car.H*.45,er=el*Math.PI/180;
    cam.position.set(0,tgt+Math.sin(er)*dist,Math.cos(er)*dist);cam.lookAt(0,tgt*(1-el/140),0);
    r.render(sc,cam);dims(th,el);
  }
}
window.C3D={ok:true,build,thumbs,Viewer};
})();
