/* receita-pdf.js: a receita de todas as peças em PDF, no layout Sinint (../../assets/pdf-sinint.js).
   bicho: o de Bicho.monta; cor: uma letra de fio por ponto; fios: {letra: {n: nome, c: cor, m: mistura}};
   fotos: {capa, frente, costas, direita, esquerda}, cada uma {src, w, h} ou null.
   formato: 'retrato' ou 'paisagem' (layout Sinint), 'celular' ou 'computador' (compactos, ../../assets/pdf-modelo.js, com o.foto opcional na capa). */
(function(raiz){'use strict';
var ABREV=[['R','carreira'],['( ) × N','repita o grupo N vezes'],['(40)','total de pontos']],METODO='Trabalhe em espiral, sem fechar as carreiras, e marque o 1º ponto. Na troca de cor, a cor nova entra na última laçada do ponto anterior.';
var VISTAS=[['frente','frente'],['costas','costas'],['direita','lado direito'],['esquerda','lado esquerdo']];
function materiais(o){var m=(o.bicho.D.materiais||[]).slice();if(o.olhos){m.push(o.olhos.castanhos?'Olhos castanhos':'Olhos pretos');if(o.olhos.contorno)m.push('Fio branco para o contorno no canto dos olhos')}return m}

/* mapa de uma peça: T e A são a largura e a altura do ponto; h é a altura do mapa. Desenha na folha ou numa imagem */
function medeMapa(o,pc,larg,teto,num){num=num||13;var esq=36*num/13;var R=o.bicho.por[pc],n=R.length-1,mx=Math.max.apply(null,R.map(function(l){return l.length})),T=Math.min(26,(larg-esq)/mx),A=Math.min(T*.92,teto/n);return{num:num,esq:esq,n:n,mx:mx,A:A,h:n*A,T:Math.min(T,A/.62)}}
function desenhaMapa(P,o,pc,m,x0,larg,base){var B=o.bicho,cor=o.cor,R=B.por[pc],n=m.n,T=m.T,A=m.A,K=P.K,doc=P.doc,meio=x0+m.esq+(larg-m.esq)/2;
  for(var r=1;r<=n;r++){var l=R[r],y=base-r*A,xl=meio+l.length*T/2;P.texto(r,x0,y+A/2+Math.min(m.num,A)*.35,'NunitoX',Math.min(m.num,A*.95));
   l.forEach(function(i,k){var x=xl-(k+1)*T,f=o.fios[cor[i]],q=B.N[i],s=q.op=='dim'?'dim':q.op=='aum'||q.op=='tri'?'aum':q.op=='pip'?'pip':'',t=P.tintaSobre(f.c);
    doc.setFillColor(f.c);doc.setDrawColor('#A98792');doc.setLineWidth(.4);doc.rect(x*K,y*K,T*K,A*K,'FD');
    if(f.m){doc.setDrawColor(f.m);doc.setLineWidth(.7);[.25,.5,.75].forEach(function(z){doc.line((x+T*z)*K,(y+A*.15)*K,(x+T*(z+.08))*K,(y+A*.4)*K)})}
    if(s){doc.setDrawColor(t);doc.setFillColor(t);doc.setLineWidth(.9);var a=x+T*.28,b=x+T*.72,c=x+T/2,y1=y+A*(s=='aum'?.34:.68),y2=y+A*(s=='aum'?.68:.34);if(s=='pip')doc.circle(c*K,(y+A/2)*K,T*.16*K,'F');else{doc.line(a*K,y1*K,c*K,y2*K);doc.line(c*K,y2*K,b*K,y1*K)}}})}}
function legenda(o,pc){var B=o.bicho,R=B.por[pc];var tem=function(ops){return R.some(function(l){return l&&l.some(function(i){return ops.indexOf(B.N[i].op)>=0})})},leg=['Leia da direita para a esquerda e de baixo para cima.'];
  if(tem(['aum','tri']))leg.push('V = aumento.');if(tem(['dim']))leg.push('V invertido = diminuição.');if(tem(['pip']))leg.push('Círculo = pipoca.');return leg.join(' ')}

async function gerar(o){
 if(o.formato=='celular'||o.formato=='computador')return(await raiz.PdfModelo.gerar(await compacta(o),o.formato)).doc;
 var deitado=o.formato=='paisagem';
 var B=o.bicho,D=B.D,cor=o.cor,fotos=o.fotos||{},conta={},tintas={};
 cor.forEach(function(k){conta[k]=(conta[k]||0)+1});
 Object.keys(o.fios).forEach(function(k){tintas[k]={nome:o.fios[k].n,cor:o.fios[k].c}});
 var usados=Object.keys(o.fios).filter(function(k){return conta[k]}),nome=D.nome||D.id,pontos=function(n){return n.toLocaleString('pt-BR')+(n==1?' ponto':' pontos')};
 var P=await raiz.PdfSinint.criar({nome:nome,titulo:nome+' · '+o.modelo,credito:D.autora?'uso pessoal · receita base de '+D.autora:'uso pessoal',tintas:tintas,deitado:deitado});
 var ESQ=P.ESQ,LARG=P.LARG,COR=P.COR;

 /* 1 · capa */
 P.capa({sub:o.modelo,desenho:function(xc,yc){if(fotos.capa)P.encaixa(fotos.capa,xc-185,yc-190,370,380)}});

 /* 2 · materiais e abreviações */
 P.pagina();P.titulo('materiais e abreviações',null,44);if(deitado)P.colunas(2);
 P.materiais(usados.map(function(k){return{chave:k,uso:pontos(conta[k])}}),materiais(o));
 if(deitado)P.quadro('método',METODO);
 P.abreviacoes(raiz.Bicho.siglas(B).concat(ABREV));
 if(!deitado)P.quadro('método',METODO);P.colunas(1);

 /* 3 · cores */
 var vs=VISTAS.filter(function(v){return fotos[v[0]]});
 if(vs.length){P.pagina();P.titulo('cores',o.modelo);var nc=deitado?vs.length:2,LW=(LARG-18*(nc-1))/nc,LH=deitado?Math.min(500,90+Math.max.apply(null,vs.map(function(v){var f=fotos[v[0]];return f.h*Math.min((LW-48)/f.w,410/f.h)}))):390;
  vs.forEach(function(v,i){var x=ESQ+i%nc*(LW+18),y=P.y+Math.floor(i/nc)*(LH+16);P.caixa(x,y,LW,LH,24,i%3==0?COR.rosa:COR.claro);P.encaixa(fotos[v[0]],x+24,y+20,LW-48,LH-(deitado?80:70));P.texto(v[1],x+LW/2,y+LH-18,'Fredoka',18,{align:'center'})});
  P.y+=Math.ceil(vs.length/nc)*(LH+16)+14;P.texto('direita e esquerda são os lados do amigurumi',ESQ,P.y,'Nunito',14);P.y+=20}

 /* 4 · peças: mapa e carreiras */
 function mapa(pc){var m=medeMapa(o,pc,P.LARG,deitado?380:430);P.cabe(m.h+64);var base=P.y+m.h;desenhaMapa(P,o,pc,m,P.ESQ,P.LARG,base);
  P.y=base+22;var t=legenda(o,pc);if(P.LARG<600)P.quebra(t,'Nunito',14,P.LARG).forEach(function(q,i){if(i)P.y+=19;P.texto(q,P.ESQ,P.y,'Nunito',14)});else P.texto(t,P.ESQ,P.y,'Nunito',P.cabeEm(t,'Nunito',14,P.LARG));P.y+=16}
 var pecas=raiz.Bicho.pecasDaReceita(B,cor);
 pecas.forEach(function(p,k){var n=B.por[p.pc].length-1;
  if(deitado){/* duas colunas; a peça de carreiras longas usa a largura toda no mapa */
   var larga=medeMapa(o,p.pc,473,380).T<11;if(!k)P.pagina();else P.y+=26;if(larga)P.colunas(1);else P.colunas(2);
   P.cabe(Math.min(P.FIM-P.TOPO,medeMapa(o,p.pc,P.LARG,380).h+165))}
  else if(!k||P.y+Math.min(430,n*24)+260>P.FIM)P.pagina();else P.y+=26;
  P.titulo(p.nome+(p.lado?', '+p.lado:''),p.faca||null,34);mapa(p.pc);if(deitado)P.colunas(2);
  p.linhas.forEach(function(x){P.linha(o.rotulo(x),x.trechos.map(function(t){return{cor:t.c,texto:t.t}}),x.total,x.nota,{rotulo:62})})});
 return P.doc}

/* a mesma receita no formato que pdf-modelo.js recebe */
async function compacta(o){
 var B=o.bicho,D=B.D,cor=o.cor,fotos=o.fotos||{},conta={},tintas={},S=raiz.PdfSinint,pontos=function(n){return n.toLocaleString('pt-BR')+(n==1?' ponto':' pontos')};
 cor.forEach(function(k){conta[k]=(conta[k]||0)+1});var usados=Object.keys(o.fios).filter(function(k){return conta[k]});
 usados.forEach(function(k){tintas[k]={nome:o.fios[k].n,cor:o.fios[k].c}});
 var pecas=raiz.Bicho.pecasDaReceita(B,cor),graficos=[],nome=function(p){return p.nome+(p.lado?', '+p.lado:'')};
 for(var i=0;i<pecas.length;i++){var p=pecas[i],mx=medeMapa(o,p.pc,1e4,1e4).mx,num=Math.max(13,Math.min(22,(36+mx*26)/41)),W=36*num/13+mx*26,m=medeMapa(o,p.pc,W,1e4,num),T=await S.tela(W,m.h+4,Math.min(3,1500/W,2400/(m.h+4)),tintas);
  desenhaMapa(T,o,p.pc,m,0,W,m.h+2);graficos.push({titulo:nome(p),etiqueta:'mapa',img:T.pronta(),texto:legenda(o,p.pc)})}
 return{nome:D.nome||D.id,sub:o.modelo,credito:D.autora?'uso pessoal · receita base de '+D.autora:'uso pessoal',foto:o.foto||null,capa:fotos.capa||graficos[0].img,
  etiquetas:[usados.length==1?'1 cor':usados.length+' cores',pontos(cor.length)],
  cores:usados.map(function(k){return{sinal:k,nome:o.fios[k].n,cor:o.fios[k].c,uso:pontos(conta[k])}}),
  materiais:materiais(o),abreviacoes:raiz.Bicho.siglas(B).concat(ABREV),metodo:METODO,
  vistas:VISTAS.filter(function(v){return fotos[v[0]]}).map(function(v){return{nome:v[1],img:fotos[v[0]]}}),medidas:[],recado:VISTAS.some(function(v){return fotos[v[0]]})?'Direita e esquerda são os lados do amigurumi.':'',graficos:graficos,
  pecas:pecas.map(function(p){return{nome:nome(p),vezes:p.faca||'',arte:null,inicio:[],fim:[],linhas:p.linhas.map(function(x){return{rotulo:o.rotulo(x),partes:x.trechos.map(function(t){return{cor:t.c,texto:t.t}}),total:x.total,nota:x.nota||''}})}}),montagem:[]}}
raiz.CachorroPDF={gerar:gerar}})(window);
