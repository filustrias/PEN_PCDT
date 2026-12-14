// Fila de uso no aparelho (IndexedDB). Usada pelas páginas e pelo service worker.
export interface Evento {
  id: string; utilizador: string; tipo: string; pagina: string | null; detalhe: Record<string, string | number | boolean | null>;
  duracao_s: number; sem_rede: boolean; instalada: boolean; aparelho: string; ocorrido_em: string;
}
export type Resultado = 'ok' | 'vazia' | 'sem-rede' | 'sem-sessao' | 'sem-conta';

let abertura: Promise<IDBDatabase> | undefined;
function abrir() {
  return (abertura ??= new Promise<IDBDatabase>((resolver, falhar) => {
    const p = indexedDB.open('pen-uso', 1);
    p.onupgradeneeded = () => {
      p.result.createObjectStore('eventos', { keyPath: 'id' });
      p.result.createObjectStore('estado');
    };
    p.onsuccess = () => resolver(p.result);
    p.onerror = () => { abertura = undefined; falhar(p.error); };
  }));
}
async function transaccao<T>(loja: 'eventos' | 'estado', modo: IDBTransactionMode, usar: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T> {
  const db = await abrir();
  return new Promise((resolver, falhar) => {
    const t = db.transaction(loja, modo);
    const pedido = usar(t.objectStore(loja));
    t.oncomplete = () => resolver((pedido ? pedido.result : undefined) as T);
    t.onerror = t.onabort = () => falhar(t.error);
  });
}

export const guardarEvento = (e: Evento) => transaccao('eventos', 'readwrite', (s) => s.put(e));
export const lerEstado = <T>(chave: string) => transaccao<T | undefined>('estado', 'readonly', (s) => s.get(chave));
export const guardarEstado = (chave: string, valor: unknown) => transaccao('estado', 'readwrite', (s) => s.put(valor, chave));

/** Só os eventos da conta actual: num tablet partilhado, os de outra pessoa esperam que ela volte a entrar. */
export async function pendentes(): Promise<Evento[]> {
  const dono = await lerEstado<string | null>('utilizador');
  const todos = await transaccao<Evento[]>('eventos', 'readonly', (s) => s.getAll());
  return dono ? todos.filter((e) => e.utilizador === dono) : [];
}

/** Retira os já recebidos, salvo se entretanto a duração mudou (a página continua aberta). */
async function retirar(ids: Set<string>, enviados: Evento[]) {
  const db = await abrir();
  await new Promise<void>((resolver, falhar) => {
    const t = db.transaction('eventos', 'readwrite');
    const s = t.objectStore('eventos');
    for (const e of enviados) if (ids.has(e.id)) {
      const p = s.get(e.id);
      p.onsuccess = () => { if (p.result && p.result.duracao_s === e.duracao_s) s.delete(e.id); };
    }
    t.oncomplete = () => resolver();
    t.onerror = t.onabort = () => falhar(t.error);
  });
}

export async function enviarFila(): Promise<Resultado> {
  if (!(await lerEstado('utilizador'))) return 'sem-conta';
  const fila = (await pendentes()).sort((a, b) => a.ocorrido_em.localeCompare(b.ocorrido_em));
  if (!fila.length) return 'vazia';
  for (let i = 0; i < fila.length; i += 100) {
    const lote = fila.slice(i, i + 100);
    let r: Response;
    try {
      r = await fetch('/api/uso', {
        method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enviado_em: new Date().toISOString(), eventos: lote }),
      });
    } catch { return 'sem-rede'; }
    if (r.status === 401) return 'sem-sessao';
    if (!r.ok) return 'sem-rede'; // falha do servidor: tudo fica guardado para a próxima
    const { aceites, rejeitados } = await r.json();
    await retirar(new Set([...aceites, ...rejeitados]), lote);
  }
  await guardarEstado('ultimo_envio', new Date().toISOString());
  return 'ok';
}
