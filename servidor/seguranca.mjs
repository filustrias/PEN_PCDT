import { createHmac, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derivar = promisify(scrypt);
export const DURACAO_SESSAO_S = 180 * 24 * 3600;

export async function cifrarPin(pin) {
  const sal = randomBytes(16);
  return `${sal.toString('base64url')}.${(await derivar(pin, sal, 32)).toString('base64url')}`;
}

const PIN_FALSO = await cifrarPin('000000');
/** Sem conta, compara com um valor falso para a resposta demorar o mesmo. */
export async function conferirPin(pin, guardado) {
  const [sal, hash] = (guardado ?? PIN_FALSO).split('.').map((x) => Buffer.from(x, 'base64url'));
  return timingSafeEqual(await derivar(pin, sal, 32), hash) && Boolean(guardado);
}

export const pinAleatorio = () => String(randomInt(0, 1_000_000)).padStart(6, '0');

const assinar = (texto, segredo) => createHmac('sha256', segredo).update(texto).digest('base64url');

export function criarSessao(utilizador, segredo, agora = Date.now()) {
  const corpo = `${utilizador.id}.${utilizador.sessao_versao}.${Math.floor(agora / 1000) + DURACAO_SESSAO_S}`;
  return `${corpo}.${assinar(corpo, segredo)}`;
}

export function lerSessao(valor, segredo, agora = Date.now()) {
  const partes = (valor ?? '').split('.');
  if (partes.length !== 4) return null;
  const esperada = Buffer.from(assinar(partes.slice(0, 3).join('.'), segredo));
  const recebida = Buffer.from(partes[3]);
  if (esperada.length !== recebida.length || !timingSafeEqual(esperada, recebida)) return null;
  if (Number(partes[2]) * 1000 < agora) return null;
  return { id: partes[0], versao: Number(partes[1]) };
}

/** "923 456 789" → "+244923456789". Outros países precisam do indicativo com "+" ou "00". */
export function normalizarTelefone(texto) {
  let t = String(texto ?? '').replace(/[^\d+]/g, '').replace(/^00/, '+');
  if (/^9\d{8}$/.test(t)) t = `+244${t}`;
  else if (/^2449\d{8}$/.test(t)) t = `+${t}`;
  return /^\+[1-9]\d{7,14}$/.test(t) ? t : null;
}
