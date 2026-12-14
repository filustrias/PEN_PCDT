import { z } from 'zod';
import { normalizarTelefone } from './seguranca.mjs';

const opcional = (max) => z.string().trim().max(max).nullish().transform((v) => v || null);
export const pin = z.string().regex(/^\d{6}$/, 'O PIN tem de ter 6 algarismos.')
  .refine((p) => !/^(\d)\1{5}$/.test(p) && !['123456', '654321'].includes(p), 'Escolha um PIN menos óbvio.');

const perfilBase = z.object({
  nome: z.string().trim().min(3, 'Escreva o seu nome.').max(120),
  categoria: z.string().trim().min(2, 'Escolha a categoria profissional.').max(60),
  especialidade: opcional(80),
  anos_experiencia: z.number().int().min(0).max(70).nullish().transform((v) => v ?? null),
  provincia: z.string().trim().min(2, 'Escolha a província.').max(60),
  municipio: opcional(80),
  unidade: z.string().trim().min(2, 'Escreva a unidade onde trabalha.').max(140),
  nivel_atencao: z.string().trim().min(2, 'Escolha o nível de atenção.').max(60),
  atende_doentes: z.boolean(),
  doentes_semana: opcional(20),
  condicoes: z.array(z.string().max(60)).max(20),
  formacao_pen: z.boolean(),
});
export const perfil = perfilBase;

export const cadastro = perfilBase.extend({
  telefone: z.string().max(30).nullish(),
  email: z.union([z.literal(''), z.email('O e-mail não parece correcto.').max(160)]).nullish(),
  pin,
  convite: opcional(60),
  aviso_versao: z.string().min(1, 'É preciso aceitar o aviso sobre o registo de uso.').max(20),
}).transform((d, ctx) => {
  const telefone = d.telefone?.trim() ? normalizarTelefone(d.telefone) : null;
  if (d.telefone?.trim() && !telefone)
    ctx.addIssue({ code: 'custom', path: ['telefone'], message: 'O telefone não parece correcto. Fora de Angola, comece pelo indicativo (+55, +351…).' });
  const email = d.email?.trim().toLowerCase() || null;
  if (!telefone && !email && !d.telefone?.trim())
    ctx.addIssue({ code: 'custom', path: ['telefone'], message: 'Indique o telefone ou o e-mail.' });
  return { ...d, telefone, email };
});

export const entrada = z.object({ identificador: z.string().trim().min(3).max(160), pin: z.string().max(12) });

export const TIPOS_EVENTO = ['abertura', 'pagina', 'pesquisa', 'fluxograma', 'calculadora', 'favorito', 'escolha'];
export const evento = z.object({
  id: z.uuid(),
  utilizador: z.uuid(),
  tipo: z.enum(TIPOS_EVENTO),
  pagina: z.string().max(200).nullish(),
  detalhe: z.record(z.string().max(40), z.union([z.string().max(120), z.number(), z.boolean(), z.null()])).default({})
    .refine((d) => Object.keys(d).length <= 12),
  duracao_s: z.number().int().min(0).max(86400).default(0),
  sem_rede: z.boolean().default(false),
  instalada: z.boolean().default(false),
  aparelho: z.uuid().nullish(),
  ocorrido_em: z.iso.datetime(),
});
export const lote = z.object({ enviado_em: z.iso.datetime(), eventos: z.array(z.unknown()).max(200) });
