// Dá (ou retira) o acesso ao painel: npm run coordenacao -- 923456789 [--retirar]
import { existsSync } from 'node:fs';
import { abrirBanco } from '../servidor/banco.mjs';
import { normalizarTelefone } from '../servidor/seguranca.mjs';

if (existsSync('.env')) process.loadEnvFile('.env');
const [quem, opcao] = process.argv.slice(2);
if (!quem) { console.error('Indique o telefone ou o e-mail da conta.'); process.exit(1); }
const banco = await abrirBanco();
const papel = opcao === '--retirar' ? 'participante' : 'coordenacao';
const [u] = await banco.consulta('update utilizador set papel = $2 where telefone = $1 or email = $1 returning nome, papel',
  [quem.includes('@') ? quem.toLowerCase() : normalizarTelefone(quem), papel]);
console.log(u ? `${u.nome}: ${u.papel}` : 'Conta não encontrada. A pessoa tem de se registar primeiro.');
await banco.fechar();
