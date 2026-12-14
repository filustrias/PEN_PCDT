import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { ETAPAS, TIPOS_LACUNA } from './dados/percurso';

const idEtapa = z.enum(ETAPAS.map((e) => e.id) as [string, ...string[]]);

const bloco = z.object({
  titulo: z.string(),
  pagina: z.string().optional(),
  fonte: z.string().optional(), // por omissão, o PEN
  tipo: z.enum(['lista', 'tabela', 'alerta']).default('lista'),
  itens: z.array(z.string()).default([]),
  colunas: z.array(z.string()).default([]),
  linhas: z.array(z.array(z.string())).default([]),
});

const no = z.object({
  tipo: z.enum(['pergunta', 'accao', 'referir', 'fim']),
  texto: z.string(),
  detalhe: z.string().optional(),
  opcoes: z.array(z.object({ rotulo: z.string(), para: z.string() })).default([]),
});

/** Uma acção recomendada e a lacuna que se abre quando ela não acontece. */
const accao = z.object({
  id: z.string(),
  etapa: idEtapa,
  accao: z.string(),
  elegivel: z.string(),
  prazo: z.string().nullable(), // null: o PEN não define
  lacuna: z.string(),
  tipo: z.enum(TIPOS_LACUNA.map((t) => t.id) as [string, ...string[]]),
  // explicita: está escrita no PEN. interpretada: leitura nossa, a validar.
  base: z.enum(['explicita', 'interpretada']),
  pagina: z.string(),
  registo: z.string(), // o que tem de ficar escrito para se saber que foi feita
  indicador: z.string().optional(),
  nota: z.string().optional(),
  palavras: z.string().optional(), // outros nomes por que se procura esta acção
});

const protocolos = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './conteudo/protocolos' }),
  schema: z.object({
    titulo: z.string(),
    sigla: z.string().optional(),
    ordem: z.number(),
    cor: z.enum(['terracota', 'petroleo', 'ocre', 'savana']),
    estado: z.enum(['oms', 'adaptacao', 'validado', 'preparacao']),
    resumo: z.string(),
    paginas: z.string(),
    sinonimos: z.array(z.string()).default([]),
    ferramenta: z.object({ rotulo: z.string(), rota: z.string() }).optional(),
    etapas: z.array(z.object({ id: idEtapa, blocos: z.array(bloco) })).default([]),
    fluxogramas: z.array(z.object({
      id: z.string(), titulo: z.string(), etapa: idEtapa, pagina: z.string(), inicio: z.string(), nos: z.record(z.string(), no),
    })).default([]),
    accoes: z.array(accao).default([]),
    porDecidir: z.array(z.string()).default([]),
  }).superRefine((p, ctx) => {
    const erro = (message: string) => ctx.addIssue({ code: 'custom', message });
    for (const f of p.fluxogramas) {
      for (const destino of [f.inicio, ...Object.values(f.nos).flatMap((n) => n.opcoes.map((o) => o.para))])
        if (!f.nos[destino]) erro(`Fluxograma ${f.id}: o passo «${destino}» não existe`);
      for (const [id, n] of Object.entries(f.nos))
        if ((n.tipo === 'referir' || n.tipo === 'fim') === n.opcoes.length > 0) erro(`Fluxograma ${f.id}: opções trocadas em «${id}»`);
    }
    const ids = [...p.etapas, ...p.fluxogramas, ...p.accoes].map((x) => x.id);
    for (const id of ids) if (ids.indexOf(id) !== ids.lastIndexOf(id)) erro(`O id «${id}» está repetido`);
    for (const e of p.etapas) for (const b of e.blocos) for (const l of b.linhas)
      if (l.length !== b.colunas.length) erro(`Tabela «${b.titulo}»: número de colunas errado`);
  }),
});

export const collections = { protocolos };
