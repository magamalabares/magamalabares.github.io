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
const priv=acha('../../corpinhos-privado/esperado.json','../esperado.json');
const maisTestes=acha('./arquivos.js');if(!priv){console.log('pasta privada: pulado');if(maisTestes)require(maisTestes)({t,igual,E})}else{const d=path.dirname(priv),le=f=>JSON.parse(fs.readFileSync(path.join(d,f),'utf8')),esp=le('esperado.json'),R=le('receitas.json').receitas,V=le('versoes.json').versoes;
  t('exemplo igual ao esperado',()=>igual(mede(E),esp.exemplo));R.forEach(r=>t(r.nome,()=>igual(mede(r),esp.receitas[r.id])));
  V.forEach(v=>t(v.nome,()=>{const {nome,...e}=esp.versoes[v.id];igual(mede(v.rec),e);igual(v.nome,nome)}));
  const extra=path.join(d,'testes','so-privado.js');if(fs.existsSync(extra))require(extra)({t,igual,R,V});if(maisTestes)require(maisTestes)({t,igual,E,R,V})}
console.log(ruim?ruim+' FALHARAM, ':'','passaram '+ok);process.exit(ruim?1:0);
