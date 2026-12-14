import MiniSearch from 'minisearch';
import type { Documento } from './conteudo';

/** "Tensão" e "tensao" contam como a mesma palavra. */
export const normalizar = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const VAZIAS = new Set(['a', 'o', 'as', 'os', 'de', 'da', 'do', 'das', 'dos', 'e', 'em', 'na', 'no', 'com', 'para', 'por', 'um', 'uma', 'que']);

export function criarIndice(docs: Documento[]) {
  const indice = new MiniSearch<Documento>({
    fields: ['titulo', 'palavras', 'texto', 'contexto'],
    storeFields: ['rota', 'titulo', 'contexto', 'texto', 'tipo'],
    processTerm: (t) => {
      const n = normalizar(t);
      return VAZIAS.has(n) ? null : n.length > 2 ? n.replace(/s$/, '') : n; // «pés» e «pé» são a mesma procura
    },
    searchOptions: {
      boost: { titulo: 4, palavras: 3, contexto: 1.5 },
      boostDocument: (_id, _termo, d) => (d?.tipo === 'protocolo' ? 2 : 1),
      prefix: (t) => t.length >= 3,
      fuzzy: (t) => (t.length >= 5 ? 0.2 : false), // tolera erros de escrita, mas não em siglas
    },
  });
  indice.addAll(docs);
  return (termo: string) => {
    // Primeiro os resultados com todas as palavras; só sem nenhum se aceitam parciais
    const todas = indice.search(termo, { combineWith: 'AND' });
    return (todas.length ? todas : indice.search(termo)).slice(0, 30) as unknown as Documento[];
  };
}
