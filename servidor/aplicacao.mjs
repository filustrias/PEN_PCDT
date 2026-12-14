import express from 'express';
import { randomUUID } from 'node:crypto';
import { cifrarPin, conferirPin, criarSessao, DURACAO_SESSAO_S, lerSessao, normalizarTelefone, pinAleatorio } from './seguranca.mjs';
import * as v from './validacao.mjs';

const COOKIE = 'pen_sessao';
const MAX_TENTATIVAS = 5;
// Páginas que se abrem sem sessão. O resto dos protocolos exige entrada.
const PUBLICAS = /^\/(entrar|cadastro|sobre|sem-rede)\/|^\/(_astro|icones)\/|^\/(sw\.js|manifest\.webmanifest|favicon\.svg|robots\.txt)$/;

const CAMPOS_PERFIL = ['nome', 'categoria', 'especialidade', 'anos_experiencia', 'provincia', 'municipio', 'unidade',
  'nivel_atencao', 'atende_doentes', 'doentes_semana', 'condicoes', 'formacao_pen'];
const publico = (u) => Object.fromEntries(['id', 'telefone', 'email', 'papel', 'pin_provisorio', ...CAMPOS_PERFIL].map((c) => [c, u[c]]));

class Erro extends Error {
  constructor(estado, mensagem, campo) { super(mensagem); this.estado = estado; this.campo = campo; }
}
const validar = (esquema, dados) => {
  const r = esquema.safeParse(dados);
  if (r.success) return r.data;
  const p = r.error.issues[0];
  throw new Erro(400, p.message, p.path.join('.'));
};

export function criarAplicacao({ banco, segredo, pasta = 'dist', producao = false, convites = [], conviteObrigatorio = false }) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1); // a Railway põe um proxy à frente

  app.use((req, res, seguir) => {
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'same-origin',
      'X-Frame-Options': 'DENY',
      ...(producao && { 'Strict-Transport-Security': 'max-age=31536000' }),
    });
    seguir();
  });

  const cookie = (req) => {
    const par = (req.headers.cookie ?? '').split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`));
    return par?.slice(COOKIE.length + 1);
  };
  const opcoesCookie = { httpOnly: true, sameSite: 'lax', secure: producao, path: '/' };
  const iniciarSessao = (res, u) =>
    res.cookie(COOKIE, criarSessao(u, segredo), { ...opcoesCookie, maxAge: DURACAO_SESSAO_S * 1000 });

  // ---------- API ----------
  const api = express.Router();
  app.use('/api', api);
  api.use((req, res, seguir) => {
    res.set('Cache-Control', 'no-store');
    // Pedidos que alteram dados: só JSON e só da própria aplicação (protege contra CSRF)
    if (req.method !== 'GET') {
      if (!req.is('application/json')) throw new Erro(415, 'Formato não aceite.');
      const origem = req.headers.origin;
      if (origem && new URL(origem).host !== req.headers.host) throw new Erro(403, 'Origem não aceite.');
    }
    seguir();
  }, express.json({ limit: '300kb' }));

  // Travão por endereço. O limite é folgado: uma unidade inteira pode partilhar o mesmo endereço.
  const pedidos = new Map();
  const travao = (req, res, seguir) => {
    const agora = Date.now();
    if (pedidos.size > 5000) for (const [k, r] of pedidos) if (r.ate < agora) pedidos.delete(k);
    let r = pedidos.get(req.ip);
    if (!r || r.ate < agora) pedidos.set(req.ip, (r = { n: 0, ate: agora + 10 * 60_000 }));
    if (++r.n > 100) throw new Erro(429, 'Demasiadas tentativas. Espere alguns minutos.');
    seguir();
  };

  const autenticar = async (req, res, seguir) => {
    const s = lerSessao(cookie(req), segredo);
    const [u] = s ? await banco.consulta('select * from utilizador where id = $1', [s.id]) : [];
    if (!u || !u.activo || u.sessao_versao !== s.versao) throw new Erro(401, 'Volte a entrar na sua conta.');
    req.utilizador = u;
    seguir();
  };
  const soCoordenacao = (req, res, seguir) => {
    if (req.utilizador.papel !== 'coordenacao') throw new Erro(403, 'Reservado à coordenação.');
    seguir();
  };

  api.post('/cadastro', travao, async (req, res) => {
    const d = validar(v.cadastro, req.body);
    if (conviteObrigatorio && !convites.includes(d.convite ?? '')) throw new Erro(403, 'Precisa de um convite válido da coordenação.', 'convite');
    const campos = ['id', 'telefone', 'email', 'pin_hash', 'convite', 'aviso_versao', ...CAMPOS_PERFIL];
    const valores = { ...d, id: randomUUID(), pin_hash: await cifrarPin(d.pin) };
    const [u] = await banco.consulta(
      `insert into utilizador (${campos.join(', ')}) values (${campos.map((_, i) => `$${i + 1}`).join(', ')})
       on conflict do nothing returning *`, campos.map((c) => valores[c]));
    if (!u) throw new Erro(409, 'Já existe uma conta com este telefone ou e-mail. Use «Entrar».', 'telefone');
    iniciarSessao(res, u);
    res.status(201).json(publico(u));
  });

  api.post('/entrar', travao, async (req, res) => {
    const d = validar(v.entrada, req.body);
    const porEmail = d.identificador.includes('@');
    const chave = porEmail ? d.identificador.toLowerCase() : normalizarTelefone(d.identificador);
    const [u] = chave
      ? await banco.consulta(`select * from utilizador where ${porEmail ? 'email' : 'telefone'} = $1`, [chave]) : [];
    if (u?.bloqueado_ate && new Date(u.bloqueado_ate) > new Date())
      throw new Erro(429, 'Conta bloqueada por 15 minutos depois de várias tentativas.');
    if (!(await conferirPin(d.pin, u?.pin_hash)) || !u.activo) {
      if (u) await banco.consulta(
        `update utilizador set
           bloqueado_ate = case when tentativas + 1 >= $2 then now() + interval '15 minutes' else null end,
           tentativas = case when tentativas + 1 >= $2 then 0 else tentativas + 1 end
         where id = $1`, [u.id, MAX_TENTATIVAS]);
      throw new Erro(401, 'Telefone, e-mail ou PIN incorrecto.');
    }
    await banco.consulta('update utilizador set tentativas = 0, bloqueado_ate = null where id = $1', [u.id]);
    iniciarSessao(res, u);
    res.json(publico(u));
  });

  api.post('/sair', (req, res) => { res.clearCookie(COOKIE, opcoesCookie); res.json({ ok: true }); });

  api.get('/eu', autenticar, (req, res) => {
    iniciarSessao(res, req.utilizador); // renova os 180 dias
    res.json(publico(req.utilizador));
  });

  api.put('/eu', autenticar, async (req, res) => {
    const d = validar(v.perfil, req.body);
    const [u] = await banco.consulta(
      `update utilizador set ${CAMPOS_PERFIL.map((c, i) => `${c} = $${i + 2}`).join(', ')} where id = $1 returning *`,
      [req.utilizador.id, ...CAMPOS_PERFIL.map((c) => d[c])]);
    res.json(publico(u));
  });

  api.post('/eu/pin', travao, autenticar, async (req, res) => {
    if (!(await conferirPin(String(req.body?.actual ?? ''), req.utilizador.pin_hash))) throw new Erro(400, 'O PIN actual não está certo.', 'actual');
    const novo = validar(v.pin, req.body?.novo);
    const [u] = await banco.consulta(
      `update utilizador set pin_hash = $2, pin_provisorio = false, sessao_versao = sessao_versao + 1 where id = $1 returning *`,
      [req.utilizador.id, await cifrarPin(novo)]);
    iniciarSessao(res, u);
    res.json(publico(u));
  });

  // ---------- Uso ----------
  // Pode chegar muito depois de acontecer (uso sem rede) e mais de uma vez: o id do evento evita duplicados.
  api.post('/uso', autenticar, async (req, res) => {
    const { enviado_em, eventos } = validar(v.lote, req.body);
    const agora = Date.now();
    const desvio = Math.round((agora - Date.parse(enviado_em)) / 1000);
    const corrigir = Math.abs(desvio) > 120 ? desvio : 0; // relógio do telemóvel errado
    const aceites = [], rejeitados = [];
    for (const bruto of eventos) {
      const r = v.evento.safeParse(bruto);
      if (!r.success || r.data.utilizador !== req.utilizador.id) {
        if (typeof bruto?.id === 'string') rejeitados.push(bruto.id);
        continue;
      }
      const e = r.data;
      const quando = new Date(Math.min(Date.parse(e.ocorrido_em) + corrigir * 1000, agora));
      await banco.consulta(
        `insert into evento (id, utilizador_id, tipo, pagina, detalhe, duracao_s, sem_rede, instalada, aparelho, ocorrido_em, desvio_relogio_s)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
         on conflict (id) do update set duracao_s = greatest(evento.duracao_s, excluded.duracao_s), detalhe = excluded.detalhe
         where evento.utilizador_id = excluded.utilizador_id`,
        [e.id, e.utilizador, e.tipo, e.pagina ?? null, JSON.stringify(e.detalhe), e.duracao_s, e.sem_rede, e.instalada, e.aparelho ?? null, quando.toISOString(), corrigir]);
      aceites.push(e.id);
    }
    res.json({ aceites, rejeitados });
  });

  // ---------- Painel da coordenação ----------
  const pessoas = (dias) => banco.consulta(
    `select u.id, u.nome, coalesce(u.telefone, u.email) as contacto, u.categoria, u.unidade, u.provincia, u.papel, u.activo, u.criado_em,
       max(e.ocorrido_em) as ultimo_uso,
       count(distinct (e.ocorrido_em at time zone 'Africa/Luanda')::date)::int as dias_activos,
       count(*) filter (where e.tipo = 'abertura')::int as aberturas,
       count(*) filter (where e.tipo = 'pagina' and e.pagina like '/protocolos/%')::int as protocolos,
       count(*) filter (where e.tipo = 'pesquisa')::int as pesquisas,
       count(*) filter (where e.sem_rede)::int as sem_rede,
       round(coalesce(sum(e.duracao_s) filter (where e.tipo = 'pagina'), 0) / 60.0)::int as minutos
     from utilizador u left join evento e on e.utilizador_id = u.id and e.ocorrido_em >= now() - make_interval(days => $1)
     group by u.id order by ultimo_uso desc nulls last, u.nome`, [dias]);
  const lerDias = (req) => Math.min(Math.max(parseInt(req.query.dias, 10) || 30, 1), 730);

  api.get('/painel', autenticar, soCoordenacao, async (req, res) => {
    const dias = lerDias(req);
    const desde = `ocorrido_em >= now() - make_interval(days => $1)`;
    const [lista, paginas, semResultado, porDia] = await Promise.all([
      pessoas(dias),
      banco.consulta(`select pagina, count(*)::int as vistas, count(distinct utilizador_id)::int as pessoas, round(sum(duracao_s) / 60.0)::int as minutos
        from evento where tipo = 'pagina' and ${desde} group by pagina order by vistas desc limit 30`, [dias]),
      banco.consulta(`select lower(detalhe->>'termo') as termo, count(*)::int as vezes, count(distinct utilizador_id)::int as pessoas
        from evento where tipo = 'pesquisa' and (detalhe->>'resultados')::numeric = 0 and ${desde} group by 1 order by vezes desc limit 30`, [dias]),
      banco.consulta(`select to_char(ocorrido_em at time zone 'Africa/Luanda', 'YYYY-MM-DD') as dia, count(distinct utilizador_id)::int as pessoas
        from evento where ${desde} group by 1 order by 1`, [dias]),
    ]);
    res.json({ dias, pessoas: lista, paginas, semResultado, porDia });
  });

  api.get('/painel.csv', autenticar, soCoordenacao, async (req, res) => {
    const linhas = await pessoas(lerDias(req));
    const colunas = ['nome', 'contacto', 'categoria', 'unidade', 'provincia', 'criado_em', 'ultimo_uso', 'dias_activos', 'aberturas', 'protocolos', 'pesquisas', 'sem_rede', 'minutos'];
    const celula = (x, c) => {
      let t = x == null ? '' : x instanceof Date ? x.toISOString() : String(x);
      // Um nome começado por "=" seria lido como fórmula no Excel
      if (c === 'contacto' ? /^[=@-]/.test(t) : /^[=+@\-\t\r]/.test(t)) t = `'${t}`;
      return `"${t.replaceAll('"', '""')}"`;
    };
    res.type('text/csv').attachment('uso-pen-angola.csv');
    res.send('﻿' + [colunas.join(';'), ...linhas.map((l) => colunas.map((c) => celula(l[c], c)).join(';'))].join('\r\n'));
  });

  api.post('/painel/repor-pin', autenticar, soCoordenacao, async (req, res) => {
    const provisorio = pinAleatorio();
    const [u] = await banco.consulta(
      `update utilizador set pin_hash = $2, pin_provisorio = true, tentativas = 0, bloqueado_ate = null, sessao_versao = sessao_versao + 1
       where id::text = $1 and papel = 'participante' returning nome`, [String(req.body?.id), await cifrarPin(provisorio)]);
    if (!u) throw new Erro(404, 'Participante não encontrado.');
    res.json({ nome: u.nome, pin: provisorio });
  });

  api.use(() => { throw new Erro(404, 'Não encontrado.'); });

  app.get('/saude', (req, res) => res.json({ ok: true }));

  // ---------- Páginas ----------
  app.use((req, res, seguir) => {
    if (PUBLICAS.test(req.path) || lerSessao(cookie(req), segredo)) return seguir();
    // Só uma navegação é levada para «Entrar». À cópia offline responde-se 401, para
    // nunca se guardar a página de entrada no lugar de um protocolo.
    const modo = req.headers['sec-fetch-mode'];
    if ('__WB_REVISION__' in req.query || (modo && modo !== 'navigate')) return res.status(401).send('Sessão necessária');
    res.redirect(302, `/entrar/?voltar=${encodeURIComponent(req.originalUrl)}`);
  });
  app.use(express.static(pasta, {
    setHeaders: (res, caminho) => res.set('Cache-Control',
      /[\\/]_astro[\\/]/.test(caminho) ? 'public, max-age=31536000, immutable' : 'private, no-cache'),
  }));
  app.use((req, res) => res.status(404).sendFile('404.html', { root: pasta }));

  app.use((erro, req, res, _seguir) => {
    const estado = erro.estado ?? erro.status ?? 500;
    if (estado >= 500) console.error(erro);
    if (res.headersSent) return res.end();
    res.status(estado).json({ erro: estado >= 500 ? 'Erro no servidor. Tente de novo.' : erro.message, campo: erro.campo });
  });
  return app;
}
