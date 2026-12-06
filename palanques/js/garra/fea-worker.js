// Worker do simulador: recebe a meia peça e devolve a mola (rigidez, tensão e mapa).
import { analisar } from './fea-core.js';

self.onmessage = ev => {
  const { id, aneis, opcoes } = ev.data;
  try {
    const r = analisar(aneis, opcoes);
    self.postMessage({ id, ok: true, r });
  } catch (e) {
    self.postMessage({ id, ok: false, erro: String(e && e.message || e) });
  }
};
