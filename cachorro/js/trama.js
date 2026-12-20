/* trama.js: da receita escrita ate o caminho do fio. Sem dependencias. */
(function(G){'use strict';
var TAU=Math.PI*2,W=1,H=.93;
var V={a:function(p,q){return[p[0]+q[0],p[1]+q[1],p[2]+q[2]]},s:function(p,q){return[p[0]-q[0],p[1]-q[1],p[2]-q[2]]},m:function(p,k){return[p[0]*k,p[1]*k,p[2]*k]},
x:function(p,q){return[p[1]*q[2]-p[2]*q[1],p[2]*q[0]-p[0]*q[2],p[0]*q[1]-p[1]*q[0]]},d:function(p,q){return p[0]*q[0]+p[1]*q[1]+p[2]*q[2]},l:function(p){return Math.sqrt(V.d(p,p))},u:function(p){var l=V.l(p)||1;return V.m(p,1/l)},
c:function(p){for(var k=1;k<arguments.length;k+=2)p=V.a(p,V.m(arguments[k],arguments[k+1]));return p}};
/* "P 3pb; B 6pb; P (2pb 1dim)x2" -> lista de operacoes com cor */
function ler(t,cor){var ops=[];t.split(';').forEach(function(s){s=s.trim();var c=/^([A-Z]) /.exec(s);if(c){cor=c[1];s=s.slice(2)}
 s=s.replace(/\(([^)]*)\)x(\d+)/g,function(_,g,n){return Array(+n+1).join(g+' ')});
 s.trim().split(/\s+/).forEach(function(k){var m=/^(\d*)(pb|aum|dim|pip)$/.exec(k);if(!m)throw Error('nao entendi: '+k+' em '+t);for(var i=0;i<(+m[1]||1);i++)ops.push([m[2],cor])})});return{ops:ops,cor:cor}}
/* cada ponto: carreira, pais (pontos em que a agulha entrou), irmao (aumento), cor */
function grafo(R,cor){var P=[],por=[[]],ant=null;R.forEach(function(t,r){r++;var z=ler(t,cor);cor=z.cor;var esta=[],k=0;
 z.ops.forEach(function(o){var n=o[0]=='aum'?2:1,g=o[0]=='dim'?2:1,pais=r==1?[]:ant.slice(k,k+g);if(r>1&&pais.length<g)throw Error('carr. '+r+': faltam pontos');k+=g;
  for(var j=0;j<n;j++){P.push({id:P.length,r:r,op:o[0],j:j,pais:pais,cor:o[1]});esta.push(P.length-1)}});
 if(r>1&&k!=ant.length)throw Error('carr. '+r+': usa '+k+' de '+ant.length);por.push(esta);ant=esta});return{P:P,por:por}}
/* forma: a conta dos pontos faz a peca. Arestas = fio, pressao = enchimento */
function forma(g,o){o=o||{};var P=g.P,por=g.por,y=0,ra=0,N=P.length,E=[],F=[],lean=o.inclina==null?.1:o.inclina,i,k;
 por.forEach(function(l,r){if(!r)return;var R=Math.max(.55,l.length*W/TAU);y+=r==1?0:Math.sqrt(Math.max(.12,H*H-(R-ra)*(R-ra)));ra=R;l.forEach(function(id,k){var a=TAU*(k+.5)/l.length;P[id].p=[-Math.sin(a)*R,y+k/l.length*.5,Math.cos(a)*R]})});
 var liga=function(a,b,c,e,m){E.push([a,b,c,e,m])};
 for(i=1;i<N;i++){var dd=0;liga(i-1,i,W,1,.6)}
 P.forEach(function(q){q.pais.forEach(function(p,z){var lado=q.op=='aum'?(q.j?.42:-.42):q.op=='dim'?(z?-.32:.32):0;lado-=lean;liga(q.id,p,Math.sqrt(H*H+lado*lado),1,.7);
   [[-1,1],[1,-1]].forEach(function(v){var s=p+v[0];if(s>0&&s<q.id&&(q.op=='pb'||q.op=='pip'))liga(q.id,s,Math.sqrt(H*H+Math.pow(W*v[1]-lean,2)),.12,.12)})});
  if(q.op=='dim')E.forEach(function(e){if(e[0]==q.pais[0]&&e[1]==q.pais[1])e[2]=.64*W;if(e[0]==q.pais[1]&&e[1]==q.pais[1]+1&&P[q.id+1]&&P[q.id+1].op=='dim')e[2]=.84*W})});
 if(o.fecha){var LL=por[por.length-1];LL.forEach(function(u,z){liga(u,LL[(z+(LL.length>>1))%LL.length],.55,1,0)})}
 var c0=N;for(i=0;i<N-1;i++){var a=P[i],b=P[i+1];if(a.op=='dim')F.push([i,a.pais[1],a.pais[0]]);if(!a.pais.length&&!b.pais.length){F.push([c0,i+1,i]);continue}
  var pa=a.pais.length?a.pais[a.pais.length-1]:null,pb=b.pais[0];if(pa===null){F.push([i,i+1,pb]);continue}F.push([i,i+1,pa]);if(pb!=pa)F.push([i+1,pb,pa])}
 if(P[N-1].op=='dim')F.push([N-1,P[N-1].pais[1],P[N-1].pais[0]]);
 var L=por[por.length-1],n1=por[1].length,tampa=N+1;for(k=0;k<L.length;k++)F.push([L[(k+1)%L.length],L[k],tampa]);
 g.faces=F;var X=P.map(function(q){return q.p.slice()});X.push([0,0,0],[0,0,0]);var U=X.map(function(){return[0,0,0]}),pr=o.enche==null?.05:o.enche,pas=o.passos||700;
 function centros(){[[c0,por[1]],[tampa,L]].forEach(function(z){var m=[0,0,0];z[1].forEach(function(q){m=V.a(m,X[q])});X[z[0]]=V.m(m,1/z[1].length)})}
 function normais(){var Q=X.map(function(){return[0,0,0]});F.forEach(function(f){var n=V.x(V.s(X[f[1]],X[f[0]]),V.s(X[f[2]],X[f[0]]));f.forEach(function(q){for(var d=0;d<3;d++)Q[q][d]+=n[d]/6})});return Q}
 var sg=1;centros();var vol=0;F.forEach(function(f){vol+=V.d(X[f[0]],V.x(X[f[1]],X[f[2]]))});sg=vol<0?-1:1;
 for(var s=0;s<pas;s++){centros();var Q=normais(),am=s<pas*.6?.96:.85;for(i=0;i<N;i++)for(k=0;k<3;k++){U[i][k]=U[i][k]*am+sg*Q[i][k]*pr*Math.min(1,s/80);X[i][k]+=U[i][k]*.2}
  for(var it=0;it<10;it++)for(var ei=0;ei<E.length;ei++){var e=E[ei],A=X[e[0]],B=X[e[1]],dx=B[0]-A[0],dy=B[1]-A[1],dz=B[2]-A[2],l=Math.sqrt(dx*dx+dy*dy+dz*dz)||1e-6,f=(l-e[2])/l*.5*(l>e[2]?e[3]:e[4]);A[0]+=dx*f;A[1]+=dy*f;A[2]+=dz*f;B[0]-=dx*f;B[1]-=dy*f;B[2]-=dz*f}
  if(s%5==0){/* tecido cheio nao faz ruga: alisa um pouco */var viz=X.map(function(){return[0,0,0,0]});E.forEach(function(e){if(e[3]<1)return;for(var d=0;d<3;d++){viz[e[0]][d]+=X[e[1]][d];viz[e[1]][d]+=X[e[0]][d]}viz[e[0]][3]++;viz[e[1]][3]++});for(i=0;i<N;i++)if(viz[i][3]>2)for(k=0;k<3;k++)X[i][k]+=.06*(viz[i][k]/viz[i][3]-X[i][k])}}
 centros();var Q2=normais(),er=0,mx=0,ne=0;E.forEach(function(e){if(e[3]==1){var z=Math.abs(V.l(V.s(X[e[0]],X[e[1]]))/e[2]-1);er+=z;mx=Math.max(mx,z);ne++}});
 var c=[0,0,0];for(i=0;i<N;i++)c=V.a(c,X[i]);c=V.m(c,1/N);
 P.forEach(function(q,i){q.p=V.s(X[i],c);q.n=V.u(V.m(Q2[i],sg))});P.forEach(function(q,i){var a=P[Math.max(0,i-1)].p,b=P[Math.min(N-1,i+1)].p,t=V.s(b,a);q.t=V.u(V.c(t,q.n,-V.d(t,q.n)));q.b=V.x(q.t,q.n)});
 g.centro=V.s(X[c0],c);g.boca=V.s(X[tampa],c);g.erro=er/ne;g.pior=mx;return g}
/* retalho plano, para ver um ponto de perto (carreiras na mesma direcao, como em espiral) */
function amostra(R,cor){var g=grafo(R,cor),P=g.P,E=[],N=P.length;g.por.forEach(function(l,r){l.forEach(function(id,k){P[id].p=[-(k-(l.length-1)/2)*W,(r-1)*H,0];if(k)E.push([id-1,id,W,1])})});
 P.forEach(function(q){q.pais.forEach(function(p,z){var l=q.op=='aum'?(q.j?.42:-.42):q.op=='dim'?(z?-.32:.32):0;E.push([q.id,p,Math.sqrt(H*H+l*l),1])});if(q.op=='dim')E.forEach(function(e){if(e[0]==q.pais[0]&&e[1]==q.pais[1])e[2]=.68*W})});
 for(var s=0;s<400;s++){E.forEach(function(e){var A=P[e[0]].p,B=P[e[1]].p,d=V.s(B,A),l=V.l(d),f=(l-e[2])/l*.4;for(var k=0;k<2;k++){A[k]+=d[k]*f;B[k]-=d[k]*f}});g.por.forEach(function(l,r){if(!r)return;var m=0;l.forEach(function(i){m+=P[i].p[1]});m/=l.length;l.forEach(function(i){P[i].p[1]+=.15*(m-P[i].p[1])})})}
 var c=[0,0,0];P.forEach(function(q){c=V.a(c,q.p)});c=V.m(c,1/N);g.por.forEach(function(l,r){l.forEach(function(i,k){var q=P[i],a=P[l[Math.max(0,k-1)]].p,b=P[l[Math.min(l.length-1,k+1)]].p;q.t=V.u(V.s(b,a));q.n=[0,0,1];q.b=V.x(q.t,q.n)})});P.forEach(function(q){q.p=V.s(q.p,c)});g.centro=[0,-9,0];g.plano=true;return g}
/* caminho do fio de um ponto. Partes: frente e tras (as duas pernas do X), ff e ft (alcas da frente e de tras) */
function fio(g,q){if(!g.puxa){g.puxa={};g.P.forEach(function(z){if(z.op=='dim'){g.puxa[z.pais[0]]=.2;g.puxa[z.pais[1]]=-.2}})}var pu=g.puxa[q.id]||0;var P=g.P,w=W,C=[],t=q.t,b=q.b,n=q.n,furo,ft,fb,fn,j=0;
 if(!q.pais.length){ft=t;fb=b;fn=n;furo=V.c(V.a(V.m(q.p,.22),V.m(g.cdo?g.cdo(q):g.centro,.78)),n,-.1)}
 else{var s=[0,0,0],sn=[0,0,0],sb=[0,0,0],st=[0,0,0];q.pais.forEach(function(k){var z=P[k];s=V.a(s,z.p);sn=V.a(sn,z.n);sb=V.a(sb,z.b);st=V.a(st,z.t)});fn=V.u(sn);fb=V.u(sb);ft=V.u(st);furo=V.c(V.m(s,1/q.pais.length),fb,-.2,fn,-.02);if(q.op=='aum')j=q.j?.09:-.09}
 var topo=V.c(q.p,b,-.12),dir=V.s(topo,furo),mid=function(k,e,lado){return V.c(V.c(furo,dir,k),V.u(V.a(n,fn)),e,V.u(V.a(t,ft)),lado)};
 var bs=q.op=='dim'?.13:.09;
 if(q.op=='pip'){for(var a=-2;a<=2;a++){var z=a/2,al=1-.16*z*z,v=(a&1)?.07:-.05;C.push(['pip',.31,[V.c(furo,ft,z*.12,fn,-.1),mid(-.12,.5*al,z*.5),mid(.3,.92*al+v,z*.82),mid(.8,.95*al-v,z*.8),mid(1.18,.5*al,z*.48),V.c(topo,t,z*.14,n,-.05)]])}}
 else if(g.miolo){/* fio pelucia: a perna da frente incha e cobre quase tudo; o ponto vira um gomo tombado */
  var G0=g.gomo||{};var r0=G0.r||.47,de=G0.de==null?-.34:G0.de,ate=G0.ate==null?.42:G0.ate;if(q.op=='bx')r0*=.75;
  C.push(['frente',r0,[V.c(furo,ft,de+j,fn,-.16,fb,-.1),mid(.16,.08,de*.75+j),mid(.46,.2,de*.1+j*.5),mid(.8,.16,ate*.75),V.c(topo,t,ate,b,.2,n,-.1)]]);
  C.push(['tras',.2,[V.c(furo,ft,.1+j,fn,-.1),mid(.35,.1,-.16+j*.5),mid(.75,.16,-.34),V.c(topo,t,-.4,b,.12,n,-.02)]]);
  C.push(['miolo',.36,[V.c(furo,ft,0,fn,-.42,fb,.1),V.c(V.m(V.a(furo,topo),.5),n,-.3),V.c(topo,n,-.4,b,.05)]])}
 else if(g.plano&&!q.pais.length){}
 else{var volta=!g.plano?null:q.op=='dim'?[[.5,-.12],[.18,-.14]]:[[.62,-.42],[.2,-.5]],ida=function(l,p){return volta?volta.map(function(v){return V.c(furo,fb,v[0],fn,v[1],ft,l)}).concat(p):p};C.push(['tras',.285,ida(.2+j,[V.c(furo,ft,bs+j,fn,-.22),mid(.12,.1,.1+j),mid(.42,.17,-.1+j*.5),mid(.75,.15,-.26),V.c(topo,t,-.3,b,.1,n,-.1)])]);
  C.push(['frente',.31,ida(-.2+j,[V.c(furo,ft,-bs+j,fn,-.2),mid(.1,.2,-.1+j),mid(.42,.34,.07+j*.5),mid(.76,.27,.22),V.c(topo,t,.3,b,.12,n,-.06)])])}
 C.push(['ff',g.miolo?.2:.24,[V.c(q.p,t,-.62,n,-.06,b,-.06),V.c(q.p,t,-.25+pu,n,.14,b,.04+Math.abs(pu)*.5),V.c(q.p,t,.15+pu,n,.15,b,.05+Math.abs(pu)*.5),V.c(q.p,t,.5,n,.0,b,.0)]]);
 if(!g.miolo||q.fina)C.push(['ft',.25,[V.c(q.p,t,-.62,n,-.16,b,-.04),V.c(q.p,t,-.25,n,-.3,b,.06),V.c(q.p,t,.15,n,-.3,b,.06),V.c(q.p,t,.5,n,-.1,b,.02)]]);
 return C}
G.Trama={ler:ler,grafo:grafo,forma:forma,amostra:amostra,fio:fio,V:V,W:W,H:H};
})(typeof window=='undefined'?globalThis:window);
