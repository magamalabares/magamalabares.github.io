/* node testes/testar.js  (ou corpinhos/testes/testar.js no site). Sem instalar nada.
   Sempre testa o corpinho de exemplo. Se achar a pasta privada, confere as receitas de verdade. */
const fs=require('fs'),path=require('path'),aqui=__dirname;
const acha=(...c)=>c.map(x=>path.resolve(aqui,x)).find(x=>fs.existsSync(x));
require(acha('../js/motor.js','../codigo/motor.js'));require(acha('../js/exemplo.js','../codigo/exemplo.js'));const arq=acha('../js/arquivos.js');if(arq)require(arq);const M=globalThis.Motor;
let ok=0,ruim=0;const t=(n,f)=>{try{const r=f();if(r===false)throw Error('deu falso');ok++}catch(e){ruim++;console.log('FALHOU',n,'-',e.message)}};
const igual=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error(JSON.stringify(a)+' diferente de '+JSON.stringify(b))};
const L=x=>{const z=M.ler(x);return[z.usa,z.da]};const recusa=x=>{try{M.ler(x)}catch(e){return true}return false};
t('le grupos',()=>igual(L('2 pb, 1 aum, (4 pb, 1 aum) × 5, 2 pb'),[30,36]));t('x, * e ×',()=>{igual(L('(1 pb, 1 dim) x 6'),[18,12]);igual(L('(1 pb, 1 dim) * 6'),[18,12])});t('total no fim nao conta',()=>igual(L('8 aum (16)'),[8,16]));t('BLO',()=>M.ler('BLO 16 pb').blo);
['4 pb, (2 dim','8 xx','','3'].forEach(x=>t('recusa "'+x+'"',()=>recusa(x)));
t('espalhar por igual, todas as contas de 3 a 60',()=>{for(let a=3;a<=60;a++)for(let b=Math.ceil(a/2);b<=2*a;b++)igual(L(M.equilibra(a,b)),[a,b])});
t('espalhar nao amontoa',()=>{const o=M.ler(M.equilibra(14,24)).ops;let c=0,m=0;o.forEach(x=>{c=x==='aum'?c+1:0;m=Math.max(m,c)});return m<=3});
t('acompanha mantem o bico do pe',()=>igual(M.ler(M.acompanha('6 pb, 4 dim, 6 pb',24)).ops.filter(o=>o==='dim').length,4));
const mede=r=>{const c=M.confere(r),J=M.junta(r,c.L,M.forma(r,c.L)),m=J.med,cm=x=>+(x*r.mm/10).toFixed(1),carr={},tipos={};r.pecas.forEach(p=>{carr[p.id]=[];c.L.filter(x=>x.peca===p.id).forEach(x=>{for(let i=x.de;i<=x.ate;i++)carr[p.id].push(x.da)})});c.L.forEach(x=>{if(!x.uniao)x.ops.forEach(o=>tipos[o]=(tipos[o]||0)+x.row.rep)});if(J.pts.some(q=>[...q.p,...q.b,...q.n,...q.t].some(v=>!isFinite(v))))throw Error('ponto sem posicao');return{fecha:c.ok,carreiras:carr,tipos,cm:{altura:cm(m.alt),ombros:cm(m.omb),cintura:cm(m.cin),quadril:cm(m.quad)}}};
const clone=o=>JSON.parse(JSON.stringify(o)),E=globalThis.EXEMPLO;
t('exemplo fecha',()=>mede(E).fecha);
t('receita quebrada aponta a carreira',()=>{const r=clone(E);r.pecas[0].R[4].t='4 pb';const x=M.confere(r).L.find(x=>x.erro);igual([M.confere(r).ok,x.peca,x.de],[false,'perna',5])});
t('cada ponto nasce de quem existe embaixo',()=>{const c=M.confere(E),T=M.forma(E,c.L);for(const k in T)T[k].P.forEach(q=>{if(q.op==='corr'||!q.pais.length)return;if(q.pais.length!==(q.op==='dim'?2:1))throw Error('pais')})});
t('diminuicao so de um lado leva o pe para a frente',()=>{const c=M.confere(E),S=M.forma(E,c.L).tronco,z=l=>l.reduce((a,i)=>a+S.P[i].p[2]/l.length,0),a=S.aneis.perna;return z(a[2])>z(a[a.length-1])+.3});
/* corpo inventado so para o teste: cabeca de baixo para cima com encaixe, uniao sem correntinhas, borda em pbx e passos finais */
const NOVO=()=>{let n=0;const r=(t,rep,x)=>Object.assign({id:'t'+(++n),t,rep:rep||1,cor:0},x),enc=[r('6 pb no am'),r('6 aum'),r('12 pb',3)],olho=r('24 pb',5),peito=r('16 pb',2);
  return{id:'teste-cima',nome:'teste',mm:4,cores:[['a','#ffffff']],rosto:{nariz:true,corSobr:'#222222'},materiais:['Fio'],montagem:['Costure.'],pecas:[
    {id:'perna',nome:'pernas',vezes:'faça 2',ini:{t:'am'},R:[r('5 pb no am'),r('5 aum'),r('BLO 10 pb',1,{aba:'pbx'}),r('10 pb')]},
    {id:'corpo',nome:'corpo',vezes:'faça 1',ini:{t:'uniao',n:0,antes:3,id:'tU',nota:'Una.'},R:[r('(8 pb, 1 dim) × 2'),r('(7 pb, 1 dim) × 2'),peito,r('(2 pb, 1 dim) × 4'),r('12 pb',3),r('6 dim')],fim:[{r:'fechar',t:'Arremate.'}]},
    {id:'cabeca',nome:'cabeça',vezes:'faça 1',sentido:'cima',ini:{t:'am'},R:[...enc,r('BLO (1 pb, 1 aum) × 6'),r('(2 pb, 1 aum) × 6'),olho,r('(2 pb, 1 dim) × 6'),r('(1 pb, 1 dim) × 6'),r('6 dim')],dentro:enc.map(x=>x.id)},
    {id:'braco',nome:'braços',vezes:'faça 2',ini:{t:'am'},pose:'curto',R:[r('6 pb no am'),r('6 pb',4)]},{id:'orelha',nome:'orelhas',vezes:'faça 2',dist:4,ini:{t:'am'},R:[r('3 pb no am')]}],
    braco:{l:peito.id,k:1},olhos:{ref:{l:olho.id,k:2},dist:3,mm:8},sobr:{alt:3,desce:1,meio:4,larg:2}}};
if(globalThis.Arquivos){const A=globalThis.Arquivos,junta=r=>{const c=M.confere(r);return{c,J:M.junta(r,c.L,M.forma(r,c.L))}};
  t('receita de baixo para cima fecha',()=>mede(NOVO()).fecha);
  t('os campos novos passam pela conferencia sem se perder',()=>{const r=A.confereReceita(NOVO()),p=id=>r.pecas.find(p=>p.id===id);igual([p('corpo').ini.n,p('corpo').ini.antes,p('corpo').ini.nota,p('corpo').fim,p('cabeca').sentido,p('orelha').dist,p('perna').R[2].aba,r.materiais,r.montagem,r.rosto.corSobr],[0,3,'Una.',[{r:'fechar',t:'Arremate.'}],'cima',4,'pbx',['Fio'],['Costure.'],'#222222']);igual(A.confereReceita(r),r)});
  t('orelha com desce fica mais baixa, na cabeca de cima para baixo e na de baixo para cima',()=>{[E,NOVO()].forEach(b=>{const y=d=>{const r=clone(b),o=r.pecas.find(p=>p.id==='orelha');o.dist=4;o.desce=d;const q=junta(A.confereReceita(r)).J.pts.filter(q=>q.pc==='orelha');return q.reduce((a,p)=>a+p.p[1]/q.length,0)};if(!(y(1)<y(0)))throw Error(b.nome)})});
  t('cabeca redonda: topo e pescoco estreitos, carreiras em ordem, e entra levanta a cabeca',()=>{const f=(x)=>{const r=clone(E);Object.assign(r.pecas.find(p=>p.id==='cabeca'),x);const {J}=junta(A.confereReceita(r)),q=J.pts.filter(q=>q.pc==='cabeca'),n=Math.max(...q.map(p=>p.r)),l=[];for(let k=1;k<=n;k++){const a=q.filter(p=>p.r===k);l.push([a.reduce((s,p)=>s+p.p[1]/a.length,0),Math.max(...a.map(p=>Math.abs(p.p[0])))])}return{l,alt:J.med.alt}},a=f({redonda:.9}).l,m=Math.max(...a.map(x=>x[1]));
    for(let i=1;i<a.length;i++)if(a[i][0]>a[i-1][0]+.01)throw Error('a R'+(i+1)+' subiu');if(!(a[0][1]<m*.5&&a[a.length-1][1]<m*.7))return false;return f({entra:2}).alt>f({entra:5}).alt});
  t('manchas do blush: aos pares fora do meio, uma so no meio, e peca desconhecida e recusada',()=>{const r=NOVO();r.blush=[{r:8,pt:3,alt:1,larg:1,f:.5},{r:8,pt:0,alt:1,larg:1,f:.5},{peca:'braco',de:1,ate:1,f:.4}];const {J}=junta(A.confereReceita(r));igual([J.ex.manchas.length,J.ex.blush.length],[3,3]);r.blush[2].peca='asa';try{A.confereReceita(r)}catch(e){return /blush/.test(e.message)}return false});
  t('uniao sem correntinhas soma as duas pernas',()=>igual(M.confere(NOVO()).L.find(x=>x.uniao).da,20));
  t('cabeca de baixo para cima: a ultima carreira e o topo e o encaixe nao aparece',()=>{const {J}=junta(NOVO()),q=J.pts.filter(q=>q.pc==='cabeca'),y=r=>{const l=q.filter(p=>p.r===r);return l.reduce((a,p)=>a+p.p[1]/l.length,0)},rs=q.map(p=>p.r),a=Math.min(...rs),b=Math.max(...rs);if(a!==6)throw Error('comeca na R'+a);for(let r=a;r<b;r++)if(y(r+1)<y(r)-.01)throw Error('a R'+(r+1)+' desceu')});
  t('sobrancelha acima dos olhos, orelhas uma de cada lado',()=>{const {J}=junta(NOVO());if(!J.ex.sobr.every(l=>l.every(o=>o.p[1]>J.ex.olhos[0].p[1])))return false;const x=J.pts.filter(q=>q.pc==='orelha').map(q=>q.p[0]);return x.length>=6&&x.filter(v=>v>0).length*2===x.length})}
const priv=acha('../../corpinhos-privado/esperado.json','../esperado.json');
const maisTestes=acha('./arquivos.js');if(!priv){console.log('pasta privada: pulado');if(maisTestes)require(maisTestes)({t,igual,E})}else{const d=path.dirname(priv),le=f=>JSON.parse(fs.readFileSync(path.join(d,f),'utf8')),esp=le('esperado.json'),R=le('receitas.json').receitas,V=le('versoes.json').versoes;
  t('exemplo igual ao esperado',()=>igual(mede(E),esp.exemplo));R.forEach(r=>t(r.nome,()=>igual(mede(r),esp.receitas[r.id])));
  V.forEach(v=>t(v.nome,()=>{const {nome,...e}=esp.versoes[v.id];igual(mede(v.rec),e);igual(v.nome,nome)}));
  const extra=path.join(d,'testes','so-privado.js');if(fs.existsSync(extra))require(extra)({t,igual,R,V});if(maisTestes)require(maisTestes)({t,igual,E,R,V})}
console.log(ruim?ruim+' FALHARAM, ':'','passaram '+ok);process.exit(ruim?1:0);
