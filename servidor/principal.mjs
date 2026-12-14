import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { abrirBanco } from './banco.mjs';
import { criarAplicacao } from './aplicacao.mjs';

if (existsSync('.env')) process.loadEnvFile('.env');
const producao = process.env.NODE_ENV === 'production';

async function lerSegredo() {
  const s = process.env.SESSAO_SEGREDO;
  if (s?.length >= 32) return s;
  if (producao) throw new Error('Falta SESSAO_SEGREDO (32 ou mais caracteres).');
  await mkdir('.dados', { recursive: true });
  if (!existsSync('.dados/segredo')) await writeFile('.dados/segredo', randomBytes(32).toString('hex'));
  return readFile('.dados/segredo', 'utf8');
}

const app = criarAplicacao({
  banco: await abrirBanco(),
  segredo: await lerSegredo(),
  pasta: resolve('dist'),
  producao,
  convites: (process.env.CONVITES ?? '').split(',').map((c) => c.trim()).filter(Boolean),
  conviteObrigatorio: process.env.CONVITE_OBRIGATORIO === 'sim',
});
const porta = Number(process.env.PORT) || 4330;
app.listen(porta, () => console.log(`PEN Angola · protocolos em http://localhost:${porta}`));
