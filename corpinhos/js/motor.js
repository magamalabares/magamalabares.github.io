/* motor.js: receita escrita -> conta conferida -> pontos -> forma com enchimento. Sem DOM. */
(function(G){'use strict';
const TAU=Math.PI*2,H=1.02;
const OPS={pb:[1,1],aum:[1,2],dim:[2,1]};
const APEL={pb:'pb',pbs:'pb',aum:'aum',aums:'aum',aumento:'aum',aumentos:'aum',dim:'dim',dims:'dim','diminuição':'dim','diminuições':'dim',diminuicao:'dim'};
const MUDO=new Set(['no','na','nas','am','em','blo','e','de','cada','ponto','pontos']);

/* "(4 pb, 1 dim) × 6, 2 pb" -> lista de operacoes. Joga erro em portugues. */
function ler(txt){
  let s=String(txt).toLowerCase().replace(/[×*]/g,'x').replace(/(\d)\s*x\b/g,'$1 x').trim();
  const tk=s.match(/\(|\)|\d+|[a-zà-ú]+|[^\s\w]/g)||[];let i=0;const blo=/\bblo\b/.test(s);
  function lista(dentro){
    const o=[];let n=null;
    while(i<tk.length){const k=tk[i++];
      if(k==='('){const g=lista(true);let v=1;
        if(g.so!=null)continue; /* "(24)" e so o total */
        if(tk[i]==='x'&&/^\d+$/.test(tk[i+1])){v=+tk[i+1];i+=2}
        else if(/^\d+$/.test(tk[i])&&tk[i+1]==='x'){v=+tk[i];i+=2}
        if(v>200)throw Error('há mais de 200 repetições');
        for(let z=0;z<v;z++)o.push(...g.o);n=null;continue}
      if(k===')'){if(!dentro)throw Error('há um parêntese ) sem abertura');return{o,so:!o.length&&n!=null?n:null}}
      if(/^\d+$/.test(k)){if(n!=null)throw Error('falta o tipo de ponto depois de '+n);n=+k;continue}
      if(k===','||k===';'||k==='.'||k==='+'){if(n!=null)throw Error('falta o tipo de ponto depois de '+n);continue}
      if(APEL[k]){const v=n==null?1:n;if(v>300)throw Error('há mais de 300 pontos em um único número');for(let z=0;z<v;z++)o.push(APEL[k]);n=null;continue}
      if(MUDO.has(k))continue;
      throw Error('“'+k+'” não é um ponto válido; os aceitos são pb, aum, dim, vírgula e ( ) × N')}
    if(dentro)throw Error('falta fechar o parêntese');
    if(n!=null)throw Error('falta o tipo de ponto depois de '+n);
    return{o,so:null}}
  const r=lista(false).o;if(!r.length)throw Error('a carreira está vazia');
  let usa=0,da=0;r.forEach(k=>{usa+=OPS[k][0];da+=OPS[k][1]});return{ops:r,usa,da,blo}}

/* escreve uma carreira que sai de "tem" e chega em "quer", com as mudancas bem espalhadas */
function equilibra(tem,quer,blo){
  const pre=blo?'BLO ':'';if(quer===tem)return pre+tem+' pb';
  const sobe=quer>tem,k=Math.abs(quer-tem),g=sobe?1:2,nome=sobe?'aum':'dim';
  if(quer<1||k*g>tem)return null;
  /* reparte os pb que sobram entre os grupos, sem amontoar: cada grupo leva b ou b+1 */
  const b=Math.floor(tem/k)-g,l=tem-k*(b+g),gr=Array.from({length:k},(_,i)=>b+Math.floor((i+1)*l/k)-Math.floor(i*l/k));
  return pre+escreve(gr.flatMap(n=>[...Array(n).fill('pb'),nome]))}
/* lista de pontos -> texto curto: "(2 pb, 1 aum) × 6" */
function escreve(ops){const corre=o=>{const r=[];o.forEach(x=>{const u=r[r.length-1];if(u&&u[1]===x)u[0]++;else r.push([1,x])});return r},fala=r=>r.map(([n,x])=>n+' '+x).join(', '),n=ops.length;
  if(corre(ops).length<2)return fala(corre(ops));
  for(let p=2;p<=n/2;p++)if(n%p===0&&ops.every((x,i)=>x===ops[i%p]))return'('+fala(corre(ops.slice(0,p)))+') × '+n/p;
  return fala(corre(ops))}
/* mesma receita com outra quantidade de pontos: mexe so nos pb das pontas; se nao der, reespalha */
function acompanha(t,tem){
  const z=ler(t),dif=tem-z.usa;if(!dif)return t;
  if(z.ops.every(o=>o==='pb'))return(z.blo?'BLO ':'')+tem+' pb';
  const m=/^((?:BLO\s+)?)(\d+)( pb, .*, )(\d+)( pb)$/i.exec(t.trim());
  if(m&&!/^\d+ pb, \(/.test(m[2]+m[3])){const a=+m[2]+Math.ceil(dif/2),b=+m[4]+Math.floor(dif/2);if(a>0&&b>0)return m[1]+a+m[3]+b+m[5]}
  if(z.ops.every(o=>o==='aum'))return(z.blo?'BLO ':'')+tem+' aum';
  const delta=z.da-z.usa;return delta?equilibra(tem,Math.max(tem+delta,Math.ceil(tem/2)),z.blo):null}

/* todas as linhas, na ordem do trabalho, com a conta de cada uma */
function confere(rec){
  const L=[];let ok=true;
  const peca=(p,n0,tem0)=>{let r=n0,tem=tem0;
    p.R.forEach((w,i)=>{const x={peca:p.id,row:w,i,de:r,ate:r+w.rep-1,tem};r+=w.rep;
      try{const z=ler(w.t);x.ops=z.ops;x.usa=z.usa;x.da=z.da;x.blo=z.blo;
        if(tem==null){x.primeira=true;if(z.ops.some(o=>o!=='pb'))x.erro='o anel mágico aceita somente pb';x.usa=x.tem=0;if(w.rep>1)x.erro='o anel mágico não pode ser repetido'}
        else if(z.usa!==tem)x.erro=z.usa>tem?`${z.usa-tem===1?'falta 1 ponto':`faltam ${z.usa-tem} pontos`}: a carreira anterior tem ${tem}, e esta usa ${z.usa}`:`${tem-z.usa===1?'sobra 1 ponto':`sobram ${tem-z.usa} pontos`}: a carreira anterior tem ${tem}, e esta usa ${z.usa}`,x.conta=true;
        else if(w.rep>1&&z.da!==z.usa)x.erro='para repetir a carreira, o total final deve ser igual ao inicial';
        tem=z.da}
      catch(e){x.erro=e.message;x.da=tem}
      if(x.erro)ok=false;L.push(x)});
    return{r,tem}};
  const por={};rec.pecas.forEach(p=>por[p.id]=p);let fim=null;
  rec.pecas.forEach(p=>{
    if(p.ini.t==='am')fim=peca(p,1,null);
    else if(p.ini.t==='corr')fim=peca(p,1,2*(p.ini.n-1));
    else{const pe=fim,n=2*pe.tem+2*p.ini.n;L.push({peca:p.id,uniao:true,row:p.ini,de:pe.r,ate:pe.r,tem:pe.tem,da:n,usa:n});fim=peca(p,pe.r+1,n)}});
  return{L,ok}}

/* ---- pontos ---- */
function Malha(){return{P:[],E:[],F:[],C:[]}}
function no(S,o){o.id=S.P.length;S.P.push(o);return o.id}
function carreira(S,x,k,base,ant,meta){/* k = repeticao; base = pontos de baixo na ordem */
  const l=[];let c=0;const r=x.de+k;
  x.ops.forEach(op=>{const n=op==='aum'?2:1,g=op==='dim'?2:1,pais=base?base.slice(c,c+g):[];c+=g;
    for(let j=0;j<n;j++){const id=no(S,Object.assign({r,li:x.row.id,cor:x.row.cor||0,op,j:n===1?0:j-.5,pais,ant,blo:x.blo},meta));if(ant!=null)S.E.push([ant,id,1,1]);ant=id;l.push(id)}});
  return l}
function roda(S,l,y,R,off,cx){l.forEach((id,i)=>{const a=TAU*(i+.5)/l.length+(off||0);S.P[id].p=[(cx||0)+Math.sin(a)*R,y,-Math.cos(a)*R]})}
const raio=n=>Math.max(.55,n/TAU);
function pecaSolta(S,p,X,meta,cx){/* pilha de carreiras comecando no anel ou na correntinha */
  let ant=null,base=null,y=0,ra=0,an=null;const an0=[];
  if(p.ini.t==='corr'){const m=p.ini.n-1,c=[];for(let i=0;i<m;i++){const id=no(S,Object.assign({r:0,op:'corr',pais:[],ant:i?c[i-1]:null,cor:p.R[0].cor||0,li:p.R[0].id},meta));S.P[id].p=[cx||0,0,(i-(m-1)/2)];if(i)S.E.push([c[i-1],id,1,1]);c.push(id)}base=[...c,...c.slice().reverse()]}
  const aneis=[];let cen=-1;
  X.forEach(x=>{for(let k=0;k<x.row.rep;k++){const l=carreira(S,x,k,base,ant,meta),R=raio(l.length);
    if(base)y+=aneis.length?Math.sqrt(Math.max(.1,H*H-(R-ra)**2)):.25;
    if(p.ini.t==='corr'&&!aneis.length){roda(S,l,y,R*.8,0,cx);l.forEach(i=>S.P[i].p[2]*=1.45)}else roda(S,l,y,R,0,cx);
    if(!base){cen=S.C.length;S.C.push(l)}ra=R;ant=l[l.length-1];base=l;aneis.push(l)}});
  if(cen>=0)S.F.push([-1-cen,aneis[0][0],aneis[0][aneis[0].length-1]]);
  return{aneis,cen,ant,y}}
function liga(S,de,cen){/* hastes, trama e pele para os pontos a partir de "de" */
  const P=S.P,prox={};P.forEach(q=>{if(q.ant!=null)prox[q.ant]=q.id});
  for(let i=de;i<P.length;i++){const q=P[i];if(q.op==='corr')continue;
    q.pais.forEach((p,z)=>S.E.push([i,p,Math.hypot(q.r===1&&P[p].op==='corr'?.8:H,q.op==='aum'?.42:q.op==='dim'?.32:0),1]));
    if(q.op==='dim'){q.fechaPais=true}
    if(q.op==='pb'&&q.pais.length===1){const a=P[q.pais[0]].ant,b=prox[q.pais[0]];[a,b].forEach(s=>{if(s!=null&&P[s].op!=='corr')S.E.push([i,s,Math.hypot(H,1),.1])})}
    if(q.op==='dim')S.F.push([i,q.pais[1],q.pais[0]]);
    const n=P[prox[i]];if(!n||n.op==='corr')continue;
    if(!n.pais.length){S.F.push([-1-cen(q),n.id,i]);continue}
    if(!q.pais.length){S.F.push([i,n.id,n.pais[0]]);continue}
    const pa=q.pais[q.pais.length-1],pb=n.pais[0];S.F.push([i,n.id,pa]);if(pb!==pa)S.F.push([n.id,pb,pa])}
  const curto=new Set();P.forEach(q=>{if(q.fechaPais)curto.add(q.pais[0]+'_'+q.pais[1])});S.E.forEach(e=>{if(curto.has(e[0]+'_'+e[1]))e[2]=.68})}
function tampa(S,l){const c=S.C.length;S.C.push(l);l.forEach((u,k)=>S.F.push([l[(k+1)%l.length],u,-1-c]));const z=S.P[l[l.length-1]];if(z.pais.length)S.F.push([z.id,l[0],z.pais[z.pais.length-1]])}

function monta(rec,L,qual){
  const S=Malha(),por={};rec.pecas.forEach(p=>por[p.id]=p);const X=id=>L.filter(x=>x.peca===id&&!x.uniao);
  if(qual!=='tronco'){const p=por[qual];let xs=X(qual);if(p.dentro){/* carreiras empurradas para dentro nao aparecem */const d=new Set(p.dentro);xs=xs.filter(x=>!d.has(x.row.id))}
    const a=pecaSolta(S,p,xs,{pc:qual});liga(S,0,()=>a.cen);const u=a.aneis[a.aneis.length-1];tampa(S,u);S.aneis={[qual]:a.aneis};
    if(p.fecha==='reta')for(let i=0;i<u.length>>1;i++)S.E.push([u[i],u[u.length-1-i],.5,1]);
    S.o={enche:p.oco?.055:.06,reto:p.oco?a.aneis:null};return S}
  const pe=por.perna,xp=X('perna'),n1=raio(xp[xp.length-1].da)+.75;
  const a=[1,-1].map(s=>pecaSolta(S,pe,xp,{pc:'perna',lado:s},s*n1));/* 1 = lado +x (1a perna), -1 = 2a perna */
  const c=por.corpo,un=L.find(x=>x.uniao),t1=a[0].aneis[a[0].aneis.length-1],t2=a[1].aneis[a[1].aneis.length-1],n=t1.length;
  const s1=Math.floor(.75*n),s2=n-s1,g=(l,s)=>l.map((_,k)=>l[(s+k)%l.length]),b1=g(t1,s1),b2=g(t2,s2);
  const nc=c.ini.n,ch=[];const y0=a[0].y;const x1=n1-raio(n),x2=-x1;
  for(let i=0;i<nc;i++){const id=no(S,{pc:'corpo',r:un.de,op:'corr',pais:[],ant:null,cor:c.ini.cor||0,li:c.ini.id});S.P[id].p=[x2+(x1-x2)*(i+1)/(nc+1),y0+.3,0];S.E.push([i?ch[i-1]:b2[n-1],id,1,1]);ch.push(id)}
  if(nc)S.E.push([ch[nc-1],b1[0],1,1]);const de=S.P.findIndex(q=>q.pc==='corpo');
  /* antes = pontos feitos na 2a perna antes de unir: a carreira comeca ali, e nao na virilha */
  const an=c.ini.antes||0,volta=[...b1,...ch.slice().reverse(),...b2,...ch],base=an?[...volta.slice(-an),...volta.slice(0,-an)]:volta;
  const ops=base.map(()=>'pb');let l=carreira(S,{de:un.de,ops,row:c.ini,blo:false},0,base,null,{pc:'corpo'});
  const off=Math.PI-TAU*(n+nc/2+an)/l.length,aneis=[l];let y=y0+H,ra=raio(l.length);
  l.forEach((id,i)=>{const q=S.P[base[i]].p;S.P[id].p=[q[0],y,q[2]]});
  const meio=l;let ant=l[l.length-1];
  X('corpo').forEach(x=>{for(let k=0;k<x.row.rep;k++){const m=carreira(S,x,k,l,ant,{pc:'corpo'}),R=raio(m.length);y+=Math.sqrt(Math.max(.1,H*H-(R-ra)**2));ra=R;roda(S,m,y,R,off);if(aneis.length<4)m.forEach(id=>{S.P[id].p[0]*=1.25;S.P[id].p[2]*=.8});l=m;ant=m[m.length-1];aneis.push(m)}});
  liga(S,0,q=>q.pc==='perna'?(q.lado===1?a[0].cen:a[1].cen):0);
  /* costuras da uniao, para o enchimento nao vazar */
  if(nc)S.F.push([meio[0],b1[0],ch[nc-1]],[b1[n-1],ch[nc-1],b1[0]],[b2[n-1],ch[0],b2[0]]);
  [t1,t2].forEach(t=>{const z=S.P[t[n-1]];S.F.push([z.id,t[0],z.pais[z.pais.length-1]])});
  tampa(S,l);if(c.fecha==='ponta')for(let i=0;i<l.length>>1;i++)S.E.push([l[i],l[(i+(l.length>>1))%l.length],.7,1]);
  S.off=off;S.aneis={corpo:aneis,perna:a[0].aneis,perna2:a[1].aneis};
  /* sola: tudo o que vem antes da carreira BLO */
  const sola=[];let ate=0;xp.some(x=>{if(x.blo){ate=x.de-1;return true}});if(!ate)ate=1;
  S.P.forEach(q=>{if(q.pc==='perna'&&q.r<=ate)sola.push(q.id)});
  S.off=off;S.o={enche:.06,sola,altPerna:a[0].y,canela:a.map(z=>{const m=z.aneis[z.aneis.length-1].length,i=z.aneis.findIndex((l,i)=>i>=ate&&l.length<=m);return z.aneis[Math.max(1,Math.min(z.aneis.length-1,i+1))]}),pes:a.map(z=>z.aneis[Math.max(0,ate-1)]),solas:[1,-1].map(s=>S.P.filter(q=>q.pc==='perna'&&q.lado===s&&q.r<=ate).map(q=>q.id)),lados:[1,-1].map(s=>S.P.filter(q=>q.pc==='perna'&&q.lado===s).map(q=>q.id)),tornoz:a.map(z=>z.aneis[z.aneis.length-1]),topo:aneis[aneis.length-1],cintura:aneis[Math.min(2,aneis.length-1)]};
  return S}

/* ---- forma: cada carreira vira um anel liso e simetrico; o tamanho sai da conta dos pontos ---- */
const mix=(a,b,k)=>a.map((v,d)=>v+(b[d]-v)*k),un=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l)},cruz=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const alisa=(a,v,pi,pf)=>{let r=a.slice();for(let k=0;k<v;k++)r=r.map((x,i)=>(i===0&&pi)||(i===a.length-1&&pf)?x:((r[i-1]??x)+2*x+(r[i+1]??x))/4);return r};
const sobe=(r0,r1)=>Math.sqrt(Math.max(.12,H*H-(r1-r0)**2));
/* onde cada ponto cai na volta: ele quer ficar em cima do pai (os 2 do aumento abrem em leque, a diminuicao
   fica no meio dos 2 pais) e, ao mesmo tempo, guardar distancia dos vizinhos. inclina = quanto a trama anda por carreira */
function angulos(P,an,off,inclina){an.forEach((l,r)=>{const n=l.length,s=TAU/n;l.forEach((id,i)=>{P[id].i=i+1;P[id].de=n});
  const segue=r>0&&P[l[0]].pais.length&&P[P[l[0]].pais[0]].f!=null&&P[P[l[0]].pais[0]].op!=='corr';
  if(!segue){l.forEach((id,i)=>P[id].f=s*(i+.5)+off);return}
  const d=l.map(id=>{const q=P[id];return q.pais.reduce((a,p)=>a+P[p].f/q.pais.length,0)+q.j*s*.9-inclina*s});let t=d.slice();const k=.7;
  for(let v=0;v<70;v++)t=t.map((x,i)=>(k*d[i]+(i?t[i-1]:t[n-1]-TAU)+s+(i<n-1?t[i+1]:t[0]+TAU)-s)/(k+2));l.forEach((id,i)=>P[id].f=t[i])})}
/* para que lado a carreira aumenta ou diminui: e isso que faz o bico do pe */
function lado(P,l){let x=0,z=0,n=0,m=0;l.forEach(id=>{if(P[id].op==='pb')return;const a=P[id].f;x+=Math.sin(a);z-=Math.cos(a);m+=Math.cos(2*a);n++});return n?[x/n,z/n,m/n]:[0,0,0]}
/* anel: {l, c:[x,y,z], a, b, off} -> posicao, direcao e base de cada ponto */
function veste(P,an,topo){
  const pos=(o,f)=>[o.c[0]+Math.sin(f)*o.a,o.c[1],o.c[2]-Math.cos(f)*o.b];
  const sg=an[an.length-1].c[1]<an[0].c[1]?-1:1;/* cabeca feita de cima para baixo */
  an.forEach((o,r)=>{const m=o.l.length,A=an[Math.max(0,r-1)],B=an[Math.min(an.length-1,r+1)];o.l.forEach((id,i)=>{const q=P[id],f=q.f;q.p=pos(o,f);
    const t=un([Math.cos(f)*o.a,0,Math.sin(f)*o.b]);let s=pos(B,f).map((v,d)=>v-pos(A,f)[d]);if(Math.hypot(...s)<.05)s=[0,1,0];const n=un(cruz(un(s),t)).map(v=>v*sg);
    q.t=t;q.n=n;const fa=i?P[o.l[i-1]].f:P[o.l[m-1]].f-TAU,fb=i<m-1?P[o.l[i+1]].f:P[o.l[0]].f+TAU;q.w=Math.hypot(Math.cos(f)*o.a,Math.sin(f)*o.b)*(fb-fa)/2})})}
/* volume localizado: aumentos juntos na frente (ou atras) estufam bem ali, e as diminuicoes no mesmo lugar recolhem.
   Mudanca espalhada por igual ou so nos lados nao faz relevo: essa ja aparece no tamanho e na largura do anel */
function relevo(P,oc){const N=48,D=[];let ant=new Array(N).fill(0),tem=false;
  oc.forEach((o,i)=>{let v=ant.map(x=>x*.93);const m=o.l.filter(j=>P[j].op!=='pb');if(i&&m.length&&Math.abs(lado(P,o.l)[1])>.35){tem=true;const g=m.map(j=>[P[j].f,P[j].op==='aum'?.5:-1]);v=v.map((x,k)=>{const f=TAU*k/N;return x+g.reduce((a,[c,s])=>{const d=((f-c+3*Math.PI)%TAU+TAU)%TAU-Math.PI;return a+s*Math.exp(-d*d/(2*.42*.42))},0)})}
    v=v.map(x=>Math.max(-.15,x));D.push(v);ant=v});if(!tem)return;
  const L=D.map((v,i)=>v.map((x,k)=>((D[i-1]||v)[k]+2*x+(D[i+1]||v)[k])/4)),pega=(i,f)=>{const u=((f/TAU*N)%N+N)%N,a=Math.floor(u),k=u-a,v=L[Math.max(0,Math.min(L.length-1,i))];return(v[a]*(1-k)+v[(a+1)%N]*k)*.78};
  oc.forEach((o,i)=>o.l.forEach(j=>{const q=P[j],h=pega(i,q.f),r=[Math.sin(q.f),0,-Math.cos(q.f)],df=(pega(i,q.f+.12)-pega(i,q.f-.12))/.24/((o.a+o.b)/2),dy=(pega(i+1,q.f)-pega(i-1,q.f))/2;q.p=q.p.map((v,d)=>v+r[d]*h);q.n=un([q.n[0]-q.t[0]*df,q.n[1]-dy,q.n[2]-q.t[2]*df])}))}
function bases(S){const P=S.P;P.forEach(q=>{if(q.op==='corr')return;if(!q.pais.length){const o=q.anel,e=o.encaixe||.1;q.b=[o.c[0]+(q.p[0]-o.c[0])*e,q.p[1],o.c[2]+(q.p[2]-o.c[2])*e];return}
  const b=[0,0,0];q.pais.forEach(i=>{for(let d=0;d<3;d++)b[d]+=P[i].p[d]/q.pais.length});q.b=b.map((v,d)=>v+q.t[d]*q.j*.12-(q.blo?q.n[d]*.22:0));if(q.op==='dim'){const a=P[q.pais[0]].p,c=P[q.pais[1]].p;q.vao=c.map((v,d)=>v-a[d])}})}
/* perfil da peca cheia, medido em peças prontas: a carreira tem altura propria, a que aumenta ou diminui deita,
   e cada carreira puxa as vizinhas (uma carreira estreita entre duas largas fica bem mais larga do que os pontos dela dariam sozinhos) */
function perfil(ns,h,{v=5,c=.42,polo0=false,polo1=false,cheia=1e9}={}){const n=ns.length,R0=ns.map(x=>Math.max(.4,x/TAU));let R=R0.slice(),y=[0];
  for(let i=1;i<n;i++){const d=Math.abs(R0[i]-R0[i-1]),k=Math.max(.2,c-.5*Math.max(0,d-.95));y.push(y[i-1]+Math.sqrt(Math.max(0,h*h-d*d)+(d>.3?k*k:0))*(i>cheia?1.19:1))}/* a cabeca, bem cheia, estica mais */
  for(let t=0;t<v;t++){const g=(a,i,s)=>i<0?(polo0?s*a[0]:2*a[0]-a[1]):i>=n?(polo1?s*a[n-1]:2*a[n-1]-a[n-2]):a[i],r=R.map((x,i)=>(g(R,i-1,-1)+2*x+g(R,i+1,-1))/4),z=y.map((x,i)=>(g(y,i-1,1)+2*x+g(y,i+1,1))/4);R=r;y=z}
  const k=Math.max(...R0)/Math.max(...R);return{R:R.map(x=>Math.max(.3,x*k)),y:y.map(z=>z-y[0])}}
/* cabeca redonda, bem cheia: o enchimento empurra tudo para fora. O fio nao estica, entao cada carreira guarda a distancia
   que tem ate as vizinhas (medida pela superficie) e so muda de lugar: a curva vira um ovo, com o lado do pescoco mais chato */
function redonda(f,k,meio){const n=f.R.length,s=[f.R[0]];for(let i=1;i<n;i++)s.push(s[i-1]+Math.max(.8,Math.hypot(f.R[i]-f.R[i-1],f.y[i]-f.y[i-1])));
  const S=s[n-1],a=Math.max(...f.R)*1.09,rf=f.R[n-1],N=240,sc=S*meio,
    arco=(b,p,x1)=>{/* do meio (x=a,y=0) ate x=x1 */const q=[[a,0,0]];for(let i=1;i<=N;i++){const t=i/N*Math.PI/2,x=a*Math.pow(Math.cos(t),2/p),y=b*Math.pow(Math.sin(t),2/p),u=q[q.length-1];q.push([x,y,u[2]+Math.hypot(x-u[0],y-u[1])]);if(x<=x1)break}return q},
    acha=(alvo,p,x1)=>{let u=.3,v=30;for(let i=0;i<40;i++){const m=(u+v)/2,q=arco(m,p,x1);if(q[q.length-1][2]<alvo)u=m;else v=m}return arco(u,p,x1)},
    em=(q,d)=>{let i=1;while(i<q.length-1&&q[i][2]<d)i++;const A=q[i-1],B=q[i],t=Math.max(0,Math.min(1,(d-A[2])/((B[2]-A[2])||1)));return[A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t]},
    T=acha(sc,2.25,0),D=acha(S-sc,2.9,rf),y0=T[T.length-1][1];
  const P=s.map(d=>{if(d<=sc){const z=em(T,sc-d);return[z[0],y0-z[1]]}const z=em(D,d-sc);return[z[0],y0+z[1]]}),b0=P[0][1];
  return{R:f.R.map((r,i)=>r+(P[i][0]-r)*k),y:f.y.map((y,i)=>y+(P[i][1]-b0-y)*k)}}
const um_fecha=c=>c.fecha==='ponta';
function forma(rec,L){const T={};let mapa={};
  M_partes(rec).forEach(q=>T[q]=monta(rec,L,q));const S=T.tronco,P=S.P,por={};rec.pecas.forEach(p=>por[p.id]=p);
  /* pernas: sola chata, bico para a frente, canela reta */
  angulos(P,S.aneis.perna,0,0);angulos(P,S.aneis.perna2,0,0);angulos(P,S.aneis.corpo,S.off,.1);
  const h=rec.carr||.95;
  /* pernas: sola chata, calcanhar reto, bico para a frente; de frente o pe fica mais estreito que comprido */
  const pe=S.aneis.perna,nt=pe[pe.length-1].length;let ks=pe.findIndex(l=>P[l[0]].blo);if(ks<1)ks=1;
  const pr=pe.map(l=>l.length/TAU),rl=pr.map((x,i)=>i<ks?x:i===ks?(x*3+(pr[i+1]??x))/4:(pr[i-1]+2*x+(pr[i+1]??x))/4).map(x=>Math.max(.45,x)),rt=rl[rl.length-1];
  const dir=pe.map(l=>lado(P,l)),yp=[];pe.forEach((l,i)=>{const d=i?Math.abs(rl[i]-rl[i-1])*(1+Math.abs(dir[i][1])):0;yp.push(i<ks?0:i===ks?h*.8:yp[i-1]+Math.sqrt(Math.max(.78,h*h-d*d*.4)))});
  const forca=Math.min(1,Math.abs(dir.reduce((a,d,i)=>a+(i>ks&&pr[i]<pr[i-1]-.05?d[1]*(pr[i-1]-pr[i]):0),0))/.6),oval=Math.max(por.perna.ini.t==='corr'?.2:0,.17*forca);
  const grosso=rl.map(x=>Math.max(0,Math.min(1,(x-rt)/Math.max(.25,Math.max(...rl)-rt)))),ea=rl.map((x,i)=>x*(1-oval*(i<ks?1:grosso[i]))*.97),eb=rl.map((x,i)=>x*(1+oval*.3*(i<ks?1:grosso[i])));
  const zc=eb.map((b,i)=>(b-rt)*forca*.82);/* calcanhar na mesma linha da canela */
  const zf=zc[ks];for(let i=0;i<ks;i++)zc[i]=zf;
  const nc=por.corpo.ini.n,cx=rt+.3+nc*.35,abaP=por.perna.R.some(w=>w.aba)?(por.perna.R.some(w=>w.aba==='pbx')?.1:.4):0,cp=Math.max(cx,Math.max(...ea)+.56+abaP),px=i=>cp+(cx-cp)*Math.pow(yp[i]/yp[yp.length-1],1.1),off=S.off;
  const pern=(an,s)=>{const o=an.map((l,i)=>({l,c:[s*px(i),yp[i],zc[i]],a:ea[i],b:eb[i],off:0}));o.forEach(x=>x.l.forEach(i=>P[i].anel=x));veste(P,o,'baixo');
    o.forEach((x,i)=>{if(i<ks)x.l.forEach(j=>P[j].n=[0,-1,0]);if(i===ks-1)x.l.forEach(j=>{const q=P[j];q.n=un([q.p[0]-x.c[0],-1.6,q.p[2]-x.c[2]])});if(i>=ks&&i<=ks+1)x.l.forEach(j=>{const q=P[j];q.n=un([(q.p[0]-x.c[0])/x.a/x.a,.05,(q.p[2]-x.c[2])/x.b/x.b])})});return o};
  const o1=pern(pe,1);pern(S.aneis.perna2,-1);
  /* a perna comeca na oval da correntinha */
  P.forEach(q=>{if(q.op==='corr'&&q.pc==='perna'){q.p=[q.lado*cp,0,(q.p[2])*.9+zf];q.t=[0,0,1];q.n=[0,-1,0];q.b=q.p;q.w=1}});
  /* corpo: da uniao oval ate a cintura redonda */
  const co=S.aneis.corpo,n0=co.length,x0=L.find(x=>x.uniao).de;let ig=n0;
  if(!por.cabeca){const m0=Math.max(2,acha(L,rec.braco,'corpo')-x0+1);let g=null;for(let r=m0;r<n0-3;r++)if(g==null||co[r].length<co[g].length)g=r;if(g!=null)ig=g+1}
  const nb=co.slice(0,ig).map(l=>l.length/TAU),pf=perfil(co.map(l=>l.length),h,{v:por.cabeca?3:5,polo1:!por.cabeca&&um_fecha(por.corpo),cheia:ig<n0?ig-1:1e9}),nl=pf.R,yb=pf.y.map(y=>y+yp[yp.length-1]+h),a0=cx+rt-.12;
  /* aumento ou diminuicao de um lado so empurra o corpo para aquele lado; nos dois lados, achata ou alarga */
  const cz=[0],cl=[0],ac=[0];for(let i=1;i<ig;i++){const d=lado(P,co[i]),dr=nb[i]-nb[i-1];cl.push(cl[i-1]*.93+d[0]*dr*.9);cz.push(cz[i-1]*.93+d[1]*dr*.9);ac.push(ac[i-1]*.8-(co[i].some(j=>P[j].op!=='pb')?d[2]*dr*.55:0))}
  const lx0=alisa(cl,2),lz=alisa(cz,2),la=alisa(ac,2);
  /* pera: embaixo tem a largura das duas pernas e a grossura de uma; subindo, vai arredondando */
  const oc=nl.slice(0,ig).map((r,i)=>{const k=Math.exp(-Math.pow(i/3.4,1.5)),rr=r*(por.cabeca?.98:.9),a=rr+(a0-rr)*k,bm=Math.min(r*.97,Math.max(r*.8,rt*1.45)),b=rt*1.08+(bm-rt*1.08)*(1-Math.exp(-(i+.1)/3));return{l:co[i],c:[lx0[i],yb[i],lz[i]],a:a+la[i],b:Math.max(.5,b-la[i]),off}});
  let hd=null;if(ig<n0)hd=co.slice(ig).map((l,i)=>({l,c:[lx0[ig-1],yb[ig+i],lz[ig-1]*.6],a:nl[ig+i],b:nl[ig+i]*.97,off}));
  const tudo=hd?[...oc,...hd]:oc;tudo.forEach(x=>x.l.forEach(i=>P[i].anel=x));veste(P,tudo);
  relevo(P,oc);
  const ch=P.filter(q=>q.op==='corr'&&q.pc==='corpo');ch.forEach((q,i)=>{q.p=[-(cx-rt)+(2*(cx-rt))*(i+1)/(ch.length+1),yp[yp.length-1]+.35,0];q.t=[1,0,0];q.n=[0,-1,0];q.b=q.p;q.w=1});bases(S);
  S.oc=oc;S.tudo=tudo;S.pern=o1;
  if(T.cabeca){const C=T.cabeca,an=C.aneis.cabeca,cima=por.cabeca.sentido==='cima';angulos(C.P,an,0,.1);const v=cima?4:Math.max(3,Math.round(an.length*.68)),f=perfil(an.map(l=>l.length),h+(cima?0:.1),{v,polo0:!cima,polo1:true}),rd=!cima&&por.cabeca.redonda;if(rd){const z=redonda(f,rd,.5);f.R=z.R;f.y=z.y}const o=an.map((l,i)=>({l,c:[0,f.y[i],0],a:f.R[i],b:f.R[i]*.97,off:0}));
    /* cabeca feita de baixo para cima: as carreiras do encaixe ficam dentro, e a 1a que aparece nasce na beirada dele */
    if(cima&&C.P[an[0][0]].r>1)o[0].encaixe=an[0].reduce((a,i)=>a+(C.P[i].op==='aum'?.5:1),0)/an[0].length;o.forEach(x=>x.l.forEach(i=>C.P[i].anel=x));veste(C.P,o,'baixo');bases(C)}
  {const B=T.braco,an=B.aneis.braco;angulos(B.P,an,0,.1);const gordo=por.braco.pose==='caido';const r0=an.map(l=>Math.max(.45,l.length/TAU*(gordo?.86:.72))),r=alisa(r0,1),y=[0];for(let i=1;i<an.length;i++)y.push(y[i-1]+(i===1?.85:gordo?1.22:1.13));const N=an.length;const o=an.map((l,i)=>({l,c:[0,y[i],0],a:(i===N-1?r[i]*.72:i===N-2?r[i]*.93:i?r[i]:r[i]*.72),b:i?r[i]:r[i]*.72,off:0}));o.forEach(x=>x.l.forEach(i=>B.P[i].anel=x));veste(B.P,o,'baixo');bases(B);if(gordo)B.P.forEach(q=>q.w*=1.12);/* braco cheio de ponto grosso: um encosta no outro */B.alt=y[N-1]}
  return T}

/* ---- montagem do boneco inteiro ---- */
function somaRep(L,id){return L.filter(x=>x.peca===id&&!x.uniao).reduce((a,x)=>a+x.row.rep,0)}
function acha(L,ref,peca){/* {l,k} -> numero da carreira */const x=L.find(x=>x.peca===peca&&x.row.id===ref.l);if(x)return x.de+Math.min(ref.k,x.row.rep)-1;const z=L.filter(x=>x.peca===peca);return Math.round((z[0].de+z[z.length-1].ate)/2)}
function refDe(L,r,peca){const x=L.find(x=>x.peca===peca&&!x.uniao&&r>=x.de&&r<=x.ate);return x?{l:x.row.id,k:r-x.de+1}:null}
function junta(rec,L,T){/* T = {tronco,cabeca,braco} ja com forma. Devolve pontos na posicao final */
  const pts=[],faces=[],por={};rec.pecas.forEach(p=>por[p.id]=p);
  const poe=(S,f,g,rot)=>{const b0=pts.length;S.P.forEach(q=>pts.push({p:f(q.p),b:f(q.b),t:g(q.t),n:g(q.n),w:q.w,op:q.op,j:q.j,i:q.i,de:q.de,vao:q.vao&&g(q.vao),pais:q.pais.map(i=>i+b0),cor:q.cor,li:q.li,r:q.r,pc:q.pc}));S.F.forEach(x=>{if(x.every(i=>i>=0))faces.push(x.map(i=>i+b0))});return b0};
  const I=v=>v;poe(T.tronco,I,I);const A=T.tronco.aneis,P=T.tronco.P,um=por.corpo,x0=L.find(x=>x.uniao).de;
  const my=l=>l.reduce((a,i)=>a+P[i].p[1]/l.length,0),anel=r=>A.corpo[Math.max(0,Math.min(A.corpo.length-1,r-x0))];
  let rosto=A.corpo.map(l=>l.map(i=>pts[i])),r0=x0;
  if(por.cabeca&&por.cabeca.sentido==='cima'){/* o topo do corpo entra no encaixe: a parte reta dele diz quantas carreiras somem */
    const S=T.cabeca,c=S.aneis.cabeca,X=L.filter(x=>x.peca==='cabeca'&&por.cabeca.dentro.includes(x.row.id)),fundo=X.reduce((a,x)=>a+(x.usa===x.da?x.row.rep:0),0),n=A.corpo.length,y=my(A.corpo[Math.max(1,n-1-(fundo?fundo+1:0))]);
    const b0=poe(S,p=>[p[0],p[1]+y+(fundo?.3:0),p[2]],I);rosto=c.map(l=>l.map(i=>pts[b0+i]));r0=S.P[c[0][0]].r}
  else if(por.cabeca){const S=T.cabeca,c=S.aneis.cabeca,u=c[c.length-1],dentro=por.cabeca.dentro.reduce((a,id)=>{const x=L.find(x=>x.row.id===id);return a+(x?x.row.rep:0)},0),some=por.cabeca.entra==null?dentro:por.cabeca.entra;
    const n=A.corpo.length,kk=Math.max(1,n-1-some),y=my(A.corpo[kk]),yu=u.reduce((a,i)=>a+S.P[i].p[1]/u.length,0);
    const f=p=>[-p[0],yu-p[1]+y,p[2]],g=v=>[-v[0],-v[1],v[2]];const b0=poe(S,f,g);rosto=c.map(l=>l.map(i=>pts[b0+i]));r0=1}
  /* bracos */
  const ab=por.braco,S=T.braco,rb=acha(L,rec.braco,'corpo'),l1=anel(rb),l2=anel(rb+1),yb=(my(l1)+my(l2))/2,tp=S.aneis.braco[S.aneis.braco.length-1],yt=tp.reduce((a,i)=>a+S.P[i].p[1]/tp.length,0);
  const vz=r=>T.tronco.tudo[Math.max(0,Math.min(T.tronco.tudo.length-1,r-x0))],lx=(vz(rb).a+vz(rb+1).a)/2-.35,La=S.alt,pose=ab.pose||(S.aneis.braco.length>10?'arame':'curto');
  /* braco comprido (com arame) sai para o lado e dobra para baixo; braco curto cai reto, aberto */
  const linha=th=>{const m=40,l=[[lx,yb]];for(let i=0;i<m;i++){const u=(i+.5)/m,a=pose==='arame'?th+.95*Math.pow(1-u,1.6)-.12*u:pose==='caido'?th+.2+.4*Math.pow(1-u,1.8):pose==='solto'?th+.42*Math.pow(1-u,2.6)-.1*u:th+.2*(1-u),q=l[i];l.push([q[0]+Math.sin(a)*La/m,q[1]-Math.cos(a)*La/m])}return l};
  const corpoX=y=>{let v=0;[...T.tronco.oc,...T.tronco.pern].forEach(o=>{const d=Math.abs(o.c[1]-y);if(d<1)v=Math.max(v,o.c[0]+o.a)});return v};
  let ln=linha(.05);for(let th=pose==='curto'?.24:.03;th<.8;th+=.02){ln=linha(th);if(ln.every((p,i)=>i<14||p[0]-(pose==='caido'?.85:1.15)>corpoX(p[1])))break}
  [1,-1].forEach(s=>{const em=(p,dir)=>{const u=Math.max(0,Math.min(39.999,(1-(dir?dir:p)[1]/La)*40)),i=Math.floor(u),a=ln[i],b=ln[i+1],k=u-i,d=un([b[0]-a[0],b[1]-a[1],0]);return{o:[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,La*.12*(u/40)**2],x:[-d[1],d[0],0],y:[-d[0],-d[1],0]}};
    const b0=pts.length;S.P.forEach(q=>{const vai=v=>{const e=em(v);const ex=v[1]<0?v[1]:0;return[s*(e.o[0]+e.x[0]*v[0]+e.y[0]*ex),e.o[1]+e.x[1]*v[0]+e.y[1]*ex,e.o[2]+v[2]]},gira=v=>{const e=em(q.p);return[s*(e.x[0]*v[0]+e.y[0]*v[1]),e.x[1]*v[0]+e.y[1]*v[1],v[2]]};
      pts.push({p:vai(q.p),b:vai(q.b),t:gira(q.t).map(v=>v*s),n:gira(q.n),w:q.w,op:q.op,j:q.j,i:q.i,de:q.de,vao:q.vao&&gira(q.vao).map(v=>v),pais:q.pais.map(i=>i+b0),cor:q.cor,li:q.li,r:q.r,pc:q.pc})});S.F.forEach(x=>{if(x.every(i=>i>=0))faces.push(x.map(i=>i+b0))})});
  /* rosto: acha o meio da frente e anda em pontos */
  const no2=(r,pt)=>{const at=q=>{const l=rosto[Math.max(0,Math.min(rosto.length-1,q-r0))],n=l.length;const an=l.map(z=>Math.atan2(z.p[0],z.p[2]));const alvo=pt/n*TAU;let k=0,m=9;an.forEach((a,i)=>{let d=Math.abs(((a-alvo+3*Math.PI)%TAU)-Math.PI);if(d<m){m=d;k=i}});const dif=((an[k]-alvo+3*Math.PI)%TAU)-Math.PI;const passo=((an[(k+1)%n]-an[k]+3*Math.PI)%TAU)-Math.PI;const v=dif*passo<0?1:-1,j=(k+v+n)%n,d2=((an[j]-alvo+3*Math.PI)%TAU)-Math.PI,w=Math.min(1,Math.abs(dif)/(Math.abs(dif)+Math.abs(d2)||1));return{p:mix(l[k].p,l[j].p,w),n:mix(l[k].n,l[j].n,w)}};const f=Math.floor(r),a=at(f),b=at(f+1),k=r-f;return{p:mix(a.p,b.p,k),n:mix(a.n,b.n,k)}};
  const ol=rec.olhos,pcR=por.cabeca?'cabeca':'corpo',re=acha(L,ol.ref,pcR),meio=ol.mm/rec.mm/2,h=ol.dist/2+meio,ex={olhos:[no2(re+.5,-h),no2(re+.5,h)],re};if(por.cabeca&&por.cabeca.redonda)ex.olhos.forEach(o=>{o.n=un([o.n[0]*.8,o.n[1]*.3,o.n[2]]);o.p=o.p.map((v,d)=>v+o.n[d]*.38)});/* o olho assenta reto, por cima da trama */
  if(rec.blush)ex.blush=rec.blush,ex.manchas=rec.blush.filter(b=>!b.peca).flatMap(b=>(b.pt?[-1,1]:[0]).map(s=>Object.assign({},b,no2(b.r,s*b.pt))));
  if(rec.nariz)ex.nariz=no2(re+rec.nariz+.2,0);
  const cima=por.cabeca&&por.cabeca.sentido==='cima',ci=por.cabeca&&!cima?-1:1,mr=meio,sb=rec.sobr;ex.lado=ex.olhos.map((_,i)=>i?1:-1);ex.sobr=[-1,1].map(s=>[-.85,-.2,.5,1.3].map((v,i)=>no2(re+.5+ci*mr*((rec.rosto||{}).reta?[1.95,1.88,1.72,1.4]:[2.45,2.35,2.1,1.65])[i],s*(h+v*mr))));ex.boch=[-1,1].map(s=>no2(re+.5-ci*(mr+1.3),s*(h+mr*.75)));if(sb)ex.sobr=[-1,1].map(s=>[0,.35,.7,1].map(u=>no2(re+.5+ci*(sb.alt-sb.desce*Math.pow(u,1.7)),s*(sb.meio/2+sb.larg*u))));ex.testa=no2(re+.5-ci*1.6,0);if((rec.rosto||{}).nariz)ex.rubor=[no2(re+.7+ci*.6,0),no2(re+.7-ci*.7,0),...[-1,1].map(s=>no2(re+.5+ci*(mr+1.1),s*(h+.9)))];
  if(por.orelha){const xo=L.find(x=>x.peca==='orelha'),n=xo.da;[-1,1].forEach(s=>{const c=no2(por.orelha.dist==null&&!cima?re+2:re+.5-ci*(por.orelha.desce||0),s*(h+(por.orelha.dist==null?meio+4:por.orelha.dist+meio/2))),fora=[c.n[0],c.n[1]*.3,c.n[2]*.25],l=Math.hypot(...fora);const d=fora.map(v=>v/l);
    const pq=n<5,m=pq?5:n,lr=pq?1.08:1.4,lw=pq?.84:.95;/* orelha de 3 ou 4 pontos: as correntinhas e o fio de costura completam o C */
    for(let i=0;i<m;i++){const a=((i+.5)/m-.5)*Math.PI*(pq?1.2:1.05),ca=Math.cos(a),sa=Math.sin(a),dir=[d[0]*ca,d[1]*ca+sa,d[2]*ca],p=c.p.map((v,k)=>v+c.n[k]*.05+dir[k]*lr),b=c.p.map((v,k)=>v+dir[k]*.15);pts.push({p,b,t:[-d[0]*sa,ca-d[1]*sa,-d[2]*sa].map(v=>v*s),n:[0,0,1],w:lw,op:'pb',pais:[],cor:xo.row.cor||0,li:xo.row.id,r:1,pc:'orelha'})}})}
  if(um.fecha==='ponta'&&T.tronco.tudo.length>T.tronco.oc.length){const l=A.corpo[A.corpo.length-1],m=l.reduce((a,i)=>a.map((v,d)=>v+P[i].p[d]/l.length),[0,0,0]);l.forEach((id,i)=>{const q=P[id],o=[q.p[0]-m[0],0,q.p[2]-m[2]];pts.push({p:[m[0]+o[0]*.12,m[1]+.28,m[2]+o[2]*.12],b:[q.p[0]-o[0]*.05,q.p[1]+.02,q.p[2]-o[2]*.05],t:q.t,n:un([o[0]*.15,1,o[2]*.15]),w:Math.min(.8,TAU*Math.hypot(o[0],o[2])/l.length),op:'pb',pais:[],cor:q.cor,li:q.li,r:q.r,pc:'corpo'})})}
  /* solinha: pb nas alcas livres da carreira BLO, saindo para fora do pe */
  const aba=new Set();rec.pecas.forEach(p=>p.R.forEach(w=>{if(w.aba)aba.add(w.id)}));
  if(aba.size)T.tronco.P.forEach(q=>{if(!aba.has(q.li)||!q.blo||!q.pais.length)return;const b=P[q.pais[0]].p,l=Math.hypot(q.n[0],q.n[2])||1,o=[q.n[0]/l,0,q.n[2]/l];
    const bx=por.perna.R.some(w=>w.id===q.li&&w.aba==='pbx'),lg=bx?.5:.95;/* em pbx a borda e so um friso */
    pts.push({p:[b[0]+o[0]*lg,b[1]+(bx?.3:.42),b[2]+o[2]*lg],b:[b[0]+o[0]*.05,b[1]+.12,b[2]+o[2]*.05],t:q.t,n:[o[0]*.45,.89,o[2]*.45],w:1.12,op:'pb',pais:[],cor:q.cor,li:q.li,r:q.r,pc:'perna'})});
  let mi=1e9,ma=-1e9,la=0,cab=0;pts.forEach(q=>{if(q.op==='corr')return;mi=Math.min(mi,q.p[1]);ma=Math.max(ma,q.p[1]);la=Math.max(la,Math.abs(q.p[0]))});
  const nk=por.cabeca?pts.filter(q=>q.pc==='cabeca'):null;let cy=0;if(nk)cy=Math.min(...nk.map(q=>q.p[1]));else{/* cabeca comeca no pescoco: menor anel depois dos bracos */let b=null;for(let r=rb+1;r<x0+A.corpo.length-3;r++)if(!b||anel(r).length<anel(b).length)b=r;cy=my(anel(b||x0))}
  pts.forEach(q=>{if(q.p[1]>cy&&(q.pc==='corpo'||q.pc==='cabeca'))cab=Math.max(cab,Math.abs(q.p[0]))});
  const oc=T.tronco.oc,nb=Math.min(oc.length-1,rb-x0),fx=l=>l.map(o=>2*o.a+.9);
  const quad=Math.max(...fx(oc.slice(0,3))),omb=Math.max(...fx(oc.slice(Math.max(2,nb-4),nb+1))),cin=Math.min(...fx(oc.slice(2,nb+1)));
  return{pts,faces,ex,rb,med:{quad,omb,cin,alt:ma-mi+.7,larg:2*la+.7,cabAlt:ma-cy+.35,cabLarg:2*cab+.7,mi,ma,la}}}
function partes(rec){return['tronco',...rec.pecas.map(p=>p.id).filter(i=>i==='cabeca'||i==='braco')]}
const M_partes=partes;
G.Motor={escreve,ler,equilibra,acompanha,confere,monta,forma,junta,partes,acha,refDe,somaRep};
})(typeof window==='undefined'?globalThis:window);
