/* Pacote .zip com os dados das utilidades. O cursor.js chama este arquivo quando alguém abre um pacote em Configurações.
   Cada arquivo é reconhecido pelo formato, em qualquer pasta do .zip, conferido pela própria utilidade
   e guardado onde a página dela procura. O resto do .zip é ignorado. Nada sai do navegador. */
(G => {
  "use strict";
  const MAIOR = 40e6;
  const cai = texto => { throw Error(texto); };
  const conta = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
  const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  /* ---------- .zip: só o índice é lido inteiro; os arquivos saem um por um ---------- */
  async function indice(zip) {
    const fim = new DataView(await zip.slice(Math.max(0, zip.size - 65557)).arrayBuffer());
    let k = fim.byteLength - 22;
    while (k >= 0 && fim.getUint32(k, true) !== 0x06054b50) k--;
    if (k < 0) cai("o arquivo selecionado não é um .zip.");
    const quantos = fim.getUint16(k + 10, true), tamanho = fim.getUint32(k + 12, true), comeco = fim.getUint32(k + 16, true);
    const d = new DataView(await zip.slice(comeco, comeco + tamanho).arrayBuffer()), lista = [], letras = new TextDecoder();
    for (let i = 0, p = 0; i < quantos; i++) {
      if (p + 46 > d.byteLength || d.getUint32(p, true) !== 0x02014b50) cai("o arquivo .zip está incompleto ou corrompido.");
      const nome = d.getUint16(p + 28, true);
      lista.push({
        nome: letras.decode(new Uint8Array(d.buffer, p + 46, nome)), senha: !!(d.getUint16(p + 8, true) & 1), metodo: d.getUint16(p + 10, true),
        guardado: d.getUint32(p + 20, true), tamanho: d.getUint32(p + 24, true), onde: d.getUint32(p + 42, true)
      });
      p += 46 + nome + d.getUint16(p + 30, true) + d.getUint16(p + 32, true);
    }
    return lista;
  }
  async function texto(zip, a) {
    if (a.senha) cai("O arquivo .zip tem senha. Selecionar um pacote sem senha.");
    const c = new DataView(await zip.slice(a.onde, a.onde + 30).arrayBuffer());
    if (c.byteLength < 30 || c.getUint32(0, true) !== 0x04034b50) cai("o arquivo .zip está incompleto ou corrompido.");
    const de = a.onde + 30 + c.getUint16(26, true) + c.getUint16(28, true), dados = zip.slice(de, de + a.guardado);
    if (a.metodo === 0) return dados.text();
    if (a.metodo !== 8) cai("o arquivo .zip usa uma compactação que o navegador não abre.");
    return new Response(dados.stream().pipeThrough(new DecompressionStream("deflate-raw"))).text();
  }

  /* ---------- o que é cada arquivo ---------- */
  async function separar(zip) {
    const s = { gatinhos: [], modelos: [], cachorro: [], receitas: [], versoes: [], escudos: [] };
    for (const a of await indice(zip)) {
      const nome = a.nome.split("/").pop();
      if (nome.startsWith(".") || !/(\.json|-dados\.js)$/i.test(nome) || a.tamanho > MAIOR) continue;
      const t = await texto(zip, a);
      let j; try { j = JSON.parse(/\.js$/i.test(nome) ? t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1) : t.replace(/^\uFEFF/, "")); } catch { continue; }
      if (!j || typeof j !== "object") continue;
      if (/^gatinhos-receita\//.test(j.formato)) s.gatinhos.push(j);
      else if (j.formato === "gatinhos-modelos/1" && Array.isArray(j.modelos)) s.modelos.push(...j.modelos);
      else if (j.formato === 1 && j.pontos && j.pecas) s.cachorro.push(j);
      else if (/^corpinhos-(receitas|versoes)-1$/.test(j.formato)) (j.formato.includes("receitas") ? s.receitas : s.versoes).push(t.replace(/^\uFEFF/, ""));
      else if (j.formato === "escudos-prontos-1" && Array.isArray(j.escudos)) s.escudos.push(j);
    }
    return s;
  }

  /* ---------- onde cada página guarda ---------- */
  const pega = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const poe = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { cai("o navegador não permitiu salvar os dados."); } };
  const noBanco = dados => new Promise((ok, nao) => {   // o mesmo banco do cachorro/js/editor.js
    const r = indexedDB.open("mg-cachorro", 1);
    setTimeout(() => nao(Error("sem resposta")), 5000);
    r.onupgradeneeded = () => r.result.createObjectStore("dados");
    r.onerror = () => nao(r.error);
    r.onsuccess = () => {
      const t = r.result.transaction("dados", "readwrite");
      t.objectStore("dados").put(dados, "mg-cachorro-dados");
      t.oncomplete = () => { r.result.close(); ok(); };
      t.onerror = t.onabort = () => { r.result.close(); nao(t.error); };
    };
  });

  function gatinhos(s, avisos) {
    const R = G.GatinhosReceita, antes = pega("mg-gatinhos-receita");
    const receita = s.gatinhos.length ? R.validar(s.gatinhos[0]) : antes && antes.receita;
    if (!receita) cai("o pacote contém os modelos, mas não contém a receita.");
    const modelos = [];
    for (const m of s.modelos) {
      if (!m || m.receita !== receita.id) { avisos.push(`editor de cores: gato: “${m && m.nome || "sem nome"}” pertence a outra receita.`); continue; }
      try { const x = R.conferirModelo(receita, m); if (!modelos.some(y => igual(x, y))) modelos.push(x); } catch (e) { avisos.push(`editor de cores: gato: ${e.message}`); }
    }
    const prontos = modelos.length || !antes || !antes.receita || antes.receita.id !== receita.id ? modelos : antes.modelos || [];
    poe("mg-gatinhos-receita", { receita, modelos: prontos });
    return `receita “${receita.nome || receita.id}”` + (modelos.length ? ` e ${conta(modelos.length, "modelo", "modelos")}` : "");
  }

  async function cachorro(s) {
    const dados = s.cachorro[0]; G.Bicho.monta(dados);
    try { await noBanco(dados); try { localStorage.removeItem("mg-cachorro-dados"); } catch {} } catch { poe("mg-cachorro-dados", dados); }
    return `“${dados.nome || dados.id}” e ${conta(dados.modelos.length, "modelo", "modelos")}`;
  }

  /* A receita original vem do pacote. Uma versão que já existe com outro conteúdo fica como está, e a do pacote entra como cópia. */
  function corpinhos(s, avisos) {
    const A = G.Arquivos, CH = "mg-corpinhos-", chega = { receitas: [], versoes: [] };
    for (const t of [...s.receitas, ...s.versoes]) {
      const d = A.le(t); chega.receitas.push(...d.receitas); chega.versoes.push(...d.versoes); avisos.push(...d.recusas.map(x => "editor de corpo de amigurumi: " + x));
    }
    const lista = k => { const l = pega(CH + k); return Array.isArray(l) ? l : []; };
    const R = lista("receitas"), V = lista("versoes"), r = A.compara(R, chega.receitas), v = A.compara(V, chega.versoes);
    if (r.duvidas.length) {   // quem estava com a original aberta, sem mudanças, passa para a original nova
      const trocadas = R.filter(x => r.duvidas.some(y => y.id === x.id));
      poe(CH + "rascunhos", lista("rascunhos").filter(([id, rec]) => !trocadas.some(x => x.id === id && igual(x, rec))));
    }
    let n = 0; const id = () => "v" + Date.now().toString(36) + n++;
    if (r.novas.length || r.duvidas.length) poe(CH + "receitas", [...A.troca(R, r.duvidas), ...r.novas]);
    if (v.novas.length || v.duvidas.length) poe(CH + "versoes", [...V, ...v.novas, ...A.copias(v.duvidas, id)]);
    if (v.duvidas.length) avisos.push(`editor de corpo de amigurumi: ${v.duvidas.map(x => `“${x.nome}”`).join(", ")} ${v.duvidas.length > 1 ? "já existiam com alterações. As versões do pacote foram salvas como cópias" : "já existia com alterações. A versão do pacote foi salva como cópia"}.`);
    const partes = [chega.receitas.length && conta(chega.receitas.length, "receita", "receitas"), chega.versoes.length && conta(chega.versoes.length, "versão", "versões")].filter(Boolean);
    if (!partes.length) cai("nenhuma receita pôde ser importada.");
    return partes.join(" e ");
  }

  /* Um escudo com o mesmo id é trocado pelo do pacote; os outros continuam. */
  function escudos(s) {
    const P = G.EscudosProntos, chega = s.escudos.flatMap(P.conferir), porId = new Map(P.ler().map(e => [e.id, e]));
    chega.forEach(e => porId.set(e.id, e));
    P.guardar({ formato: "escudos-prontos-1", escudos: [...porId.values()] });
    return `${conta(chega.length, "escudo pronto", "escudos prontos")} (${chega.map(e => `“${e.nome}”`).join(", ")})`;
  }

  const UTILIDADES = [
    { pasta: "gatinhos", nome: "editor de cores: gato", tem: s => s.gatinhos.length || s.modelos.length, guardar: gatinhos, usa: [["GatinhosReceita", "gatinhos/js/receita.js"]] },
    { pasta: "cachorro", nome: "editor de cores: cachorro", tem: s => s.cachorro.length, guardar: cachorro, usa: [["Trama", "cachorro/js/trama.js"], ["Bicho", "cachorro/js/bicho.js"]] },
    { pasta: "corpinhos", nome: "editor de corpo de amigurumi", tem: s => s.receitas.length || s.versoes.length, guardar: corpinhos, usa: [["Motor", "corpinhos/js/motor.js"], ["Arquivos", "corpinhos/js/arquivos.js"]] },
    { pasta: "escudos", nome: "gerador de escudos", tem: s => s.escudos.length, guardar: escudos, usa: [["EscudosProntos", "escudos/js/prontos.js"]] }
  ];
  const script = url => new Promise((ok, nao) => {
    const e = document.createElement("script"); e.src = url; e.onload = ok; e.onerror = () => nao(Error("a página não foi carregada por completo. Recarregar e tentar novamente.")); document.head.append(e);
  });

  /* raiz: endereço do site. Devolve o que entrou, [{pasta, nome, texto}], e os avisos. */
  async function abrir(zip, raiz) {
    const s = await separar(zip), entrou = [], avisos = [], achou = UTILIDADES.filter(u => u.tem(s));
    if (!achou.length) cai("o arquivo .zip não tem dados das ferramentas deste site.");
    for (const u of achou) try {
      for (const [nome, arquivo] of u.usa) if (!G[nome]) await script(raiz + arquivo);
      entrou.push({ pasta: u.pasta, nome: u.nome, texto: await u.guardar(s, avisos) });
    } catch (e) { avisos.push(`${u.nome}: ${e.message}`); }
    return { entrou, avisos };
  }
  G.MgPacote = { abrir };
})(globalThis);
