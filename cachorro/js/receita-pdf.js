/* receita-pdf.js: a receita de todas as peças em PDF, no layout Sinint (../../assets/pdf-sinint.js).
   bicho: o de Bicho.monta; cor: uma letra de fio por ponto; fios: {letra: {n: nome, c: cor, m: mistura}};
   fotos: {capa, frente, costas, direita, esquerda}, cada uma {src, w, h} ou null. */
(function(raiz){'use strict';
async function gerar(o){
 var B=o.bicho,D=B.D,cor=o.cor,fotos=o.fotos||{},conta={},tintas={};
 cor.forEach(function(k){conta[k]=(conta[k]||0)+1});
 Object.keys(o.fios).forEach(function(k){tintas[k]={nome:o.fios[k].n,cor:o.fios[k].c}});
 var usados=Object.keys(o.fios).filter(function(k){return conta[k]}),nome=D.nome||D.id,pontos=function(n){return n.toLocaleString('pt-BR')+(n==1?' ponto':' pontos')};
 var P=await raiz.PdfSinint.criar({nome:nome,titulo:nome+' · '+o.modelo,credito:D.autora?'uso pessoal · receita base de '+D.autora:'uso pessoal',tintas:tintas});
 var K=P.K,ESQ=P.ESQ,LARG=P.LARG,DIR=P.DIR,COR=P.COR;

 /* 1 · capa */
 P.capa({sub:o.modelo,desenho:function(xc,yc){if(fotos.capa)P.encaixa(fotos.capa,xc-185,yc-190,370,380)}});

 /* 2 · materiais e abreviações */
 P.pagina();P.titulo('materiais e abreviações',null,44);
 var mats=(D.materiais||[]).slice();
 if(o.olhos){mats.push(o.olhos.castanhos?'Olhos castanhos':'Olhos pretos');if(o.olhos.contorno)mats.push('Fio branco para o contorno no canto dos olhos')}
 P.materiais(usados.map(function(k){return{chave:k,uso:pontos(conta[k])}}),mats);
 P.abreviacoes(raiz.Bicho.siglas(B).concat([['R','carreira'],['( ) × N','repita o grupo N vezes'],['(40)','total de pontos']]));
 P.quadro('método','Trabalhe em espiral, sem fechar as carreiras, e marque o 1º ponto. Na troca de cor, a cor nova entra na última laçada do ponto anterior.');

 /* 3 · cores */
 var vs=[['frente','frente'],['costas','costas'],['direita','lado direito'],['esquerda','lado esquerdo']].filter(function(v){return fotos[v[0]]});
 if(vs.length){P.pagina();P.titulo('cores',o.modelo);var LW=(LARG-18)/2,LH=390;
  vs.forEach(function(v,i){var x=ESQ+i%2*(LW+18),y=P.y+Math.floor(i/2)*(LH+16);P.caixa(x,y,LW,LH,24,i%3==0?COR.rosa:COR.claro);P.encaixa(fotos[v[0]],x+24,y+20,LW-48,LH-70);P.texto(v[1],x+LW/2,y+LH-18,'Fredoka',18,{align:'center'})});
  P.y+=Math.ceil(vs.length/2)*(LH+16)+14;P.texto('direita e esquerda são os lados do amigurumi',ESQ,P.y,'Nunito',14);P.y+=20}

 /* 4 · peças: mapa e carreiras */
 function mapa(pc){var R=B.por[pc],n=R.length-1,mx=Math.max.apply(null,R.map(function(l){return l.length})),T=Math.min(26,(LARG-36)/mx),A=Math.min(T*.92,430/n),h=n*A;T=Math.min(T,A/.62);var doc=P.doc,meio=ESQ+36+(LARG-36)/2;
  P.cabe(h+64);var base=P.y+h;
  for(var r=1;r<=n;r++){var l=R[r],y=base-r*A,x0=meio+l.length*T/2;P.texto(r,ESQ,y+A/2+Math.min(13,A)*.35,'NunitoX',Math.min(13,A*.95));
   l.forEach(function(i,k){var x=x0-(k+1)*T,f=o.fios[cor[i]],q=B.N[i],s=q.op=='dim'?'dim':q.op=='aum'||q.op=='tri'?'aum':q.op=='pip'?'pip':'',t=P.tintaSobre(f.c);
    doc.setFillColor(f.c);doc.setDrawColor('#A98792');doc.setLineWidth(.4);doc.rect(x*K,y*K,T*K,A*K,'FD');
    if(f.m){doc.setDrawColor(f.m);doc.setLineWidth(.7);[.25,.5,.75].forEach(function(z){doc.line((x+T*z)*K,(y+A*.15)*K,(x+T*(z+.08))*K,(y+A*.4)*K)})}
    if(s){doc.setDrawColor(t);doc.setFillColor(t);doc.setLineWidth(.9);var a=x+T*.28,b=x+T*.72,c=x+T/2,y1=y+A*(s=='aum'?.34:.68),y2=y+A*(s=='aum'?.68:.34);if(s=='pip')doc.circle(c*K,(y+A/2)*K,T*.16*K,'F');else{doc.line(a*K,y1*K,c*K,y2*K);doc.line(c*K,y2*K,b*K,y1*K)}}})}
  P.y=base+22;var tem=function(ops){return R.some(function(l){return l&&l.some(function(i){return ops.indexOf(B.N[i].op)>=0})})},leg=['Leia da direita para a esquerda e de baixo para cima.'];
  if(tem(['aum','tri']))leg.push('V = aumento.');if(tem(['dim']))leg.push('V invertido = diminuição.');if(tem(['pip']))leg.push('Círculo = pipoca.');P.texto(leg.join(' '),ESQ,P.y,'Nunito',P.cabeEm(leg.join(' '),'Nunito',14,LARG));P.y+=16}
 var pecas=raiz.Bicho.pecasDaReceita(B,cor);
 pecas.forEach(function(p,k){var n=B.por[p.pc].length-1;
  if(!k||P.y+Math.min(430,n*24)+260>P.FIM)P.pagina();else P.y+=26;
  P.titulo(p.nome+(p.lado?', '+p.lado:''),p.faca||null,34);mapa(p.pc);
  p.linhas.forEach(function(x){P.linha(o.rotulo(x),x.trechos.map(function(t){return{cor:t.c,texto:t.t}}),x.total,x.nota,{rotulo:62})})});
 return P.doc}
raiz.CachorroPDF={gerar:gerar}})(window);
