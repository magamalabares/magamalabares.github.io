/* plano.js: o mesmo bicho desenhado em canvas 2D, para navegador que nao libera WebGL. Gira, aproxima e pinta igual. */
(function(G){'use strict';var V=Trama.V;
function rgb(h){var n=parseInt(h.slice(1),16);return[n>>16,n>>8&255,n&255]}
function tom(c,k,m){return'rgb('+c.map(function(v){return Math.max(0,Math.min(255,Math.round(v*k+(m||0))))}).join(',')+')'}
G.Plano={cena:function(cv,g,fioDe,visiveis){var ctx=cv.getContext('2d'),ca=new THREE.PerspectiveCamera(24,1,.1,300),v=new THREE.Vector3(),s={plano:true,ca:ca,d:20,rx:0,ry:0,olha:[0,0,0],olhos:[]};
 /* gomo de cada ponto: meio, ponta de baixo, ponta de cima e grossura */
 var M=g.P.map(function(q){var f=Trama.fio(g,q),c=f.filter(function(x){return x[0]=='frente'||x[0]=='pip'}),p=c.length>1?c[2]:c[0];return{q:q,a:p[2][0],m:p[2][p[2].length>>1],b:p[2][p[2].length-1],r:c.length>1?1.15:p[1]*1.12,pip:c.length>1}});
 s.ver=function(){var w=cv.clientWidth,h=cv.clientHeight,dp=Math.min(2,G.devicePixelRatio||1);if(!w)return;if(cv.width!=Math.round(w*dp)||cv.height!=Math.round(h*dp)){cv.width=Math.round(w*dp);cv.height=Math.round(h*dp)}ctx.setTransform(dp,0,0,dp,0,0);ctx.clearRect(0,0,w,h);ca.aspect=w/h;ca.updateProjectionMatrix();
  var k=ca.aspect<1?1/ca.aspect:1,d=s.d*k,C=[s.olha[0]+d*Math.sin(s.ry)*Math.cos(s.rx),s.olha[1]+d*Math.sin(s.rx),s.olha[2]+d*Math.cos(s.ry)*Math.cos(s.rx)];ca.position.set(C[0],C[1],C[2]);ca.lookAt(s.olha[0],s.olha[1],s.olha[2]);ca.updateMatrixWorld();ca.matrixWorldInverse.copy(ca.matrixWorld).invert();
  var foco=h/2/Math.tan(ca.fov*Math.PI/360),luz=V.u([12*Math.sin(s.ry-.6),11,12*Math.cos(s.ry-.6)]),pj=function(p){v.set(p[0],p[1],p[2]).project(ca);return[(v.x+1)/2*w,(1-v.y)/2*h]},vis=visiveis(),L=[];
  M.forEach(function(o){if(vis&&vis.indexOf(o.q.pc)<0)return;var e=V.s(C,o.m),z=V.l(e),c=V.d(e,o.q.n)/z,or=o.q.fina;if(c<-.12&&!or)return;L.push({z:z,o:o,c:c})});
  s.olhos.forEach(function(o){if(vis&&vis.indexOf(o.peca)<0)return;var p=V.c(o.p,o.n,o.f),e=V.s(C,p),z=V.l(e),c=V.d(e,o.n)/z;if(c>-.15)L.push({z:z-1.2,e:o,p:p,c:c})});
  L.sort(function(a,b){return b.z-a.z});ctx.lineJoin='round';
  /* fundo escuro por baixo, para nao aparecer furinho entre os pontos */L.forEach(function(x){if(x.e||x.c<.12)return;var p=pj(x.o.m),E=foco/x.z,c=rgb(fioDe(x.o.q.id,'frente').c);ctx.beginPath();ctx.arc(p[0],p[1],E*.72*Math.min(1,x.c+.25),0,7);ctx.fillStyle=tom(c,.4);ctx.fill()});
  L.forEach(function(x){if(x.e){olho(x);return}var o=x.o,q=o.q,f=fioDe(q.id,'frente'),cor=rgb(f.c),A=pj(o.a),B=pj(o.b),E=foco/x.z,cx=(A[0]+B[0])/2,cy=(A[1]+B[1])/2,m=pj(o.m);cx=(cx+m[0])/2;cy=(cy+m[1])/2;var dx=B[0]-A[0],dy=B[1]-A[1],mai=Math.max(o.r*E*.8,Math.sqrt(dx*dx+dy*dy)/2+o.r*E*(o.pip?.25:.3)),men=o.r*E*(o.pip?.92:1),an=Math.atan2(dy,dx),n=x.c<0?V.m(q.n,-1):q.n,il=Math.max(0,V.d(n,luz)),lum=(cor[0]*.3+cor[1]*.59+cor[2]*.11)/255,k=lum>.7?.8+.23*il:.5+.52*il,cl=lum<.3?13:0;
   ctx.beginPath();ctx.ellipse(cx,cy,mai,men,an,0,7);ctx.fillStyle=tom(cor,k*(lum<.3?1:.97),cl*il);ctx.fill();ctx.strokeStyle=tom(cor,k*(lum<.3?.42:.8));ctx.lineWidth=Math.max(.6,E*.09);ctx.stroke();
   if(E>6){ctx.beginPath();ctx.ellipse(cx-men*.16,cy-men*.22,mai*.62,men*.5,an,0,7);ctx.fillStyle=tom(cor,k*(lum<.3?1.12:1.03),cl*il+(lum<.3?6:5));ctx.fill()}
   if(f.m){ctx.strokeStyle=f.m;ctx.lineWidth=Math.max(.8,E*.1);for(var z=0;z<4;z++){var t=(z-1.5)/2,sx=cx+Math.cos(an)*mai*t*.9,sy=cy+Math.sin(an)*mai*t*.9,u=men*(z%2?.45:-.35);ctx.beginPath();ctx.moveTo(sx-Math.sin(an)*u,sy+Math.cos(an)*u);ctx.lineTo(sx-Math.sin(an)*u*.1+E*.12,sy+Math.cos(an)*u*.1);ctx.stroke()}}});
  function olho(x){var o=x.e,E=foco/x.z,P=pj(x.p),T=pj(V.c(x.p,o.n,1)),dx=T[0]-P[0],dy=T[1]-P[1],an=Math.atan2(dy,dx),c=Math.max(.5,Math.min(1,.45+.6*x.c)),R=o.r*E,nar=!o.lado;
   if(o.bra){ctx.beginPath();ctx.ellipse(P[0]+o.lado*R*.16,P[1]+R*.2,R*1.1*c,R*1.08,0,0,7);ctx.fillStyle='#f6f1ea';ctx.fill()}
   ctx.beginPath();if(nar)ctx.ellipse(P[0],P[1],R*1.15*Math.max(.6,c),R*.88,0,0,7);else ctx.ellipse(P[0],P[1],R*c,R,an,0,7);ctx.fillStyle=o.cast?'#4a2410':'#0b0809';ctx.fill();if(o.cast){ctx.beginPath();ctx.ellipse(P[0]+dx*.3,P[1]+dy*.3,R*.7*c,R*.7,an,0,7);ctx.fillStyle='#070506';ctx.fill()}
   ctx.beginPath();ctx.ellipse(P[0]-R*.28,P[1]-R*.36,R*(nar?.12:.17),R*(nar?.1:.17),0,0,7);ctx.fillStyle='#fff';ctx.fill()}};
 return s}}})(window);
