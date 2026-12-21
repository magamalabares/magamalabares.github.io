/* chamado por testar.js: abrir, conferir, juntar e exportar arquivos */
module.exports = ({ t, igual, E, R, V }) => {
  const A = globalThis.Arquivos, clone = o => JSON.parse(JSON.stringify(o)), so = f => { const r = clone(E); f(r); return r; };
  const recusa = (n, f, re) => t('recusa ' + n, () => { try { A.confereReceita(so(f)); } catch (e) { if (!re.test(e.message)) throw Error('recado: ' + e.message); return true; } return false; });
  const versao = (id, nome, f) => ({ id, receita: E.id, nome, rec: so(f || (() => {})) }), arq = V => JSON.stringify({ formato: 'corpinhos-versoes-1', versoes: V });
  t('a receita conferida da a mesma conta', () => { const r = A.confereReceita(E), M = globalThis.Motor; igual(M.confere(r).L.map(x => x.da), M.confere(E).L.map(x => x.da)); igual(A.confereReceita(r), r); });
  recusa('peca desconhecida', r => r.pecas.push({ id: 'rabo', nome: 'Rabinho', ini: { t: 'am' }, R: [{ id: 'z1', t: '6 pb no am' }] }), /peça desconhecida: “Rabinho”/);
  recusa('receita sem bracos', r => { r.pecas = r.pecas.filter(p => p.id !== 'braco'); }, /não tem os braços/);
  recusa('cor que nao e cor', r => { r.cores[0][1] = 'url(x)'; }, /cor do fio 1/);
  recusa('duas carreiras com a mesma id', r => { r.pecas[0].R[1].id = r.pecas[0].R[0].id; }, /mesma identificação/);
  recusa('identificacao com aspas', r => { r.pecas[0].R[1].id = '"]<b>'; }, /identificação/);
  recusa('repeticao absurda', r => { r.pecas[0].R[1].rep = 1e9; }, /carreira 2/);
  recusa('cor da carreira fora da lista', r => { r.pecas[0].R[1].cor = 99; }, /cor da carreira|cor d/);
  t('conta que nao fecha pode ser guardada', () => { A.confereReceita(so(r => { r.pecas[0].R[4].t = '4 pb'; })); });
  t('cabeca sem carreiras escondidas', () => igual(A.confereReceita(so(r => { delete r.pecas[2].dentro; })).pecas[2].dentro, []));
  ['oi', '[]', '{"a":1}', 'null', '3'].forEach(x => t('arquivo estranho ' + x, () => { try { A.le(x); } catch (e) { return /não é um arquivo/.test(e.message); } return false; }));
  t('arquivo com uma ruim aproveita as boas', () => { const d = A.le(arq([versao('a', 'Boa'), versao('b', 'Ruim', r => { r.pecas[0].id = 'asa'; })])); igual([d.versoes.length, d.recusas.length], [1, 1]); if (!/Ruim/.test(d.recusas[0])) throw Error(d.recusas[0]); });
  const tem = A.le(arq([versao('a', 'Uma'), versao('b', 'Outra')])).versoes;
  t('exportar e importar de volta nao muda nada', () => { const c = A.compara(tem, A.le(A.escreveVersoes(tem)).versoes); igual([c.novas.length, c.duvidas.length, c.iguais], [0, 0, 2]); });
  t('versao mudada vira duvida e nao troca sozinha', () => { const antes = JSON.stringify(tem), chega = A.le(arq([versao('b', 'Outra', r => { r.mm = 4; }), versao('c', 'Nova')])).versoes, c = A.compara(tem, chega); igual([c.novas.map(x => x.id), c.duvidas.map(x => x.id)], [['c'], ['b']]); igual(JSON.stringify(tem), antes); });
  t('guardar as duas e abrir de novo nao duplica', () => { const chega = A.le(arq([versao('b', 'Outra', r => { r.mm = 4; })])).versoes, c = A.compara(tem, chega); let n = 0; const junto = [...tem, ...A.copias(c.duvidas, () => 'novo' + (n++))]; igual(junto.map(x => x.nome), ['Uma', 'Outra', 'Outra (do arquivo)']); igual(A.compara(junto, chega).iguais, 1); });
  if (R) {
    t('as receitas guardadas passam sem mudar a forma', () => R.forEach(r => { const M = globalThis.Motor, a = A.confereReceita(r), f = x => { const c = M.confere(x); return M.junta(x, c.L, M.forma(x, c.L)).med; }; igual(f(a), f(r)); }));
    t('as versoes guardadas passam', () => { const d = A.le(JSON.stringify({ versoes: V })); igual([d.versoes.length, d.recusas], [V.length, []]); });
  }
};
