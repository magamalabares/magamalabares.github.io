/* bicho.js: monta o bicho a partir do arquivo de dados (formato 1, ver README) e escreve a receita. Sem DOM. */
(function(G){'use strict';var V=G.Trama.V;
var OPS=['pb','aum','dim','pip','junta','bx','tri','mpa'];
function confere(D){var e=function(t){throw Error('Arquivo de dados: '+t)},cor=/^#[0-9a-f]{6}$/i,num=function(x){return typeof x=='number'&&isFinite(x)};
 if(!D||typeof D!='object')e('o conteúdo não é do editor de cachorro.');if(D.formato!==1)e('formato '+D.formato+' desconhecido.');
 ['id','pecas','ops','pontos','fios','modelos','vistas','inteiro'].forEach(function(k){if(D[k]==null)e('falta "'+k+'".')});
 if(!/^[a-z0-9-]+$/.test(D.id))e('"id" só com letras minúsculas, números e hífen.');
 var pc={};D.pecas.forEach(function(p,i){if(!p.id||pc[p.id]!=null)e('peça '+i+' sem id ou repetida.');pc[p.id]=i});
 D.pecas.forEach(function(p){if(p.par&&pc[p.par]==null)e('o par de '+p.id+' não existe.')});
 D.ops.forEach(function(o){if(OPS.indexOf(o)<0)e('ponto "'+o+'" desconhecido.')});
 var n=D.pontos.length;if(!n)e('sem pontos.');
 D.pontos.forEach(function(a,i){if(!Array.isArray(a)||a.length!=16)e('ponto '+i+' fora do formato.');if(!D.pecas[a[0]])e('ponto '+i+': peça '+a[0]+' não existe.');if(!(a[1]>=1))e('ponto '+i+': carreira '+a[1]+'.');if(D.ops[a[2]]==null)e('ponto '+i+': ponto '+a[2]+' não existe.');
  if(!(a[5]>=-1&&a[5]<i))e('ponto '+i+': anterior '+a[5]+'.');if(!Array.isArray(a[6])||a[6].some(function(p){return!(p>=0&&p<i)}))e('ponto '+i+': pais.');for(var k=7;k<16;k++)if(!num(a[k]))e('ponto '+i+': posição.')});
 if(D.faces&&(D.faces.length%3||D.faces.some(function(f){return!(f>=0&&f<n)})))e('faces.');
 var fi={};D.fios.forEach(function(f){if(!/^[A-Za-z]$/.test(f.id)||fi[f.id])e('fio "'+f.id+'": o id é uma letra só e não se repete.');if(!cor.test(f.cor)||f.mistura&&!cor.test(f.mistura))e('fio '+f.id+': cor.');fi[f.id]=1});
 if(!D.modelos.length)e('sem modelos.');
 D.modelos.forEach(function(m){if(typeof m.cores!='string'||m.cores.length!=n)e('modelo "'+m.nome+'": precisa de '+n+' cores.');for(var i=0;i<n;i++)if(!fi[m.cores[i]])e('modelo "'+m.nome+'": fio "'+m.cores[i]+'" não existe.')});
 D.vistas.forEach(function(v){if(!v.pecas||!v.pecas.length||v.pecas.concat(v.junto||[]).some(function(p){return pc[p]==null}))e('vista "'+v.nome+'": peças.')});
 if(D.espelho&&(D.espelho.length!=n||D.espelho.some(function(k){return!(k>=0&&k<n)})))e('espelho.');
 if(D.olhos&&(pc[D.olhos.peca]==null||!Array.isArray(D.olhos.itens)))e('olhos.');
 return D}
/* o ponto do outro lado: mesma carreira, na peca par (ou na mesma), refletida no eixo x = eixo.
   A carreira inteira vira de tras para frente com o deslocamento que melhor encaixa, entao o outro lado do outro lado e o proprio ponto. */
function espelha(N,por,PC,ordem){var o=N.map(function(q){return q.id});
 ordem.forEach(function(pc,ip){var par=PC[pc].par||pc,e=PC[pc].eixo||0;if(ordem.indexOf(par)<ip)return;
  por[pc].forEach(function(A,r){var B=(por[par]||[])[r];if(!r||!B||B.length!=A.length)return;var n=A.length,best=0,bd=1/0,c,k;
   for(c=0;c<n;c++){var s=0;for(k=0;k<n&&s<bd;k++){var q=N[A[k]];s+=V.l(V.s(N[B[(c-k+n)%n]].p,[2*e-q.p[0],q.p[1],q.p[2]]))}if(s<bd){bd=s;best=c}}
   for(k=0;k<n;k++){var b=B[(best-k+n)%n];o[A[k]]=b;o[b]=A[k]}})});return o}
function monta(D){confere(D);var PC={},ordem=D.pecas.map(function(p){PC[p.id]=p;return p.id});
 var N=D.pontos.map(function(a,i){var n=a.slice(10,13),t=a.slice(13,16),pc=ordem[a[0]];return{id:i,pc:pc,r:a[1],op:D.ops[a[2]],j:a[3],base:a[4],ant:a[5],pais:a[6],p:a.slice(7,10),n:V.u(n),t:V.u(t),b:V.x(V.u(t),V.u(n)),cor:a[4],fina:!!PC[pc].fina}}),g={P:N,miolo:1};
 var por={};N.forEach(function(q){var l=(por[q.pc]=por[q.pc]||[[]]);(l[q.r]=l[q.r]||[]).push(q.id)});
 Object.keys(por).forEach(function(k){for(var r=1;r<por[k].length;r++)if(!por[k][r])throw Error('Arquivo de dados: '+k+' sem a carreira '+r+'.')});
 var cs={};Object.keys(por).forEach(function(k){var l=por[k][1];cs[k]=V.m(l.reduce(function(a,i){return V.a(a,N[i].p)},[0,0,0]),1/l.length)});g.cdo=function(q){return cs[q.pc]};
 var nome={};D.pecas.forEach(function(p){nome[p.id]=p.nome||p.id});
 return{D:D,N:N,G:g,por:por,PC:PC,ordem:ordem.filter(function(p){return por[p]}),nome:nome,outro:D.espelho?D.espelho.slice():espelha(N,por,PC,ordem),
  modelos:D.modelos,olhos:D.olhos||null,faces:D.faces||[]}}
function idsDe(b,pc){return[].concat.apply([],b.por[pc])}
/* pintar: quais pontos o pincel pega */
function alvos(b,i,pin,espelho){var N=b.N,por=b.por,q=N[i],l=pin=='ponto'?(q.op=='tri'?por[q.pc][q.r].filter(function(k){return N[k].pais[0]==q.pais[0]}):[i]):pin=='carreira'?por[q.pc][q.r]:idsDe(b,q.pc);if(espelho){var m={};l.forEach(function(k){m[k]=1;m[b.outro[k]]=1});l=Object.keys(m).map(Number)}return l}
/* receita: junta os pontos iguais e os grupos que se repetem, quebrando onde a cor troca */
var NO={pb:'pb',aum:'aum',dim:'dim',pip:'pipoca',bx:'pbx',mpa:'mpa',tri:'3 pb no mesmo ponto',junta:'pb pegando os dois lados'};
function corre(ops){var t=[];ops.forEach(function(o){var u=t[t.length-1];if(u&&u[1]==o&&o!='tri')u[0]++;else t.push([1,o])});return t.map(function(x){return x[1]=='tri'?NO.tri:x[0]+' '+NO[x[1]]})}
/* escolhe a escrita com menos pedacos, como nas receitas: 6 pb, (2 pb, 1 dim) x 7, 6 pb */
function escreve(ops){var n=ops.length,m=[];m[n]={c:0,t:[]};for(var i=n-1;i>=0;i--){var best=null,tenta=function(j,c,t){var z=c+m[j].c;if(!best||z<best.c-1e-9)best={c:z,t:[t].concat(m[j].t)}};for(var L=2;L<=9&&i+2*L<=n;L++){var g=ops.slice(i,i+L).join(),k=1;while(i+(k+1)*L<=n&&ops.slice(i+k*L,i+(k+1)*L).join()==g)k++;var r=corre(ops.slice(i,i+L));if(r.length<2)continue;for(var q=k;q>1;q--)tenta(i+q*L,r.length+.4+(ops[i+L-1]=='pb'?.3:0),'('+r.join(', ')+') × '+q)}
  var j=i+1;if(ops[i]!='tri')while(j<n&&ops[j]==ops[i])j++;for(var e=j;e>i;e--)tenta(e,1,corre(ops.slice(i,e))[0]);m[i]=best}return m[0].t.join(', ')}
function trechos(b,cor,pc,r){var N=b.N,l=b.por[pc][r],o=[],i=0;while(i<l.length){var q=N[l[i]],n=q.op=='aum'?2:q.op=='tri'?3:1,c=l.slice(i,i+n).map(function(k){return cor[k]}),um=c.every(function(x){return x==c[0]});if(um)o.push([c[0],q.op]);else c.forEach(function(x,k){o.push([x,'pb',k==0?n:0])});i+=n}
 var g=[];o.forEach(function(x){var u=g[g.length-1];if(u&&u.c==x[0]&&!x[2]&&x[2]!==0&&!u.so)u.ops.push(x[1]);else g.push({c:x[0],ops:[x[1]],so:x[2]!=null,ab:x[2]})});return g.map(function(x){return{c:x.c,t:x.so?'1 pb'+(x.ab?' e, no mesmo ponto,':''):escreve(x.ops)}})}
/* as linhas da receita de uma peca: rotulo, trechos com cor, nota e total */
function linhas(b,cor,pc){var notas=b.PC[pc].notas||{};return b.por[pc].map(function(l,r){if(!r)return null;return{r:r,rotulo:b.N[l[0]].op=='junta'?'Fim':String(r),trechos:trechos(b,cor,pc,r),nota:notas[r]||'',total:l.length}}).filter(Boolean)}
/* cada carreira usa cada ponto da anterior uma vez (o aumento e os 3 no mesmo ponto contam uma).
   Ficam de fora as carreiras que pegam pontos de outra peca e a ultima, que pode ser so meia volta. */
function fecha(b){var N=b.N,falhas=[],juntas=[];Object.keys(b.por).forEach(function(pc){var R=b.por[pc];R.forEach(function(l,r){if(r<2)return;var ant={},usos={},fora=0,dentro=0;R[r-1].forEach(function(i){ant[i]=1;usos[i]=0});
  l.forEach(function(i,k){var q=N[i],u=N[l[k-1]];if(k&&(q.op=='aum'||q.op=='tri')&&u.op==q.op&&u.pais.join()==q.pais.join())return;q.pais.forEach(function(p){if(ant[p])usos[p]++;else if(N[p].pc!=pc)fora++;else dentro++})});
  var aqui=pc+', carreira '+r;if(dentro){falhas.push(aqui+': pega ponto que não é da carreira de baixo');return}if(fora){juntas.push(aqui);return}
  var sem=Object.keys(usos).filter(function(i){return usos[i]==0}).length,dois=Object.keys(usos).filter(function(i){return usos[i]>1}).length;if(dois)falhas.push(aqui+': '+dois+' pontos usados duas vezes');if(sem&&r<R.length-1)falhas.push(aqui+': sobram '+sem+' pontos da carreira de baixo')})});return{falhas:falhas,juntas:juntas}}
/* as peças da receita, na ordem do arquivo: o par só aparece separado quando as cores dos dois lados são diferentes.
   lado: o do bicho, que olha para +z (x positivo é a esquerda dele) */
function pecasDaReceita(b,cor){var o=[],feito={};b.ordem.forEach(function(pc){if(feito[pc])return;feito[pc]=1;var P=b.PC[pc],par=P.par&&b.por[P.par]&&P.par!=pc?P.par:null,L=linhas(b,cor,pc),item={pc:pc,nome:b.nome[pc],faca:P.faca||'',linhas:L};if(!par){o.push(item);return}feito[par]=1;
  var M=linhas(b,cor,par),txt=function(l){return JSON.stringify(l.map(function(x){return[x.trechos,x.total]}))};if(txt(L)==txt(M)){if(!item.faca)item.faca='faça 2';o.push(item);return}
  var mx=function(p){var l=idsDe(b,p);return l.reduce(function(a,i){return a+b.N[i].p[0]},0)/l.length},e=mx(pc)>mx(par);M.forEach(function(x,i){if(!x.nota&&L[i])x.nota=L[i].nota});
  o.push({pc:pc,nome:b.nome[pc],lado:e?'lado esquerdo':'lado direito',faca:'faça 1',linhas:L},{pc:par,nome:b.nome[par],lado:e?'lado direito':'lado esquerdo',faca:'faça 1',linhas:M})});return o}
/* pontos usados na peça toda, para as abreviações */
var SIGLAS={pb:['pb','ponto baixo'],aum:['aum','aumento (2 pb no mesmo ponto)'],dim:['dim','diminuição (2 pontos juntos)'],pip:['pipoca','ponto pipoca'],bx:['pbx','ponto baixíssimo'],mpa:['mpa','meio ponto alto']};
function siglas(b){var tem={};b.N.forEach(function(q){tem[q.op]=1});tem.pb=1;return Object.keys(SIGLAS).filter(function(k){return tem[k]}).map(function(k){return SIGLAS[k]})}
G.Bicho={pecasDaReceita:pecasDaReceita,siglas:siglas,confere:confere,monta:monta,espelha:espelha,alvos:alvos,idsDe:idsDe,corre:corre,escreve:escreve,trechos:trechos,linhas:linhas,fecha:fecha,NO:NO,OPS:OPS}})(typeof window=='undefined'?globalThis:window);
