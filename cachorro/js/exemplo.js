/* exemplo.js: a esfera de exemplo, no mesmo formato do arquivo de dados (ver README). A forma sai do Trama.forma. */
(function(G){'use strict';var T=G.Trama,V=T.V;
var R=['6pb','6aum','(1pb 1aum)x6','(2pb 1aum)x6','(3pb 1aum)x6','30pb','30pb','30pb','30pb','(3pb 1dim)x6','(2pb 1dim)x6','(1pb 1dim)x6','6dim'];
G.bolinhaExemplo=function(){var g=T.forma(T.grafo(R,'C')),P=g.P,n=P.length,ops=G.Bicho.OPS;
 /* meia volta no eixo y: o meio de cada carreira fica de frente para a camera */
 var vira=function(v){return[-v[0],v[1],-v[2]]};
 var pontos=P.map(function(q,i){var p=vira(q.p),nn=vira(q.n),t=vira(q.t);return[0,q.r,ops.indexOf(q.op),q.j,q.cor,i?i-1:-1,q.pais.slice()].concat(p,nn,t)});
 var faces=[];g.faces.forEach(function(f){if(f.every(function(i){return i<n}))faces.push(f[0],f[1],f[2])});
 /* olho entre duas carreiras, a uma fracao da volta */
 var em=function(a,b,fr){var s=[0,0,0],m=[0,0,0];[a,b].forEach(function(r){var l=g.por[r],x=fr*l.length-.5,i=Math.floor(x),f=x-i,A=pontos[l[i]],B=pontos[l[i+1]];[7,10].forEach(function(o,z){var v=[0,1,2].map(function(d){return A[o+d]*(1-f)+B[o+d]*f});if(z)m=V.a(m,v);else s=V.a(s,V.m(v,.5))})});return{p:s,n:V.u(m)}};
 /* a frente e onde x passa por zero; o segundo olho e o reflexo do primeiro */
 var meio=.5,mb=1/0;for(var f=.3;f<=.7;f+=.001){var o=em(7,8,f);if(o.p[2]>0&&Math.abs(o.p[0])<mb){mb=Math.abs(o.p[0]);meio=f}}
 var o1=em(7,8,meio-2.5/30),o2={p:[-o1.p[0],o1.p[1],o1.p[2]],n:[-o1.n[0],o1.n[1],o1.n[2]]};
 var olho=function(o,lado){return{p:o.p,n:o.n,r:.85,esc:[1,1,.68],f:.35,lado:lado}};
 var cores=function(f){return P.map(function(q,i){return f(q,i)}).join('')};
 return{formato:1,id:'bolinha',nome:'esfera de exemplo',
  pecas:[{id:'bola',nome:'esfera',eixo:0,notas:{12:'Encha a peça.',13:'Feche e arremate.'}}],
  ops:ops,pontos:pontos,faces:faces,
  fios:[{id:'C',nome:'creme',cor:'#f1e4cf'},{id:'M',nome:'vermelho',cor:'#c4161c'},{id:'F',nome:'verde',cor:'#3f8f3a'},{id:'D',nome:'fio duplo: vermelho e creme',cor:'#b3161b',mistura:'#f1e4cf'},{id:'K',nome:'marrom',cor:'#5a3a28'}],
  modelos:[{nome:'duas cores',cores:cores(function(q){return q.r>=11?'F':'M'})},
   {nome:'listras',cores:cores(function(q){return q.r>=4&&q.r<=10&&q.r%2==0?'M':'C'})},
   {nome:'uma cor',cores:cores(function(){return'C'})}],
  inteiro:{nome:'inteira',d:30,olha:[0,0,0],rx:.16,ry:-.45},
  vistas:[{nome:'esfera',pecas:['bola'],d:30,rx:.2,ry:0}],
  olhos:{peca:'bola',itens:[olho(o1,-1),olho(o2,1)]}}};
})(typeof window=='undefined'?globalThis:window);
