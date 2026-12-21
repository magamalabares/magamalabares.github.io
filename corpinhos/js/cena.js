/* cena.js: desenha os pontos em 3D (three r128, um ponto em X repetido) ou em 2D quando nao ha WebGL */
(function(G){'use strict';
const lin=h=>new THREE.Color(h).convertSRGBToLinear(),MARCA='#d81e20';
function tubo(pts,r,lados,seg){const c=new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(-p[0],p[1],p[2])));const g=new THREE.TubeGeometry(c,seg,r,lados,false),p=g.attributes.position,L=lados+1;
  for(let i=0;i<=seg;i++){const k=i/seg,e=Math.sqrt(Math.max(.12,1-Math.pow(Math.abs(2*k-1),6))),o=c.getPointAt(k);for(let l=0;l<L;l++){const j=i*L+l;p.setXYZ(j,o.x+(p.getX(j)-o.x)*e,o.y+(p.getY(j)-o.y)*e,o.z+(p.getZ(j)-o.z)*e)}}
  const cor=[];for(let j=0;j<p.count;j++){const s=Math.max(.42,Math.min(1.04,.7+p.getZ(j)*.95));cor.push(s,s,s)}g.setAttribute('color',new THREE.Float32BufferAttribute(cor,3));return g}
function soma(gs){const P=[],N=[],U=[],C=[],I=[];gs.forEach(g=>{const b=P.length/3;P.push(...g.attributes.position.array);N.push(...g.attributes.normal.array);U.push(...g.attributes.uv.array);C.push(...g.attributes.color.array);I.push(...Array.from(g.index.array,i=>i+b))});const g=new THREE.BufferGeometry();[['position',P,3],['normal',N,3],['uv',U,2],['color',C,3]].forEach(([n,a,k])=>g.setAttribute(n,new THREE.Float32BufferAttribute(a,k)));g.setIndex(I);return g}
/* ponto em X: perna grossa por cima na diagonal, a outra aparece um pedaco; alca em cima */
function ponto(lados,seg){return soma([
  tubo([[.36,.0,-.14],[.27,.2,.1],[.03,.46,.17],[-.23,.72,.12],[-.36,.93,-.12]],.225,lados,seg),
  tubo([[-.36,.0,-.14],[-.26,.18,.13],[-.01,.46,.27],[.25,.73,.17],[.37,.95,-.1]],.245,lados,seg),
  tubo([[-.6,.93,-.2],[-.25,1.0,-.06],[.2,1.0,-.06],[.55,.95,-.18]],.17,lados,Math.max(3,seg-2))])}
/* aumento: os 2 pontos saem do mesmo furo e abrem em leque (cada um desenha a sua metade do V) */
function leque(lados,seg,s){const k=x=>x*s;return soma([
  tubo([[k(.02),-.06,-.1],[k(-.06),.2,.1],[k(-.1),.5,.2],[k(.02),.8,.16],[k(.16),1,-.05]],.25,lados,seg),
  tubo([[k(.1),-.04,-.12],[k(.2),.24,.08],[k(.28),.52,.14],[k(.22),.8,.08],[k(-.06),.98,-.08]],.22,lados,seg),
  tubo([[-.5,.93,-.12],[-.22,1.02,.05],[.2,1.04,.06],[.5,.98,-.08]],.19,lados,Math.max(3,seg-2))])}
/* diminuicao: uma perna em cada ponto de baixo, as duas fecham em cima (V de ponta-cabeca) */
function fecho(lados,seg){return soma([
  tubo([[.5,-.02,-.1],[.42,.2,.14],[.26,.5,.2],[.08,.8,.14],[-.06,1,-.06]],.31,lados,seg),
  tubo([[-.5,-.02,-.1],[-.42,.2,.18],[-.24,.5,.27],[-.05,.82,.22],[.14,1.01,-.03]],.33,lados,seg),
  tubo([[-.5,.95,-.12],[-.2,1.05,.08],[.18,1.06,.08],[.5,.98,-.08]],.21,lados,Math.max(3,seg-2))])}
function torcido(){const c=document.createElement('canvas');c.width=64;c.height=64;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,64,64);for(let i=-2;i<6;i++){const x=i*21.33;const d=g.createLinearGradient(x,0,x+10,5);d.addColorStop(0,'rgba(60,30,30,0)');d.addColorStop(.5,'rgba(110,60,40,.4)');d.addColorStop(1,'rgba(60,30,30,0)');g.fillStyle=d;g.beginPath();g.moveTo(x,0);g.lineTo(x+10,0);g.lineTo(x+52,64);g.lineTo(x+42,64);g.fill()}const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(2,1);t.encoding=THREE.sRGBEncoding;return t}

function Cena3(cv){
  let re=null;for(const o of[{antialias:true},{antialias:false}]){try{const at={alpha:true,antialias:o.antialias,depth:true,stencil:false,preserveDrawingBuffer:!!G.TESTE},gl=cv.getContext('webgl2',at)||cv.getContext('webgl',at);if(!gl||gl.isContextLost())continue;re=new THREE.WebGLRenderer({canvas:cv,context:gl,alpha:true,antialias:o.antialias});break}catch(e){}}
  if(!re)throw Error('sem WebGL');
  const fino=Math.min(innerWidth,innerHeight)<600;re.outputEncoding=THREE.sRGBEncoding;re.shadowMap.enabled=true;re.shadowMap.type=THREE.PCFSoftShadowMap;re.setPixelRatio(Math.min(2,devicePixelRatio||1));
  const ce=new THREE.Scene(),ca=new THREE.PerspectiveCamera(22,1,1,900);ce.add(new THREE.HemisphereLight(0xffffff,0xf3cfd6,.8));const luz=new THREE.DirectionalLight(0xfff4ea,.5);luz.castShadow=true;luz.shadow.mapSize.set(1024,1024);luz.shadow.radius=5;luz.shadow.normalBias=.35;ce.add(luz,luz.target);
  const ld=fino?5:7,sg=fino?6:9,geos={pb:ponto(ld,sg),aumE:leque(ld,sg,1),aumD:leque(ld,sg,-1),dim:fecho(ld,sg)},tipo=q=>q.op==='aum'?(q.j<0?'aumE':'aumD'):q.op==='dim'?'dim':'pb',mat=new THREE.MeshStandardMaterial({roughness:.95,vertexColors:true,map:torcido()}),matF=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide});
  const olho=new THREE.MeshStandardMaterial({color:0x050304,roughness:.12}),brilho=new THREE.MeshBasicMaterial({color:0xffffff}),bola=new THREE.SphereGeometry(1,24,18),fio=new THREE.MeshStandardMaterial({color:lin('#8a5a48'),roughness:1}),linha=new THREE.MeshStandardMaterial({color:lin('#2a1a1c'),roughness:1}),branco=new THREE.MeshStandardMaterial({color:lin('#fffdfb'),roughness:.9}),nariz=new THREE.MeshStandardMaterial({color:lin('#ee9f96'),roughness:1}),RUB=lin('#f58f98'),AUM=lin('#1f9a68'),DIM=lin('#7a4be0');
  const sc=document.createElement('canvas');sc.width=sc.height=128;{const g=sc.getContext('2d'),d=g.createRadialGradient(64,64,4,64,64,64);d.addColorStop(0,'rgba(74,50,32,.34)');d.addColorStop(.55,'rgba(74,50,32,.13)');d.addColorStop(1,'rgba(74,50,32,0)');g.fillStyle=d;g.fillRect(0,0,128,128)}
  const matS=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(sc),transparent:true,depthWrite:false});
  const M4=new THREE.Matrix4(),T0=new THREE.Color();
  function boneco(J,lugar,cores,mmPonto,mmOlho,rosto){rosto=rosto||{};const g=new THREE.Group();g.position.set(lugar.x,lugar.y,0);g.scale.setScalar(lugar.e);const ps=J.pts.filter(q=>q.op!=='corr'),conta={},ims={},onde=ps.map(q=>{const t=tipo(q);conta[t]=(conta[t]||0)+1;return[t,conta[t]-1]});for(const t in conta){const m=ims[t]=new THREE.InstancedMesh(geos[t],mat,conta[t]);m.frustumCulled=false;m.castShadow=m.receiveShadow=true;g.add(m)}
    ps.forEach((q,i)=>{const y=[0,1,2].map(d=>q.p[d]-q.b[d]),w=(q.op==='dim'&&q.vao?Math.max(.9,Math.min(1.5,Math.hypot(...q.vao))):Math.max(.62,q.w))*1.08,l=Math.hypot(...y)||1,z=Math.min(1.1,.75+.3*l);M4.set(-q.t[0]*w,y[0],q.n[0]*z,q.b[0],-q.t[1]*w,y[1],q.n[1]*z,q.b[1],-q.t[2]*w,y[2],q.n[2]*z,q.b[2],0,0,0,1);ims[onde[i][0]].setMatrixAt(onde[i][1],M4)});
    /* forro por tras da trama */
    const fp=[],fc=[];J.faces.forEach(f=>f.forEach(i=>{const q=J.pts[i],k=lin(cores[q.cor][1]);fp.push(q.p[0]-q.n[0]*.22,q.p[1]-q.n[1]*.22,q.p[2]-q.n[2]*.22);fc.push(k.r*.62,k.g*.53,k.b*.5)}));const fg=new THREE.BufferGeometry();fg.setAttribute('position',new THREE.Float32BufferAttribute(fp,3));fg.setAttribute('color',new THREE.Float32BufferAttribute(fc,3));const fm=new THREE.Mesh(fg,matF);g.add(fm);
    const r=mmOlho/2/mmPonto,Vt=a=>new THREE.Vector3(...a);
    const risco=(ps,e,m)=>{const t=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ps),12,e,6),m);g.add(t)};
    J.ex.olhos.forEach((o,i)=>{const s=i?1:-1,n=Vt(o.n).normalize(),up=new THREE.Vector3(0,1,0).addScaledVector(n,-n.y).normalize(),la=new THREE.Vector3().crossVectors(up,n).multiplyScalar(s),c=Vt(o.p).addScaledVector(n,.42),em=(x,y,z)=>c.clone().addScaledVector(la,x*r).addScaledVector(up,y*r).addScaledVector(n,z*r);
      const O=new THREE.Group();O.position.copy(c);O.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(la.clone().multiplyScalar(s),up,n));g.add(O);
      const b=(x,y,z,a,h,p,m)=>{const q=new THREE.Mesh(bola,m);q.position.set(x*r,y*r,z*r);q.scale.set(a*r,h*r,p*r);O.add(q);return q};
      if(rosto.branco!==false)b(-0,-.14,-.02,1.12,1.1,.3,branco);b(0,0,.1,1,1,.62,olho);b(-.32,.36,.62,.25,.27,.1,brilho);b(.3,-.34,.62,.11,.11,.06,brilho);
      if(rosto.cilios!==false){[[24,1.5],[47,1.62],[70,1.55]].forEach(([a,l])=>{const t=a*Math.PI/180,x=Math.sin(t),y=Math.cos(t);risco([em(x*.92,y*.92,.12),em(x*1.22,y*1.2+.02,.2),em(x*l,y*l*.98+.2,.16)],r*.045+.03,linha)})}});
    if(rosto.sobr!==false&&J.ex.sobr)J.ex.sobr.forEach(l=>risco(l.map(o=>Vt(o.p).addScaledVector(Vt(o.n),.62)),rosto.reta?r*.08+.08:r*.05+.05,fio));
    if(J.ex.nariz){const o=J.ex.nariz,m=new THREE.Mesh(bola,rosto.reta?new THREE.MeshStandardMaterial({color:lin('#dca488'),roughness:1}):nariz);m.position.set(...o.p.map((v,d)=>v+o.n[d]*.3));m.scale.set(1.05,.62,.5);m.castShadow=true;g.add(m)}
    /* blush: puxa os pontos claros para o rosa, so na tela */
    const cora=ps.map(q=>{if(rosto.blush===false||!J.ex.boch||(q.pc!=='cabeca'&&q.pc!=='corpo'))return 0;let v=0;J.ex.boch.forEach(b=>{const d=Math.hypot(...q.p.map((x,k)=>x-b.p[k]));v=Math.max(v,.58*Math.exp(-d*d/(2*(1.1+r*.62)**2)))});return v});
    const s=new THREE.Mesh(new THREE.PlaneGeometry(1,1),matS);s.rotation.x=-Math.PI/2;s.position.y=J.med.mi-.35;s.scale.set(J.med.larg*1.25,13,1);g.add(s);ce.add(g);
    const b={g,ps,J,lugar,gira(a){g.rotation.y=a},anat:!!rosto.anat,pinta(sel){const m={};cores.forEach((c,i)=>m[i]=[lin(c[1]),lin(c[1]).lerp(lin(MARCA),.62)]);ps.forEach((q,i)=>{const k=m[q.cor]||m[0],s=sel&&sel(q);const an=b.anat&&(q.op==='aum'?AUM:q.op==='dim'?DIM:null);ims[onde[i][0]].setColorAt(onde[i][1],an?T0.copy(an).lerp(s?k[1]:k[0],.12):s?k[1]:cora[i]>.02?T0.copy(k[0]).lerp(RUB,cora[i]*Math.min(1,k[0].g*1.3)):k[0])});for(const t in ims)ims[t].instanceColor.needsUpdate=true},
      fora(){ce.remove(g);for(const t in ims)ims[t].dispose();fg.dispose();s.geometry.dispose()}};b.pinta();return b}
  function tam(){const w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;re.setSize(w,h,false);ca.aspect=w/h;ca.updateProjectionMatrix()}
  function ver(v){tam();const c=Math.cos(v.rx);ca.position.set(v.o[0]+v.d*Math.sin(v.ry)*c,v.o[1]+v.d*Math.sin(v.rx),v.o[2]+v.d*Math.cos(v.ry)*c);ca.lookAt(...v.o);{const h=v.alt||40,o=v.o;luz.position.set(o[0]+h*Math.sin(v.ry-.6),o[1]+h*1.15,o[2]+h*Math.cos(v.ry-.6));luz.target.position.set(...o);const c=luz.shadow.camera,e=h*.75;if(c.right!==e){c.left=c.bottom=-e;c.right=c.top=e;c.near=1;c.far=h*4;c.updateProjectionMatrix()}}re.render(ce,ca)}
  const T=new THREE.Vector3();return{tipo:'3d',boneco,ver,tela(p){T.set(...p).project(ca);return[(T.x+1)/2*cv.clientWidth,(1-T.y)/2*cv.clientHeight]},perto:q=>{const d=[ca.position.x-q[0],ca.position.y-q[1],ca.position.z-q[2]];return d}}}

/* plano B: o mesmo boneco em desenho 2D, para navegador sem WebGL */
function Cena2(cv){const g=cv.getContext('2d'),L=[];let vv={rx:0,ry:0,d:100,o:[0,0,0]};const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
  const proj=p=>{const x=p[0]-vv.o[0],y=p[1]-vv.o[1],z=p[2]-vv.o[2],c=Math.cos(vv.ry),s=Math.sin(vv.ry),a=x*c-z*s,b=x*s+z*c,e=Math.cos(vv.rx),f=Math.sin(vv.rx),u=y*e-b*f,w=y*f+b*e,k=cv.clientHeight/(2*Math.tan(11*Math.PI/180))/(vv.d-w);return[cv.clientWidth/2+a*k,cv.clientHeight/2-u*k,w,k]};
  const olha=()=>[vv.o[0]+vv.d*Math.sin(vv.ry)*Math.cos(vv.rx),vv.o[1]+vv.d*Math.sin(vv.rx),vv.o[2]+vv.d*Math.cos(vv.ry)*Math.cos(vv.rx)];
  function boneco(J,lugar,cores,mp,mo,rosto){let co=1,si=0;const m=v=>[(v[0]*co+v[2]*si)*lugar.e+lugar.x,v[1]*lugar.e+lugar.y,(v[2]*co-v[0]*si)*lugar.e],gn=n=>[n[0]*co+n[2]*si,n[1],n[2]*co-n[0]*si];const b={gn,gira(a){co=Math.cos(a);si=Math.sin(a)},anat:!!(rosto&&rosto.anat),J,lugar,ps:J.pts.filter(q=>q.op!=='corr'),sel:null,pinta(s){b.sel=s},fora(){L.splice(L.indexOf(b),1)},m,cores,r:mo/2/mp*lugar.e};L.push(b);return b}
  function ver(v){vv=v;const dp=Math.min(2,devicePixelRatio||1),W=cv.clientWidth,H=cv.clientHeight;cv.width=W*dp;cv.height=H*dp;g.setTransform(dp,0,0,dp,0,0);g.lineCap='round';const D=[],cam=olha(),lz=[Math.sin(v.ry-.7)*.6,.62,Math.cos(v.ry-.7)*.6];
    L.forEach(b=>{b.ps.forEach(q=>{const p=b.m(q.p),N=b.gn(q.n),f=(cam[0]-p[0])*N[0]+(cam[1]-p[1])*N[1]+(cam[2]-p[2])*N[2];if(f<-8&&q.pc!=='orelha')return;const a=proj(b.m(q.b)),c=proj(p);D.push([c[2],a,c,q,b])});
      /* forro por tras dos pontos, como no 3D: tapa os vaos do peito do pe e dos ombros */
      b.J.faces.forEach(f=>{const q=f.map(i=>b.J.pts[i]),p=b.m(q[0].p),N=b.gn(q[0].n);if((cam[0]-p[0])*N[0]+(cam[1]-p[1])*N[1]+(cam[2]-p[2])*N[2]<0)return;const T=q.map(o=>proj(b.m(o.p.map((v,d)=>v-o.n[d]*.22))));D.push([(T[0][2]+T[1][2]+T[2][2])/3-.6,T,'forro',q[0],b])});
      b.J.ex.olhos.forEach(o=>{const op=b.m(o.p),on=b.gn(o.n),f=(cam[2]-op[2])*on[2]+(cam[0]-op[0])*on[0];if(f>0){const p=proj(b.m(o.p));D.push([p[2]+1.5,p,null,null,b])}})});
    D.sort((a,b)=>a[0]-b[0]);D.forEach(([,a,c,q,b])=>{if(c==='forro'){g.fillStyle='rgb('+rgb(b.cores[q.cor][1]).map(v=>v*.66|0)+')';g.beginPath();a.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.closePath();g.fill();return}if(!c){g.fillStyle='#0b0708';g.beginPath();g.arc(a[0],a[1],b.r*a[3],0,7);g.fill();g.fillStyle='#fff';g.beginPath();g.arc(a[0]-b.r*a[3]*.3,a[1]-b.r*a[3]*.35,b.r*a[3]*.2,0,7);g.fill();return}
      let k=rgb(b.anat&&q.op==='aum'?'#1f9a68':b.anat&&q.op==='dim'?'#7a4be0':b.cores[q.cor][1]);if(b.sel&&b.sel(q))k=k.map((v,i)=>v*.4+[216,30,32][i]*.6);const s=.8+.24*Math.max(0,(b.gn(q.n)[0]*lz[0]+q.n[1]*lz[1]+b.gn(q.n)[2]*lz[2])),w=.44*a[3]*b.lugar.e,tx=proj(b.m([0,1,2].map(d=>q.p[d]+q.t[d]*.3))),la=q.op==='dim'&&q.vao?Math.max(1,Math.min(1.7,Math.hypot(...q.vao))):1,dx=(tx[0]-c[0])*la,dy=(tx[1]-c[1])*la;
      [[1,.62],[.74,1],].forEach(([e,z],i)=>{g.strokeStyle='rgb('+k.map(v=>Math.min(255,v*s*(i?1:.8))|0)+')';g.lineWidth=w*2*(i?.72:1);g.beginPath();g.moveTo(a[0]+dx*.7,a[1]+dy*.7);g.lineTo(c[0]-dx*.7,c[1]-dy*.7);g.stroke();g.beginPath();g.moveTo(a[0]-dx*.7,a[1]-dy*.7);g.lineTo(c[0]+dx*.7,c[1]+dy*.7);g.stroke()})})}
  return{tipo:'2d',boneco,ver,tela:p=>proj(p).slice(0,2),perto:q=>olha().map((v,d)=>v-q[d])}}
G.Cena=function(cv,simples){if(simples||typeof THREE==='undefined')return Cena2(cv);return Cena3(cv)};
G.CenaSimples=Cena2})(window);
