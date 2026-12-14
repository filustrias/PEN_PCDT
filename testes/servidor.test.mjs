import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { abrirBanco } from '../servidor/banco.mjs';
import { criarAplicacao } from '../servidor/aplicacao.mjs';
import { criarSessao, lerSessao, normalizarTelefone } from '../servidor/seguranca.mjs';
import { get } from 'node:http';
import { resolve } from 'node:path';

const segredo = 'x'.repeat(40);
let banco, servidor, base;
const pessoa = (extra = {}) => ({
  nome: 'Li Wei', categoria: 'Enfermeiro', provincia: 'Luanda', unidade: 'Centro de Saúde Hongqi', nivel_atencao: 'Centro de saúde',
  atende_doentes: true, condicoes: ['Hipertensão'], formacao_pen: false, telefone: '923 456 789', pin: '482915', aviso_versao: 't', ...extra,
});
const pedir = async (rota, { cookie, corpo, metodo = corpo ? 'POST' : 'GET', cabecalhos = {} } = {}) => {
  const r = await fetch(base + rota, {
    method: metodo, redirect: 'manual',
    headers: { ...(cookie && { cookie }), ...(corpo && { 'Content-Type': 'application/json' }), ...cabecalhos },
    body: corpo && JSON.stringify(corpo),
  });
  const texto = await r.text();
  let dados; try { dados = JSON.parse(texto); } catch { dados = texto; }
  return { estado: r.status, dados, cookie: r.headers.get('set-cookie')?.split(';')[0], local: r.headers.get('location') };
};
const ev = (utilizador, extra = {}) => ({ id: randomUUID(), utilizador, tipo: 'pagina', pagina: '/protocolos/hipertensao/', duracao_s: 30, ocorrido_em: new Date().toISOString(), ...extra });
const enviar = (cookie, eventos, enviado_em = new Date().toISOString()) => pedir('/api/uso', { cookie, corpo: { enviado_em, eventos } });

before(async () => {
  banco = await abrirBanco({ url: '', pasta: null });
  servidor = criarAplicacao({ banco, segredo, pasta: resolve('dist') }).listen(0);
  base = `http://localhost:${servidor.address().port}`;
});
after(async () => { servidor.close(); await banco.fechar(); });

test('telefones de Angola e de fora', () => {
  for (const t of ['923456789', '923 456 789', '+244 923-456-789', '00244923456789', '244923456789']) assert.equal(normalizarTelefone(t), '+244923456789');
  assert.equal(normalizarTelefone('+55 51 99999-8888'), '+5551999998888');
  assert.equal(normalizarTelefone('51999998888'), null);
});

test('sessão falsificada ou expirada não passa', () => {
  const s = criarSessao({ id: 'a', sessao_versao: 1 }, segredo);
  assert.deepEqual(lerSessao(s, segredo), { id: 'a', versao: 1 });
  assert.equal(lerSessao(s.replace(/^a/, 'b'), segredo), null);
  assert.equal(lerSessao(s, 'y'.repeat(40)), null);
  assert.equal(lerSessao(s, segredo, Date.now() + 181 * 864e5), null);
});

test('conta, entrada e uso', async (t) => {
  const c = await pedir('/api/cadastro', { corpo: pessoa() });
  assert.equal(c.estado, 201);
  assert.equal(c.dados.telefone, '+244923456789');
  assert.ok(!('pin_hash' in c.dados));
  const { cookie, dados: { id } } = c;

  await t.test('recusa repetidos, PIN fraco e falta de contacto', async () => {
    assert.equal((await pedir('/api/cadastro', { corpo: pessoa({ telefone: '+244923456789' }) })).estado, 409);
    assert.equal((await pedir('/api/cadastro', { corpo: pessoa({ telefone: '923000001', pin: '111111' }) })).estado, 400);
    assert.equal((await pedir('/api/cadastro', { corpo: pessoa({ telefone: '' }) })).dados.campo, 'telefone');
    assert.equal((await pedir('/api/cadastro', { corpo: pessoa({ telefone: '', email: 'LIN@exemplo.org' }) })).dados.email, 'lin@exemplo.org');
  });
  await t.test('papel de coordenação não se pede no registo', async () => {
    assert.equal((await pedir('/api/cadastro', { corpo: pessoa({ telefone: '923000002', papel: 'coordenacao' }) })).dados.papel, 'participante');
  });
  await t.test('páginas exigem entrada; a cópia offline recebe 401, nunca a página de entrada', async () => {
    // O fetch do Node não deixa imitar uma navegação; o http deixa
    const r = await new Promise((ok) => get(`${base}/protocolos/hipertensao/`, { headers: { 'sec-fetch-mode': 'navigate' } }, (x) => { x.resume(); ok(x); }));
    assert.equal(r.statusCode, 302);
    assert.match(r.headers.location, /^\/entrar\/\?voltar=%2Fprotocolos/);
    assert.equal((await pedir('/protocolos/hipertensao/index.html?__WB_REVISION__=abc')).estado, 401);
    assert.equal((await pedir('/pesquisa.json', { cabecalhos: { 'sec-fetch-mode': 'cors' } })).estado, 401);
    assert.equal((await pedir('/protocolos/hipertensao/', { cookie })).estado, 200);
    assert.equal((await pedir('/entrar/')).estado, 200);
  });
  await t.test('pedidos de outros sites são recusados', async () => {
    assert.equal((await pedir('/api/sair', { corpo: {}, cabecalhos: { origin: 'https://outro.exemplo' } })).estado, 403);
  });
  await t.test('eventos repetidos contam uma vez e a duração só cresce', async () => {
    const e = ev(id);
    assert.deepEqual((await enviar(cookie, [e])).dados.aceites, [e.id]);
    await enviar(cookie, [{ ...e, duracao_s: 90 }]);
    await enviar(cookie, [{ ...e, duracao_s: 10 }]);
    const linhas = await banco.consulta('select duracao_s from evento where id = $1', [e.id]);
    assert.deepEqual(linhas, [{ duracao_s: 90 }]);
  });
  await t.test('um evento estragado não bloqueia os outros; os de outra conta são recusados', async () => {
    const bom = ev(id), mau = ev(id, { tipo: 'xpto' }), alheio = ev(randomUUID());
    const r = (await enviar(cookie, [mau, bom, alheio])).dados;
    assert.deepEqual(r.aceites, [bom.id]);
    assert.deepEqual(r.rejeitados.sort(), [mau.id, alheio.id].sort());
  });
  await t.test('uso antigo sem rede mantém a data; relógio errado é corrigido', async () => {
    const tresDias = new Date(Date.now() - 3 * 864e5).toISOString();
    const antigo = ev(id, { ocorrido_em: tresDias, sem_rede: true });
    await enviar(cookie, [antigo]);
    // Telemóvel um ano atrasado: evento ocorrido 10 minutos antes do envio
    const umAno = 365 * 864e5;
    const torto = ev(id, { ocorrido_em: new Date(Date.now() - umAno - 600e3).toISOString() });
    await enviar(cookie, [torto], new Date(Date.now() - umAno).toISOString());
    const ler = async (x) => new Date((await banco.consulta('select ocorrido_em from evento where id = $1', [x]))[0].ocorrido_em).getTime();
    assert.equal(await ler(antigo.id), Date.parse(tresDias));
    assert.ok(Math.abs(await ler(torto.id) - (Date.now() - 600e3)) < 5000);
  });
  await t.test('painel só para a coordenação, com números certos', async () => {
    assert.equal((await pedir('/api/painel', { cookie })).estado, 403);
    await enviar(cookie, [ev(id, { tipo: 'pesquisa', detalhe: { termo: 'Malária', resultados: 0 } }), ev(id, { tipo: 'pesquisa', detalhe: { termo: 'estatina', resultados: 5 } })]);
    await banco.consulta(`update utilizador set papel = 'coordenacao' where id = $1`, [id]);
    const { dados: d } = await pedir('/api/painel?dias=30', { cookie });
    const eu = d.pessoas.find((p) => p.id === id);
    assert.equal(eu.pesquisas, 2);
    assert.equal(eu.protocolos, 4);
    assert.equal(eu.dias_activos, 2);
    assert.deepEqual(d.semResultado, [{ termo: 'malária', vezes: 1, pessoas: 1 }]);
    assert.match((await pedir('/api/painel.csv', { cookie })).dados, /Li Wei/);
  });
  await t.test('repor o PIN fecha as sessões antigas', async () => {
    const outro = await pedir('/api/cadastro', { corpo: pessoa({ nome: 'Zhang Min', telefone: '923000003' }) });
    const r = await pedir('/api/painel/repor-pin', { cookie, corpo: { id: outro.dados.id } });
    assert.match(r.dados.pin, /^\d{6}$/);
    assert.equal((await pedir('/api/eu', { cookie: outro.cookie })).estado, 401);
    const e = await pedir('/api/entrar', { corpo: { identificador: '923000003', pin: r.dados.pin } });
    assert.equal(e.dados.pin_provisorio, true);
  });
  await t.test('cinco PIN errados bloqueiam a conta', async () => {
    const tentar = (pin) => pedir('/api/entrar', { corpo: { identificador: '923456789', pin } });
    for (let i = 0; i < 5; i++) assert.equal((await tentar('000001')).estado, 401);
    assert.equal((await tentar('482915')).estado, 429);
  });
});
