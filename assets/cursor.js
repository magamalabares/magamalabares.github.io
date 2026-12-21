/* Cursor, brilhos e a caixa de configurações, em todas as páginas.
   As imagens do cursor ficam no magamalabares.css. Arte: Strawberry Macro e Micro, de Karenza Sparks
   (https://toumeya.itch.io/strawberry-macromicro-cursor-pack), uso não comercial com crédito.
   As páginas em vendas/ têm uma cópia deste arquivo embutida, que funciona sozinha e por isso não abre pacote. */
(() => {
  "use strict";
  const html = document.documentElement;
  const ASSETS = document.currentScript.src && new URL(".", document.currentScript.src).href;   // vazio na cópia embutida
  const CURSORES = [["grande", "morango grande"], ["pequeno", "morango pequeno"], ["sistema", "padrão do sistema"]];
  const ler = chave => { try { return localStorage.getItem(chave); } catch { return null; } };
  const guardar = (chave, valor) => { try { localStorage.setItem(chave, valor); } catch {} };

  /* ---------- Cursor ---------- */
  let cursor = ler("mg-cursor");
  if (!CURSORES.some(([valor]) => valor === cursor)) cursor = "grande";
  const aplicarCursor = () => {
    if (cursor === "sistema") delete html.dataset.cursor;
    else html.dataset.cursor = cursor;
  };
  aplicarCursor();   // antes de a página aparecer

  /* ---------- Brilhos que seguem o cursor ---------- */
  const CORES = ["#d81e20", "#eaac25", "#e6df68", "#86c92e", "#419e2f"];
  const INTERVALO = 45, MAXIMO = 28;
  const semMovimento = matchMedia("(prefers-reduced-motion: reduce)");
  let brilhinhos = ler("mg-brilhinhos") !== "nao", ultimo = 0, vivos = 0;
  const entre = (a, b) => a + Math.random() * (b - a);

  addEventListener("pointermove", e => {
    if (!brilhinhos || e.pointerType === "touch" || semMovimento.matches) return;
    if (e.timeStamp - ultimo < INTERVALO || vivos >= MAXIMO) return;
    ultimo = e.timeStamp;
    const b = document.createElement("span"), tamanho = entre(8, 15), duracao = entre(700, 1100);
    b.className = "mg-brilhinho";
    b.setAttribute("aria-hidden", "true");
    b.style.cssText = `left:${e.clientX + entre(-4, 18)}px;top:${e.clientY + entre(6, 22)}px;width:${tamanho}px;height:${tamanho}px;` +
      `color:${CORES[Math.floor(Math.random() * CORES.length)]};animation-duration:${duracao}ms;` +
      `--queda:${entre(36, 72)}px;--deriva:${entre(-14, 14)}px;--giro:${entre(-120, 120)}deg`;
    b.innerHTML = '<svg viewBox="-1 -1 22 22"><path d="M10 0C11.5 7 13 8.5 20 10C13 11.5 11.5 13 10 20C8.5 13 7 11.5 0 10C7 8.5 8.5 7 10 0Z"/></svg>';
    // Uma caixa de diálogo aberta fica por cima de tudo: o brilhinho precisa nascer dentro dela.
    const alvo = e.target instanceof Element && e.target.closest("dialog[open]");
    (alvo || document.body).append(b);
    vivos++;
    setTimeout(() => { b.remove(); vivos--; }, duracao);
  }, { passive: true });

  /* ---------- Pacote com os dados das utilidades (assets/pacote.js) ---------- */
  const montarPacote = caixa => {
    const raiz = new URL("../", ASSETS).href, dados = caixa.querySelector(".mg-config-dados");
    const abrir = dados.querySelector("button"), arquivo = dados.querySelector("input"), recado = dados.querySelector("div");
    const linha = (...partes) => { const p = document.createElement("p"); p.append(...partes); return p; };
    let recarregar = false;
    abrir.addEventListener("click", () => arquivo.click());
    arquivo.addEventListener("change", async () => {
      const zip = arquivo.files[0];
      arquivo.value = "";
      if (!zip) return;
      abrir.disabled = true;
      recado.replaceChildren(linha("abrindo o pacote…"));
      try {
        if (!window.MgPacote) await new Promise((ok, nao) => {
          const s = document.createElement("script");
          s.src = ASSETS + "pacote.js"; s.onload = ok; s.onerror = () => nao(Error("A página não foi carregada por completo. Recarregar e tentar novamente."));
          document.head.append(s);
        });
        const { entrou, avisos } = await MgPacote.abrir(zip, raiz);
        recado.replaceChildren(...entrou.map(u => {
          const a = document.createElement("a");
          a.href = `${raiz}${u.pasta}/${location.protocol === "file:" ? "index.html" : ""}`; a.textContent = u.nome;
          return linha(a, `: ${u.texto}`);
        }), ...avisos.map(t => linha(t)));
        // A página aberta só procura os dados guardados quando carrega.
        if (entrou.some(u => location.href.startsWith(`${raiz}${u.pasta}/`))) recarregar = true;
      } catch (e) { recado.replaceChildren(linha(e.message)); }
      abrir.disabled = false;
    });
    caixa.addEventListener("close", () => { if (recarregar) location.reload(); });
  };

  /* ---------- Configurações ---------- */
  const montar = () => {
    const topo = document.querySelector(".mg-topo");
    if (!topo) return;
    const botao = document.createElement("button");
    botao.type = "button";
    botao.className = "mg-botao-sec mg-mini-botao mg-config-botao" + (ASSETS ? "" : " mg-so-mouse");
    botao.textContent = "configurações";
    topo.append(botao);

    const caixa = document.createElement("dialog");
    caixa.className = "mg-dialogo";
    caixa.setAttribute("aria-labelledby", "mg-config-titulo");
    caixa.innerHTML = `
      <div class="mg-dialogo-topo" aria-hidden="true"></div>
      <div class="mg-dialogo-corpo">
        <h2 id="mg-config-titulo">configurações</h2>
        <fieldset class="mg-so-mouse"><legend>cursor</legend>
          <div class="mg-cursores">${CURSORES.map(([valor, nome]) => `
            <label><input type="radio" name="mg-cursor" value="${valor}"${valor === cursor ? " checked" : ""}>
              <span><i class="mg-previa-cursor mg-previa-${valor}" aria-hidden="true">${valor === "sistema"
                ? '<svg viewBox="0 0 24 24"><path d="M5 2v17l4.4-4.2 2.9 6.4 2.7-1.2-2.8-6.3h6z"/></svg>' : ""}</i>${nome}</span></label>`).join("")}
          </div>
        </fieldset>
        <label class="mg-check mg-so-mouse"><input type="checkbox" name="mg-brilhinhos"${brilhinhos ? " checked" : ""}><span>brilhos ao mover o cursor</span></label>
        <p class="mg-dica mg-so-mouse">cursores: <a href="https://toumeya.itch.io/" target="_blank" rel="noopener">Karenza Sparks</a></p>${ASSETS ? `
        <fieldset class="mg-config-dados"><legend>dados das ferramentas</legend>
          <p class="mg-dica">O pacote .zip contém as receitas e os modelos dos editores de crochê e os escudos prontos. Os dados ficam salvos somente neste navegador.</p>
          <button class="mg-botao-sec mg-mini-botao" type="button">importar pacote .zip</button>
          <input type="file" accept=".zip,application/zip,application/x-zip-compressed" hidden>
          <div class="mg-config-recado" role="status"></div>
        </fieldset>` : ""}
      </div>
      <div class="mg-dialogo-acoes"><button class="mg-botao" type="button">fechar</button></div>`;
    document.body.append(caixa);

    botao.addEventListener("click", () => caixa.showModal());
    caixa.querySelector(".mg-botao").addEventListener("click", () => caixa.close());
    caixa.addEventListener("click", e => { if (e.target === caixa) caixa.close(); });
    caixa.addEventListener("change", e => {
      if (e.target.name === "mg-cursor") {
        cursor = e.target.value;
        guardar("mg-cursor", cursor);
        aplicarCursor();
      } else if (e.target.name === "mg-brilhinhos") {
        brilhinhos = e.target.checked;
        guardar("mg-brilhinhos", brilhinhos ? "sim" : "nao");
      }
    });
    if (ASSETS) montarPacote(caixa);
  };
  if (document.readyState === "loading") addEventListener("DOMContentLoaded", montar);
  else montar();
})();
