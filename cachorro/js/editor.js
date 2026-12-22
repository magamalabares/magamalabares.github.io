/* editor.js: pintar o bicho ponto por ponto (3D, desenho simples e mapa) e escrever a receita de cada peca.
   Tudo o que e do bicho vem do arquivo de dados (formato em ../README.md); sem ele, abre a esfera de exemplo. */
(function(){'use strict';
var $=function(i){return document.getElementById(i)},V=Trama.V;
var esc=function(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})};

/* estado do bicho aberto */
var B,N,G,por,FIOS,MOD,PE,INTEIRO,cor,mod,ativo,pin='ponto',modo='girar',hist=[],futuro=[],mudou=false,CH;
/* nomes do arquivo aparecem em caixa baixa, a não ser as siglas */
function min(s){s=String(s||'');return /^[A-ZÀ-Ú][^A-ZÀ-Ú]/.test(s)?s[0].toLowerCase()+s.slice(1):s}
function fioDe(i,p){if(p=='ff'||p=='ft'){var v=N[i+1];if(v&&v.ant==i)i++}return FIOS[cor[i]]}

/* cena: o desenho simples entra primeiro e ja funciona; o 3D so toma o lugar depois de provar que desenhou */
var S=null,motivo='',querTres=location.hash!='#simples',malhas={},leve=Math.min(screen.width,innerWidth)<760,olhos=null,fo=null,pe=null;
function forro(){if(S.plano)return;if(fo){S.gr.remove(fo);fo.geometry.dispose();fo.material.dispose()}var fs=[],vis=vista(),F=B.faces;for(var i=0;i<F.length;i+=3){var t=F.slice(i,i+3);if(!vis||t.every(function(k){return vis.indexOf(N[k].pc)>=0}))fs.push(t)}fo=Ver.forro({P:N,faces:fs},function(i){return FIOS[cor[i]].c});S.gr.add(fo)}
function vista(){return pe.so&&pe.so.concat(pe.mais||[])}
function olhosAqui(){return!!B.olhos&&(!pe||!pe.so||pe.so[0]==B.olhos.peca)}
function poeOlhos(){if(!S.plano&&olhos)S.gr.remove(olhos);olhos=new THREE.Group();var lista=[];if(!B.olhos){if(S.plano)S.olhos=lista;return}
 var sm=function(c,r){return new THREE.MeshStandardMaterial({color:c,roughness:r})},cast=$('castanho').checked,bra=$('branquinho').checked,peca=B.olhos.peca;
 var bota=function(o,r,s,f,lado){lista.push({p:o.p,n:o.n,r:r,f:f,lado:lado,cast:lado&&cast,bra:lado&&bra,peca:peca});if(S.plano)return;var n=new THREE.Vector3(o.n[0],o.n[1],o.n[2]),g=new THREE.Group();g.position.set(o.p[0],o.p[1],o.p[2]).addScaledVector(n,f);g.lookAt(g.position.clone().add(n));var m=new THREE.Mesh(new THREE.SphereGeometry(r,36,28),sm(lado&&cast?'#4a2410':'#020101',.22));m.scale.set(s[0],s[1],s[2]);g.add(m);
  if(lado&&cast){var pu=new THREE.Mesh(new THREE.SphereGeometry(r*.74,32,24),sm('#010101',.18));pu.position.z=r*s[2]*.5;pu.scale.z=s[2]*.8;g.add(pu)}
  if(lado&&bra){var pts=[];for(var k=0;k<=14;k++){var a=(lado>0?-.1:Math.PI+.1)+(lado>0?-1:1)*k/14*1.75;pts.push(new THREE.Vector3(Math.cos(a)*r*1.06,Math.sin(a)*r*1.06,.36))}g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),24,.18,8),sm('#f6f1ea',1)))}
  var b=new THREE.Mesh(new THREE.SphereGeometry(r*(lado?.16:.11),14,10),new THREE.MeshBasicMaterial({color:'#fff'}));b.position.set(-.28*r,.36*r,r*s[2]*(lado?(cast?1.1:.88):.9));g.add(b);olhos.add(g)};
 B.olhos.itens.forEach(function(o){bota(o,o.r,o.esc,o.f,o.lado)});
 if(S.plano){S.olhos=lista;return}olhos.visible=olhosAqui();S.gr.add(olhos)}
function pintaTudo(){Object.keys(malhas).forEach(function(k){Ver.repinta(malhas[k].geometry,idsDe(k),fioDe)});forro();S.ver()}
function idsDe(pc){return Bicho.idsDe(B,pc)}

/* pintar */
function passa(i){var l=Bicho.alvos(B,i,pin,$('espelho').checked).filter(function(k){return cor[k]!=ativo});if(!l.length)return;var h=hist[hist.length-1];l.forEach(function(k){if(!(k in h))h[k]=cor[k];cor[k]=ativo});aplica(l);mudou=true}
function aplica(l){var g={};l.forEach(function(k){[k,k-1].forEach(function(x){if(x>=0){var p=N[x].pc;(g[p]=g[p]||{})[x]=1}})});if(!S.plano)Object.keys(g).forEach(function(p){if(malhas[p])Ver.repinta(malhas[p].geometry,Object.keys(g[p]).map(Number),fioDe)});sujo()}
var fila=0;function sujo(){if(fila)return;fila=requestAnimationFrame(function(){fila=0;S.ver();mapa()})}
function comeca(){hist.push({});if(hist.length>60)hist.shift()}
function termina(){if(hist.length&&!Object.keys(hist[hist.length-1]).length)hist.pop();if(mudou&&!refazendo)futuro=[];refazendo=false;passos();if(mudou){mudou=false;mod=qualMod();marcaMod();forro();S.ver();receita();fios();guarda()}}
/* desfazer e refazer: cada passo guarda a cor anterior dos pontos que mudaram */
var refazendo=false;function passos(){$('volta').disabled=!hist.length;$('refaz').disabled=!futuro.length}
function passo(de,para){var h=de.pop();if(!h)return;var l=Object.keys(h).map(Number),v={};l.forEach(function(k){v[k]=cor[k];cor[k]=h[k]});para.push(v);aplica(l);refazendo=mudou=true;termina()}
$('volta').onclick=function(){passo(hist,futuro)};$('refaz').onclick=function(){passo(futuro,hist)};
addEventListener('keydown',function(e){if(!(e.ctrlKey||e.metaKey)||e.altKey||$('caixa').open)return;var t=e.key.toLowerCase();if(t!='z'&&t!='y')return;e.preventDefault();if(t=='y'||e.shiftKey)passo(futuro,hist);else passo(hist,futuro)});

/* qual ponto esta embaixo do dedo: o mais perto da camera, entre os que olham para ela */
var tmp=new THREE.Vector3();function acerta(e){var r=$('tela').getBoundingClientRect(),x=(e.clientX-r.left)/r.width*2-1,y=1-(e.clientY-r.top)/r.height*2,c=S.ca.position,vis=vista(),asp=r.width/r.height,b=1e9,k=-1;N.forEach(function(q){if(vis&&vis.indexOf(q.pc)<0)return;var P=V.c(q.p,q.n,.35,q.b,-.35),v=[c.x-P[0],c.y-P[1],c.z-P[2]],d=V.l(v);if(V.d(v,q.n)/d<.08&&!q.fina)return;tmp.set(P[0],P[1],P[2]).project(S.ca);var dx=(tmp.x-x)*asp,dy=tmp.y-y,lim=.72/(d*Math.tan(S.ca.fov*Math.PI/360)),s=Math.sqrt(dx*dx+dy*dy)/lim;if(s>1)return;var nota=d+s*1.3;if(nota<b){b=nota;k=q.id}});return k}
function diz(i){if(i<0){$('qual').textContent='';return}var q=N[i],l=por[q.pc][q.r];$('qual').textContent=B.nome[q.pc]+', carreira '+q.r+', ponto '+(l.indexOf(i)+1)+' de '+l.length+': '+FIOS[cor[i]].n}
function arrasta(cv){var ponteiros={},ult=null,pintando=false,pinca=0;
 cv.addEventListener('pointerdown',function(e){ponteiros[e.pointerId]=[e.clientX,e.clientY];cv.setPointerCapture(e.pointerId);var n=Object.keys(ponteiros).length;ult=[e.clientX,e.clientY];if(n==2){pinca=dist();if(pintando){pintando=false;termina()}return}var k=modo=='pintar'&&e.button==0?acerta(e):-1;if(k>=0){pintando=true;comeca();passa(k);diz(k)}});
 function dist(){var l=Object.keys(ponteiros).map(function(k){return ponteiros[k]});return Math.hypot(l[0][0]-l[1][0],l[0][1]-l[1][1])}
 cv.addEventListener('pointermove',function(e){if(!ponteiros[e.pointerId]){if(e.pointerType=='mouse')diz(acerta(e));return}ponteiros[e.pointerId]=[e.clientX,e.clientY];if(Object.keys(ponteiros).length==2){var d=dist();zoom(pinca/d);pinca=d;return}if(pintando){var k=acerta(e);if(k>=0){passa(k);diz(k)}return}S.an=(S.an||0)+1;S.ry-=(e.clientX-ult[0])*.009;S.rx=Math.max(-1.45,Math.min(1.45,S.rx+(e.clientY-ult[1])*.009));ult=[e.clientX,e.clientY];S.ver()});
 ['pointerup','pointercancel'].forEach(function(t){cv.addEventListener(t,function(e){delete ponteiros[e.pointerId];if(pintando){pintando=false;termina()}})});
 function zoom(f){S.d=Math.max(14,Math.min(140,S.d*f));S.ver()}
 cv.addEventListener('wheel',function(e){e.preventDefault();zoom(Math.exp(e.deltaY*.0012))},{passive:false});cv.addEventListener('contextmenu',function(e){e.preventDefault()})}

/* mapa: cada linha e uma carreira, de baixo para cima; os pontos na ordem em que sao feitos, da direita para a esquerda */
var MP={linhas:[]};function mapa(){if(!pe.so)return;var pc=pe.so[0],R=por[pc],cv=$('mapa'),mx=Math.max.apply(null,R.map(function(l){return l.length})),larg=cv.parentNode.clientWidth-28,T=Math.max(17,Math.min(30,Math.floor((larg-44)/mx))),A=Math.round(T*.92),w=44+mx*T,h=(R.length-1)*A+6,dp=Math.min(2,devicePixelRatio||1);cv.style.width=w+'px';cv.style.height=h+'px';cv.width=w*dp;cv.height=h*dp;var g=cv.getContext('2d');g.setTransform(dp,0,0,dp,0,0);g.clearRect(0,0,w,h);g.textBaseline='middle';g.font='700 13px Nunito,sans-serif';g.textAlign='center';MP={pc:pc,T:T,A:A,h:h,mx:mx,linhas:[]};
 R.forEach(function(l,r){if(!r)return;var y=h-3-r*A,x0=40+mx*T/2+l.length*T/2;MP.linhas[r]={y:y,x0:x0};g.fillStyle='#7a5a3c';g.fillText(r,16,y+A/2);l.forEach(function(i,k){var x=x0-(k+1)*T,f=FIOS[cor[i]];g.fillStyle=f.c;g.beginPath();if(g.roundRect)g.roundRect(x+.7,y+.7,T-1.4,A-1.4,4);else g.rect(x+.7,y+.7,T-1.4,A-1.4);g.fill();g.strokeStyle='#a58b6c88';g.lineWidth=.8;g.stroke();if(f.m){g.strokeStyle=f.m;g.lineWidth=1.3;for(var z=0;z<3;z++){g.beginPath();g.moveTo(x+T*(.25+z*.22),y+A*.2+z%2*4);g.lineTo(x+T*(.32+z*.22),y+A*.55+z%2*4);g.stroke()}}
  var q=N[i],s=q.op=='dim'?'∧':q.op=='aum'||q.op=='tri'?'∨':q.op=='pip'?'●':'';if(s){g.fillStyle=escuro(f.c)?'#ffffffcc':'#4a3220cc';g.fillText(s,x+T/2,y+A/2+1)}})})}
function escuro(h){var n=parseInt(h.slice(1),16);return(n>>16)*.3+(n>>8&255)*.59+(n&255)*.11<140}
(function(){var cv=$('mapa'),on=false;function qual(e){var r=cv.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top,c=-1;MP.linhas.forEach(function(L,r2){if(y>=L.y&&y<L.y+MP.A)c=r2});if(c<1)return-1;var k=Math.floor((MP.linhas[c].x0-x)/MP.T),l=por[MP.pc][c];return k>=0&&k<l.length?l[k]:-1}
 cv.addEventListener('pointerdown',function(e){if(e.pointerType!='mouse')return;var k=qual(e);if(k<0)return;on=true;comeca();passa(k);diz(k);cv.setPointerCapture(e.pointerId)});cv.addEventListener('pointermove',function(e){var k=qual(e);if(on&&k>=0)passa(k);if(k>=0)diz(k)});['pointerup','pointercancel'].forEach(function(t){cv.addEventListener(t,function(){if(on){on=false;termina()}})});
 cv.addEventListener('click',function(e){if(e.pointerType=='mouse')return;var k=qual(e);if(k>=0){comeca();passa(k);termina();diz(k)}})})();

/* receita da peca: trechos com a bolinha de cor, notas na carreira certa e o total. Peca com par de cores diferentes mostra os dois lados */
function rot(x){return/^\d+$/.test(x.rotulo)?'R'+x.rotulo:x.rotulo.toLowerCase()}
function receita(){if(!pe.so)return;var pc=pe.so[0],h='',par=B.PC[pc].par,L=Bicho.pecasDaReceita(B,cor).filter(function(x){return x.pc==pc||x.pc==par});L.forEach(function(item){if(L.length>1)h+='<tr class="ca-par"><th colspan="3" scope="colgroup">'+esc(item.lado)+'</th></tr>';item.linhas.forEach(function(x){h+='<tr><td>'+esc(rot(x))+'</td><td>'+x.trechos.map(function(t){return'<span class="ca-t"><i style="background:'+FIOS[t.c].c+'" title="'+esc(FIOS[t.c].n)+'"></i>'+esc(t.t)+'</span>'}).join(' ')+(x.nota?'<em>'+esc(x.nota)+'</em>':'')+'</td><td>('+x.total+')</td></tr>'})});$('receita').innerHTML=h;
 $('mapaTxt').textContent=L.length>1?'os dois lados têm cores diferentes':L.length?L[0].faca.toLowerCase():''}

/* painel */
function amostra(f){return f.m?'repeating-linear-gradient(60deg,'+f.c+' 0 4px,'+f.m+' 4px 5.5px)':f.c}
function fios(){var c={};cor.forEach(function(x){c[x]=(c[x]||0)+1});$('fios').innerHTML='';Object.keys(FIOS).forEach(function(k){var f=FIOS[k],d=document.createElement('div'),b=document.createElement('button'),i=document.createElement('i'),s=document.createElement('small'),e=document.createElement('input');d.className='ca-fio';b.className='ca-botao';b.type='button';i.style.background=amostra(f);b.append(i,document.createTextNode(f.n));if(c[k]){s.textContent=c[k].toLocaleString('pt-BR')+(c[k]==1?' ponto':' pontos');b.append(s)}b.setAttribute('aria-pressed',k==ativo);b.onclick=function(){ativo=k;poeModo('pintar');fios()};e.type='color';e.value=f.c;e.setAttribute('aria-label','alterar a cor do fio '+f.n);e.oninput=function(){f.c=e.value;i.style.background=amostra(f);clearTimeout(fios.t);fios.t=setTimeout(function(){pintaTudo();mapa();receita();guarda()},90)};d.append(b,e);$('fios').append(d)})}
function poeModo(m){modo=m;$('girar').setAttribute('aria-pressed',m=='girar');$('pintar').setAttribute('aria-pressed',m=='pintar');$('tela').classList.toggle('ca-pinta',m=='pintar');$('tela').style.touchAction=m=='pintar'?'none':'pan-y'}
$('girar').onclick=function(){poeModo('girar')};$('pintar').onclick=function(){poeModo('pintar')};
[].forEach.call(document.querySelectorAll('input[name=pincel]'),function(r){r.onchange=function(){if(r.checked)pin=r.value}});
/* o modelo que tem exatamente as cores da tela, ou -1 */
function qualMod(){var s=cor.join('');for(var i=0;i<MOD.length;i++)if(MOD[i].f().join('')==s)return i;return-1}
function marcaMod(){[].forEach.call($('modelos').children,function(b,i){b.setAttribute('aria-pressed',i==mod)})}
function botoes(lugar,lista,clique){$(lugar).innerHTML='';lista.forEach(function(x,k){var b=document.createElement('button');b.className='ca-botao';b.type='button';b.textContent=x.n;b.onclick=function(){clique(x,k)};$(lugar).append(b)})}
function usaModelo(m,k){var n=m.f(),h={};n.forEach(function(x,i){if(x!=cor[i])h[i]=cor[i]});if(Object.keys(h).length){hist.push(h);futuro=[];passos()}cor=n;mod=k;marcaMod();pintaTudo();mapa();receita();fios();guarda()}
function peca(p){pe=p;var b=$('pecas').children;[INTEIRO].concat(PE).forEach(function(x,i){b[i].setAttribute('aria-pressed',x==p)});var vis=vista(),m=[1e9,1e9,1e9],x=[-1e9,-1e9,-1e9];Object.keys(malhas).forEach(function(k){malhas[k].visible=!vis||vis.indexOf(k)>=0});if(p.so)N.forEach(function(q){if(p.so.indexOf(q.pc)>=0)for(var d=0;d<3;d++){m[d]=Math.min(m[d],q.p[d]);x[d]=Math.max(x[d],q.p[d])}});if(olhos)olhos.visible=olhosAqui();S.olha=p.o||[0,1,2].map(function(d){return(m[d]+x[d])/2});S.d=p.d;S.rx=p.rx;S.ry=p.ry;$('soPeca').hidden=!p.so;$('pecasDica').hidden=!!p.so;forro();S.ver();mapa();receita();var ro=$('mapa').parentNode;ro.scrollLeft=(ro.scrollWidth-ro.clientWidth)/2}
['branquinho','castanho'].forEach(function(k){$(k).onchange=function(){poeOlhos();S.ver();guarda()}});

/* lembra neste navegador, um bicho por vez */
function guarda(){try{localStorage.setItem(CH,JSON.stringify({c:cor.join(''),m:mod,f:Object.keys(FIOS).map(function(k){return FIOS[k].c}),o:[$('branquinho').checked,$('castanho').checked]}))}catch(e){}}
function lembra(){try{var z=JSON.parse(localStorage.getItem(CH)||'null');if(z&&typeof z.c=='string'&&z.c.length==N.length&&z.c.split('').every(function(x){return FIOS[x]})){cor=z.c.split('');mod=z.m;Object.keys(FIOS).forEach(function(k,i){if(/^#[0-9a-f]{6}$/i.test(z.f[i]))FIOS[k].c=z.f[i]});$('branquinho').checked=!!z.o[0];$('castanho').checked=!!z.o[1]}}catch(e){}}

/* desenho simples e 3D */
function estado(t){$('estado').textContent=t}
function aviso(){if(motivo&&window.console)console.warn('3D: '+motivo)}
function angulo(de,para){['d','rx','ry','olha'].forEach(function(k){para[k]=de[k]})}
function troca(novo){var v=$('tela');novo.id='tela';novo.className=v.className;novo.removeAttribute('style');novo.setAttribute('role','img');novo.setAttribute('aria-label',v.getAttribute('aria-label'));v.replaceWith(novo);poeModo(modo)}
function largaTres(a){malhas={};fo=null;olhos=null;if(a&&a.re)try{a.re.dispose()}catch(e){}}
function paraSimples(){var a=S,n=document.createElement('canvas');troca(n);arrasta(n);S=Plano.cena(n,G,fioDe,vista);if(a){angulo(a,S);if(!a.plano)largaTres(a)}poeOlhos();S.ver();$('troca').textContent='ver em 3D';estado('desenho em 2D');aviso()}
/* confere uma grade de pontos no meio do quadro: tem que haver bicho e mais de um tom */
function desenhou(s){var gl=s.re.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,b=new Uint8Array(w*4),cheio=0,tons={};[.3,.4,.5,.6].forEach(function(f){gl.readPixels(0,Math.floor(h*f),w,1,gl.RGBA,gl.UNSIGNED_BYTE,b);for(var i=0;i<w*4;i+=4)if(b[i+3]>200){cheio++;tons[b[i]>>5]=1}});return cheio>w*.2&&Object.keys(tons).length>1}
var montando=0,vez=0;
function paraTres(){if(montando)return;var esta=++vez;montando=esta;motivo='';aviso();$('troca').disabled=true;
 var plano=S,cv=document.createElement('canvas'),T=null,M={},L=Object.keys(por),k=0,peca0=null;cv.style.cssText='position:absolute;left:0;top:0;width:100%;height:100%;visibility:hidden';
 var desiste=function(e){if(esta!=vez)return;motivo=(e&&e.message)||String(e);S=plano;largaTres(T);cv.remove();montando=0;$('troca').disabled=false;poeOlhos();S.ver();estado('desenho em 2D');aviso()};
 $('tela').parentNode.insertBefore(cv,$('tela').nextSibling);
 try{T=Ver.cena(cv)}catch(e){desiste(e);return}
 cv.addEventListener('webglcontextlost',function(e){e.preventDefault();motivo='a placa de vídeo parou de responder';if(montando==esta){T.caiu=true;return}if(S==T)paraSimples()});
 (function mais(){if(esta!=vez){largaTres(T);cv.remove();return}try{if(T.caiu)throw Error(motivo);
  if(k<L.length){var pc=L[k++],ge=Ver.malha(G,{seg:leve?2:3,lados:leve?6:8,gordo:1.06,so:function(q){return q.pc==pc}});M[pc]=new THREE.Mesh(ge,Ver.mat());T.gr.add(M[pc]);estado('preparando o 3D, '+Math.round(k/L.length*100)+'%');setTimeout(mais,0);return}
  var atual=[S.d,S.rx,S.ry,S.olha],vis=vista();malhas=M;S=T;poeOlhos();L.forEach(function(p){Ver.repinta(M[p].geometry,idsDe(p),fioDe);M[p].visible=true});
  /* prova: o bicho inteiro, de frente */peca0=pe;pe=INTEIRO;T.d=INTEIRO.d;T.rx=INTEIRO.rx;T.ry=INTEIRO.ry;T.olha=INTEIRO.o;forro();T.ver();var pr=T.re.info.programs||[];
  if(pr.some(function(p){return p.diagnostics&&!p.diagnostics.runnable}))throw Error('a placa recusou o desenho');if(!desenhou(T))throw Error('o 3D ligou, mas saiu em branco');
  pe=peca0;T.d=atual[0];T.rx=atual[1];T.ry=atual[2];T.olha=atual[3];L.forEach(function(p){M[p].visible=!vis||vis.indexOf(p)>=0});troca(cv);arrasta(cv);poeOlhos();forro();T.ver();
  montando=0;$('troca').disabled=false;$('troca').textContent='ver em 2D';estado('3D');window.PRONTO3=1}catch(e){if(peca0)pe=peca0;desiste(e)}})()}
$('troca').onclick=function(){if(S.plano)paraTres();else{motivo='';paraSimples()}};
addEventListener('resize',function(){if(S){S.ver();if(pe)mapa()}});if(document.fonts)document.fonts.ready.then(function(){if(pe)mapa()});

/* abre um bicho: monta os pontos, os botoes e a cena */
function abre(D){var b=Bicho.monta(D);
 if(S&&!S.plano){var a=S;S=null;largaTres(a)}vez++;montando=0;window.PRONTO3=0;
 B=b;N=b.N;G=b.G;por=b.por;FIOS={};D.fios.forEach(function(f){FIOS[f.id]={n:min(f.nome),c:f.cor,m:f.mistura}});
 MOD=D.modelos.map(function(m){return{n:min(m.nome),f:function(){return m.cores.split('')}}});
 PE=D.vistas.map(function(v){return{n:min(v.nome),so:v.pecas,mais:v.junto,d:v.d,rx:v.rx,ry:v.ry}});
 Object.keys(B.nome).forEach(function(k){B.nome[k]=min(B.nome[k])});
 INTEIRO={n:min(D.inteiro.nome),so:null,d:D.inteiro.d,o:D.inteiro.olha,rx:D.inteiro.rx,ry:D.inteiro.ry};
 cor=MOD[0].f();mod=0;ativo=(D.fios[1]||D.fios[0]).id;hist=[];futuro=[];mudou=false;passos();CH='mg-cachorro-'+D.id;
 $('bichoNome').textContent=D.nome||D.id;$('olhosCaixa').hidden=!B.olhos;
 lembra();
 botoes('modelos',MOD,usaModelo);botoes('pecas',[INTEIRO].concat(PE),function(p){peca(p)});
 fios();marcaMod();poeModo('girar');pe=INTEIRO;
 S=null;paraSimples();peca(INTEIRO);
 $('carrega').hidden=true;window.PRONTO=1;if(querTres)setTimeout(paraTres,60)}

/* caixa do app no lugar de alert() e confirm() */
function caixa(o){var d=$('caixa');$('caixa-titulo').textContent=o.titulo;$('caixa-texto').textContent=o.texto||'';$('caixa-texto').hidden=!o.texto;$('caixa-sim').textContent=o.ok||'fechar';$('caixa-nao').hidden=!o.cancelar;if(o.cancelar)$('caixa-nao').textContent=o.cancelar;
 return new Promise(function(fim){d.addEventListener('close',function f(){d.removeEventListener('close',f);fim(d.returnValue=='sim')});d.returnValue='';d.showModal();(o.cancelar?$('caixa-nao'):$('caixa-sim')).focus()})}

/* dados guardados neste navegador: IndexedDB e, se nao der, localStorage */
var GUARDA='mg-cachorro-dados';
function idb(modo,f){return new Promise(function(ok,nao){var feito=false,t0=setTimeout(function(){if(!feito)nao(Error('sem IndexedDB'))},2500);try{var r=indexedDB.open('mg-cachorro',1);r.onupgradeneeded=function(){r.result.createObjectStore('dados')};r.onerror=function(){feito=true;nao(r.error)};
 r.onsuccess=function(){feito=true;clearTimeout(t0);var db=r.result;try{var t=db.transaction('dados',modo),q=f(t.objectStore('dados'));t.oncomplete=function(){db.close();ok(q&&q.result)};t.onerror=t.onabort=function(){db.close();nao(t.error)}}catch(e){db.close();nao(e)}}}catch(e){feito=true;nao(e)}})}
var guardado={le:function(){return idb('readonly',function(s){return s.get(GUARDA)}).catch(function(){try{return JSON.parse(localStorage.getItem(GUARDA)||'null')}catch(e){return null}})},
 grava:function(D){return idb('readwrite',function(s){s.put(D,GUARDA)}).then(function(){try{localStorage.removeItem(GUARDA)}catch(e){}return true}).catch(function(){try{localStorage.setItem(GUARDA,JSON.stringify(D));return true}catch(e){return false}})},
 apaga:function(){try{localStorage.removeItem(GUARDA)}catch(e){}return idb('readwrite',function(s){s.delete(GUARDA)}).catch(function(){})}};

/* abrir dados: o arquivo e lido como JSON (o que vem depois de "window.SININT_BICHO =" tambem serve), nunca executado */
var deOnde='';function mostra(onde){deOnde=onde;$('esquecer').hidden=onde!='guardado';$('bichoDica').hidden=onde!='exemplo'}
function deTexto(t){var a=t.indexOf('{'),b=t.lastIndexOf('}'),ruim='O arquivo não contém os dados do editor de cachorro.';if(a<0||b<a)throw Error(ruim);try{return JSON.parse(t.slice(a,b+1))}catch(e){throw Error(ruim)}}
function abreArquivo(f){if(!f)return Promise.resolve();var nome=f.name;
 return(f.size>40e6?Promise.reject(Error('O arquivo tem mais de 40 MB.')):f.text()).then(function(t){var D=deTexto(t);abre(D);mostra('guardado');return guardado.grava(D)})
  .then(function(ok){if(ok===false)return caixa({titulo:'dados abertos, mas não salvos',texto:'O navegador não permitiu salvar os dados. Na próxima visita, será necessário abrir o arquivo novamente.'})})
  .catch(function(e){return caixa({titulo:'não foi possível abrir o arquivo',texto:'“'+nome+'”: '+String(e&&e.message||e).replace(/^Arquivo de dados: /,'')})})}
$('abrir').onclick=function(){$('arquivo').click()};
$('arquivo').onchange=function(e){var f=e.target.files[0];e.target.value='';abreArquivo(f)};
var temArquivo=function(e){return e.dataTransfer&&[].indexOf.call(e.dataTransfer.types,'Files')>=0},solta=function(v){document.body.classList.toggle('ca-soltar',v)};
addEventListener('dragover',function(e){if(temArquivo(e)){e.preventDefault();solta(true)}});
addEventListener('dragleave',function(e){if(!e.relatedTarget)solta(false)});
addEventListener('drop',function(e){if(!temArquivo(e))return;e.preventDefault();solta(false);abreArquivo(e.dataTransfer.files[0])});
$('esquecer').onclick=function(){caixa({titulo:'remover os dados deste navegador?',texto:'Os dados de “'+$('bichoNome').textContent+'” serão removidos. A pintura continua salva e volta quando o mesmo arquivo for aberto.',ok:'remover',cancelar:'cancelar'}).then(function(sim){if(!sim)return;
 return guardado.apaga().then(function(){var D=window.SININT_BICHO;if(D)try{abre(D);mostra('arquivo');return}catch(e){}abre(bolinhaExemplo());mostra('exemplo')})})};

/* de onde vem o bicho: os dados guardados, senao o arquivo particular ao lado (so no computador), senao a esfera de exemplo */
function comeca0(){guardado.le().then(function(z){var l=[[z,'guardado'],[window.SININT_BICHO,'arquivo']];for(var i=0;i<l.length;i++)if(l[i][0])try{abre(l[i][0]);mostra(l[i][1]);return}catch(e){if(window.console)console.warn(e.message)}abre(bolinhaExemplo());mostra('exemplo')})}
var local=location.protocol=='file:'||/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
if(local){var s=document.createElement('script');s.src='../cachorro-privado/cachorro-dados.js';s.onload=s.onerror=comeca0;document.body.append(s)}else comeca0();

/* imagens para o pdf: a cena atual (3D ou 2D) em outra posição, sem fundo e sem as sobras em volta */
function foto(p,rx,ry){var a=pe,g={d:S.d,rx:S.rx,ry:S.ry,olha:S.olha},cv=$('tela'),o=document.createElement('canvas'),c=o.getContext('2d');try{pe=p;Object.keys(malhas).forEach(function(k){malhas[k].visible=!p.so||p.so.indexOf(k)>=0});if(olhos)olhos.visible=olhosAqui();forro();S.d=p.d;S.olha=p.o||[0,0,0];S.rx=rx==null?p.rx:rx;S.ry=ry==null?p.ry:ry;S.ver();o.width=cv.width;o.height=cv.height;c.drawImage(cv,0,0)}finally{pe=a;var vis=vista();Object.keys(malhas).forEach(function(k){malhas[k].visible=!vis||vis.indexOf(k)>=0});if(olhos)olhos.visible=olhosAqui();forro();angulo(g,S);S.ver()}
 var w=o.width,h=o.height,b=c.getImageData(0,0,w,h).data,x0=w,x1=0,y0=h,y1=0;for(var y=0;y<h;y++)for(var x=0;x<w;x++)if(b[(y*w+x)*4+3]>8){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}if(x1<x0)return null;
 var q=document.createElement('canvas');q.width=x1-x0+1;q.height=y1-y0+1;q.getContext('2d').drawImage(o,-x0,-y0);return{src:q.toDataURL('image/png'),w:q.width,h:q.height}}
function baixaPdf(){if($('pdf').disabled)return Promise.resolve();return PdfFormato.perguntar().then(function(op){if(op)return geraPdf(op)})}
function geraPdf(op){var b=$('pdf'),t=b.textContent;b.disabled=true;b.textContent='gerando o pdf…';
 var js=function(src){return new Promise(function(ok,nao){var s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=function(){s.remove();nao(Error('arquivo não carregado: '+src))};document.head.append(s)})};
 return PdfFormato.carregar('../',op.formato).then(function(){return window.CachorroPDF||js('js/receita-pdf.js')}).then(function(){return new Promise(function(r){setTimeout(r,30)})})
  .then(function(){var nome=mod>=0&&MOD[mod]?MOD[mod].n:'cores personalizadas',f=function(ry){return foto(INTEIRO,.12,ry)};
   return CachorroPDF.gerar({formato:op.formato,foto:op.foto,bicho:B,cor:cor.slice(),fios:FIOS,modelo:nome,rotulo:rot,olhos:B.olhos?{castanhos:$('castanho').checked,contorno:$('branquinho').checked}:null,fotos:{capa:foto(INTEIRO),frente:f(0),costas:f(Math.PI),direita:f(-Math.PI/2),esquerda:f(Math.PI/2)}}).then(function(doc){doc.save(PdfFormato.arquivo((B.D.nome||B.D.id)+', '+nome+' - receita',op.formato))})})
  .catch(function(e){console.error(e);return caixa({titulo:'não foi possível gerar o pdf',texto:'Tentar novamente. Se o erro continuar, recarregar a página.'})}).then(function(){b.disabled=false;b.textContent=t})}
$('pdf').onclick=baixaPdf;

window.ED={get malhas(){return malhas},cena:function(){return S},get N(){return N},get por(){return por},peca:peca,get PE(){return PE},trechos:function(pc,r){return Bicho.trechos(B,cor,pc,r)},acerta:acerta,get outro(){return B.outro},cor:function(){return cor},get MOD(){return MOD},abre:abre,caixa:caixa,abreArquivo:abreArquivo,get deOnde(){return deOnde}}})();
