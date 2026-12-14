import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { build } from 'esbuild';

const carregar = async (entrada) => {
  const r = await build({ entryPoints: [entrada], bundle: true, minify: true, write: false, format: 'esm', platform: 'node' });
  return import(`data:text/javascript;base64,${Buffer.from(r.outputFiles[0].text).toString('base64')}`);
};

test('risco: valores lidos na tabela impressa da OMS (HEARTS, p. 57)', async () => {
  const { calcularRisco } = await carregar('src/lib/risco.ts');
  const r = (idade, sexo, fuma, pas, imc) => calcularRisco({ idade, sexo, fuma, pas, peso: imc, altura: 100 })?.valor;
  assert.equal(r(72, 'homem', false, 185, 18), 25);
  assert.equal(r(74, 'mulher', true, 180, 35), 40);
  assert.equal(r(62, 'homem', true, 150, 27), 16);
  assert.equal(r(55, 'mulher', false, 119, 19.9), 3);
  assert.equal(r(40, 'homem', false, 120, 20), 2);
  assert.equal(r(49, 'mulher', true, 160, 30), 13);
  assert.equal(r(39, 'homem', false, 120, 25), undefined);
  assert.equal(r(75, 'homem', false, 120, 25), undefined);
});

test('pesquisa: acentos, erros de escrita, siglas e termos populares', async () => {
  const { criarIndice } = await carregar('src/lib/pesquisa.ts');
  const procurar = criarIndice(JSON.parse(await readFile('dist/pesquisa.json', 'utf8')));
  const rotas = (t, n = 3) => procurar(t).slice(0, n).map((d) => d.rota).join(' ');
  assert.match(rotas('tensao alta', 1), /hipertensao/);
  assert.match(rotas('hipertenção', 1), /hipertensao/);
  assert.match(rotas('HTA', 1), /hipertensao/);
  assert.match(rotas('açúcar no sangue', 1), /diabetes/);
  assert.match(rotas('metfromina'), /diabetes/);
  assert.match(rotas('pe diabetico', 4), /#dm-pes/);
  assert.match(rotas('estatina', 6), /risco-cardiovascular/);
  assert.match(rotas('DPOC', 1), /dpoc/);
  assert.equal(procurar('malária').length, 0);
});
