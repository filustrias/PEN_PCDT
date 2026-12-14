import { getCollection, type CollectionEntry } from 'astro:content';
import { ESTADOS, ETAPAS, TIPOS_LACUNA } from '../dados/percurso';

export type Protocolo = CollectionEntry<'protocolos'>;
export const protocolos = async () => (await getCollection('protocolos')).sort((a, b) => a.data.ordem - b.data.ordem);
export const disponivel = (p: Protocolo) => p.data.estado !== 'preparacao';
export const rotuloEtapa = (id: string) => ETAPAS.find((e) => e.id === id)!.rotulo;
export const rotuloTipo = (id: string) => TIPOS_LACUNA.find((t) => t.id === id)!.rotulo;
export const infoEstado = (id: keyof typeof ESTADOS) => ESTADOS[id];

export interface Lacuna {
  id: string; protocolo: string; slug: string; cor: string; etapa: string; accao: string; elegivel: string; prazo: string | null;
  lacuna: string; tipo: string; base: string; pagina: string; registo: string; indicador?: string; nota?: string;
}
export async function lacunas(): Promise<Lacuna[]> {
  return (await protocolos()).flatMap((p) => p.data.accoes.map((a) => ({
    ...a, protocolo: p.data.sigla ?? p.data.titulo, slug: p.id, cor: p.data.cor,
  })));
}

export interface Documento { id: string; rota: string; titulo: string; contexto: string; texto: string; palavras: string; tipo: string }

/** Índice da pesquisa: cada bloco, passo de fluxograma e lacuna é um resultado próprio. */
export async function documentos(): Promise<Documento[]> {
  const docs: Documento[] = [
    { id: 'risco', rota: '/risco/', titulo: 'Calculadora de risco cardiovascular', contexto: 'Ferramenta', texto: 'Idade, sexo, tabaco, pressão arterial e IMC, sem laboratório.', palavras: 'risco cardiovascular RCV calcular tabela HEARTS enfarte AVC IMC', tipo: 'ferramenta' },
  ];
  for (const p of await protocolos()) {
    const d = p.data, base = `/protocolos/${p.id}/`, nome = d.sigla ?? d.titulo;
    docs.push({ id: p.id, rota: base, titulo: d.titulo, contexto: d.estado === 'preparacao' ? 'Protocolo · em preparação' : 'Protocolo', texto: d.resumo, palavras: [d.sigla, ...d.sinonimos].filter(Boolean).join(' '), tipo: 'protocolo' });
    for (const e of d.etapas) e.blocos.forEach((b, i) =>
      docs.push({ id: `${p.id}-${e.id}-${i}`, rota: `${base}#${e.id}`, titulo: b.titulo, contexto: `${nome} · ${rotuloEtapa(e.id)}`, texto: [...b.itens, ...b.linhas.map((l) => l.join(': '))].join(' '), palavras: nome, tipo: 'bloco' }));
    for (const f of d.fluxogramas)
      docs.push({ id: f.id, rota: `${base}#${f.id}`, titulo: f.titulo, contexto: `${nome} · Fluxograma`, texto: Object.values(f.nos).map((n) => n.texto).join('. '), palavras: nome, tipo: 'fluxograma' });
    for (const a of d.accoes)
      docs.push({ id: a.id, rota: `${base}#${a.id}`, titulo: a.accao, contexto: `${nome} · Lacuna de ${rotuloTipo(a.tipo).toLowerCase()}`, texto: `${a.lacuna}. ${a.elegivel}`, palavras: `${nome} ${a.palavras ?? ''}`, tipo: 'lacuna' });
  }
  return docs;
}
