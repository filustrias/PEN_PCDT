// Ensaio completo num Chrome real, em tamanho de telemóvel: registo, uso sem rede, envio e painel.
// Uso: node testes/telemovel.mjs [pasta-para-imagens]
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { chromium, devices } from 'playwright-core';
import { abrirBanco } from '../servidor/banco.mjs';
import { criarAplicacao } from '../servidor/aplicacao.mjs';

const imagens = process.argv[2];
const banco = await abrirBanco({ url: '', pasta: null });
const app = criarAplicacao({ banco, segredo: 'z'.repeat(40), pasta: resolve('dist') });
const PORTA = 4399;
let servidor = app.listen(PORTA);
const desligar = () => new Promise((r) => { servidor.close(r); servidor.closeAllConnections(); });
const ligar = () => new Promise((r) => { servidor = app.listen(PORTA, r); });
const base = `http://localhost:${PORTA}`;

const navegador = await chromium.launch({ channel: 'chrome' });
const { defaultBrowserType: _, ...pixel } = devices['Pixel 7'];
const contexto = await navegador.newContext({ ...pixel, locale: 'pt-PT' });
const p = await contexto.newPage();
const erros = [];
p.on('pageerror', (e) => erros.push(e.message));
const foto = (nome, opcoes) => imagens && p.screenshot({ path: `${imagens}/${nome}.png`, ...opcoes });
const semTransbordo = async (onde) => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${onde}: transborda para o lado`);
const passo = (t) => console.log('ok ', t);
const eventos = () => banco.consulta('select e.*, u.nome from evento e join utilizador u on u.id = e.utilizador_id order by ocorrido_em');
const esperar = async (f, t = 15000) => { const ate = Date.now() + t; while (Date.now() < ate) { if (await f()) return; await new Promise((r) => setTimeout(r, 200)); } throw new Error('Tempo esgotado'); };

async function registar(pg, nome, telefone) {
  await pg.fill('#nome', nome);
  await pg.selectOption('#categoria', 'Enfermeiro');
  await pg.fill('#unidade', 'Centro de Saúde Hongqi');
  await pg.selectOption('#nivel_atencao', 'Centro de saúde');
  await pg.selectOption('#provincia', 'Luanda');
  await pg.check('[name=atende_doentes][value=sim]');
  await pg.check('[name=condicoes][value=Diabetes]');
  await pg.check('[name=formacao_pen][value=nao]');
  await pg.fill('#telefone', telefone);
  await pg.fill('#pin', '482915');
  await pg.fill('#pin2', '482915');
  await pg.check('#aceito');
}

try {
  await p.goto(`${base}/protocolos/hipertensao/`);
  await p.waitForURL(/\/entrar\/\?voltar=/);
  await foto('01-entrar');
  await p.click('#criar');
  await registar(p, 'Li Wei', '923 456 789');
  await semTransbordo('cadastro');
  await foto('02-cadastro', { fullPage: true });
  await p.click('button[type=submit]');
  await p.waitForURL(`${base}/protocolos/hipertensao/`);
  passo('sem conta vai para «Entrar»; depois do registo volta ao protocolo pedido');

  await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await p.goto(`${base}/`);
  await p.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await foto('03-inicio', { fullPage: true });
  await esperar(async () => (await eventos()).length >= 3);

  // Sem rede a sério: o servidor desligado e o navegador sem ligação
  await esperar(() => p.evaluate(() => new Promise((r) => { const q = indexedDB.open('pen-uso', 1); q.onsuccess = () => { const c = q.result.transaction('eventos').objectStore('eventos').count(); c.onsuccess = () => r(c.result <= 1); }; })));
  await desligar();
  await contexto.setOffline(true);
  const antes = (await eventos()).length;

  await p.goto(`${base}/protocolos/diabetes-tipo-2/`);
  assert.equal(await p.textContent('h1'), 'Diabetes tipo 2');
  await p.waitForSelector('.rede:not([hidden])');
  await semTransbordo('diabetes');
  await foto('04-diabetes-sem-rede');
  for (const t of ['Até 18 mmol/L', 'Meta não atingida', 'Meta não atingida', 'Meta não atingida']) await p.click(`.fluxo-opcoes button:has-text("${t}")`);
  assert.match(await p.textContent('.fluxo-no'), /1000 mg, 2 vezes por dia/);
  await p.locator('.fluxo').scrollIntoViewIfNeeded();
  await foto('05-fluxograma');
  for (const t of ['Meta não atingida', 'Meta não atingida', 'Meta não atingida, apesar']) await p.click(`.fluxo-opcoes button:has-text("${t}")`);
  assert.match(await p.textContent('.fluxo-referir'), /iniciar insulina/);
  passo('protocolo e fluxograma funcionam sem rede');

  await p.click('.nav a:has-text("Pesquisar")');
  await p.fill('[type=search]', 'pe diabetico');
  await p.waitForSelector('.resultados li');
  await semTransbordo('pesquisa');
  await foto('06-pesquisa-sem-rede');
  await p.fill('[type=search]', 'malária');
  await p.waitForFunction(() => document.querySelector('[role=status]')?.textContent?.includes('Nada encontrado'));
  await p.waitForTimeout(2200);
  passo('pesquisa funciona sem rede');

  await p.goto(`${base}/lacunas/`);
  const total = await p.locator('.lacuna:visible').count();
  await p.click('[data-filtro] button:has-text("HTA")');
  await p.selectOption('#tipo', 'diagnostico');
  const filtradas = await p.locator('.lacuna:visible').count();
  assert.ok(filtradas === 3 && total > 30, `lacunas ${filtradas}/${total}`);
  await p.locator('.lacuna:visible').first().click();
  await semTransbordo('lacunas');
  await foto('07-lacunas');
  passo(`lacunas: ${total} no total, filtro certo`);

  await p.goto(`${base}/risco/`);
  for (const [n, v] of [['evento', 'nao'], ['sexo', 'homem'], ['fuma', 'sim'], ['dm', 'nao']]) await p.check(`[name=${n}][value=${v}]`);
  for (const [n, v] of [['idade', '62'], ['pas', '150'], ['peso', '78'], ['altura', '170']]) await p.fill(`#${n}`, v);
  await p.click('button:has-text("Calcular")');
  assert.equal(await p.textContent('.risco-valor b'), '16%');
  await semTransbordo('risco');
  await p.locator('.risco-resultado').scrollIntoViewIfNeeded();
  await foto('08-risco');
  passo('calculadora funciona sem rede (62 anos, homem, fumador, 150 mmHg, IMC 27: 16%)');

  await p.goto(`${base}/conta/`);
  await p.waitForFunction(() => document.getElementById('fila').textContent.includes('Sem rede'));
  await foto('09-conta-sem-rede');
  await p.goto(`${base}/painel/`);
  assert.match(await p.textContent('h1'), /precisa de internet/);
  assert.equal((await eventos()).length, antes);

  await ligar();
  await p.goto(`${base}/conta/`);
  await contexto.setOffline(false);
  await esperar(async () => (await eventos()).some((e) => e.tipo === 'calculadora'));
  const todos = await eventos();
  const offline = todos.filter((e) => e.sem_rede);
  assert.ok(offline.some((e) => e.tipo === 'pagina' && e.pagina === '/protocolos/diabetes-tipo-2/'));
  assert.ok(offline.some((e) => e.tipo === 'fluxograma' && e.detalhe.fim === 'insulina'));
  assert.equal(offline.filter((e) => e.tipo === 'pesquisa' && e.detalhe.termo === 'malária').length, 1);
  assert.deepEqual(offline.find((e) => e.tipo === 'calculadora').detalhe, { resultado: 'valor' });
  assert.equal(new Set(todos.map((e) => e.id)).size, todos.length);
  passo(`com rede, os ${offline.length} registos guardados seguiram sozinhos, sem repetições`);

  // Aparelho partilhado: o que é de uma pessoa não passa para outra
  await contexto.setOffline(true);
  await p.goto(`${base}/protocolos/hipertensao/`);
  await p.goto(`${base}/conta/`);
  p.once('dialog', (d) => d.accept());
  await p.click('#sair');
  await p.waitForURL(/entrar/);
  await p.goto(`${base}/protocolos/hipertensao/`);
  await p.waitForURL(/entrar/);
  passo('depois de sair, os protocolos pedem entrada mesmo sem rede');
  await contexto.setOffline(false);
  await p.goto(`${base}/entrar/`);
  await p.waitForTimeout(800);
  assert.match(p.url(), /entrar/, 'quem saiu sem rede não volta a entrar sozinho');
  const nLi = (await eventos()).filter((e) => e.nome === 'Li Wei').length;
  await p.goto(`${base}/cadastro/`);
  await registar(p, 'Zhang Min', '923 000 003');
  await p.click('button[type=submit]');
  await p.waitForURL(`${base}/`);
  await esperar(async () => (await eventos()).some((e) => e.nome === 'Zhang Min'));
  assert.equal((await eventos()).filter((e) => e.nome === 'Li Wei').length, nLi);
  assert.ok((await eventos()).some((e) => e.nome === 'Zhang Min' && e.tipo === 'abertura'));
  await p.goto(`${base}/conta/`);
  await p.click('#sair');
  await p.waitForURL(/entrar/);
  await p.waitForTimeout(500);
  await p.fill('#identificador', '923456789');
  await p.fill('#pin', '482915');
  await p.click('button[type=submit]');
  await p.waitForURL(`${base}/`);
  await esperar(async () => (await eventos()).filter((e) => e.nome === 'Li Wei').length > nLi);
  passo('tablet partilhado: os registos de cada pessoa ficam na conta certa');

  // Painel e computador
  await banco.consulta(`update utilizador set papel = 'coordenacao' where nome = 'Li Wei'`);
  const pc = await contexto.browser().newContext({ viewport: { width: 1280, height: 850 }, storageState: await contexto.storageState() });
  const q = await pc.newPage();
  q.on('pageerror', (e) => erros.push(e.message));
  await q.goto(`${base}/painel/`);
  await q.waitForSelector('.painel-tabela');
  if (imagens) await q.screenshot({ path: `${imagens}/10-painel-pc.png`, fullPage: true });
  await q.goto(`${base}/protocolos/hipertensao/`);
  if (imagens) await q.screenshot({ path: `${imagens}/11-hta-pc.png` });
  await q.evaluate(() => localStorage.setItem('tema', 'escuro'));
  await q.goto(`${base}/`);
  if (imagens) await q.screenshot({ path: `${imagens}/12-inicio-escuro-pc.png` });
  passo('painel da coordenação e versão de computador');
  assert.deepEqual(erros, []);
  console.log('\nTudo certo.');
} catch (e) {
  console.error('\nFALHOU em', p.url(), '\n', e, erros);
  await foto('falha');
  process.exitCode = 1;
} finally {
  await navegador.close();
  servidor.close();
  await banco.fechar();
}
