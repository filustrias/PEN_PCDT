import { enviarFila, guardarEstado, guardarEvento, pendentes, type Evento, type Resultado } from './fila';

export interface Perfil {
  id: string; nome: string; telefone: string | null; email: string | null; papel: string; pin_provisorio: boolean; categoria: string; especialidade: string | null;
  anos_experiencia: number | null; provincia: string; municipio: string | null; unidade: string; nivel_atencao: string;
  atende_doentes: boolean; doentes_semana: string | null; condicoes: string[]; formacao_pen: boolean;
}
const CHAVE = 'pen-perfil';
export function perfil(): Perfil | null {
  try { return JSON.parse(localStorage.getItem(CHAVE) ?? 'null'); } catch { return null; }
}
export async function guardarPerfil(p: Perfil | null) {
  if (p) localStorage.setItem(CHAVE, JSON.stringify(p)); else localStorage.removeItem(CHAVE);
  await guardarEstado('utilizador', p?.id ?? null);
}

export const instalada = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
function aparelho() {
  let id = localStorage.getItem('pen-aparelho');
  if (!id) localStorage.setItem('pen-aparelho', (id = crypto.randomUUID()));
  return id;
}

const avisar = (estado?: Resultado) => dispatchEvent(new CustomEvent('pen:fila', { detail: estado }));

function criar(tipo: string, detalhe: Evento['detalhe'] = {}): Evento | null {
  const p = perfil();
  return p && {
    id: crypto.randomUUID(), utilizador: p.id, tipo, pagina: location.pathname, detalhe, duracao_s: 0,
    sem_rede: !navigator.onLine, instalada: instalada(), aparelho: aparelho(), ocorrido_em: new Date().toISOString(),
  };
}
export async function registar(tipo: string, detalhe?: Evento['detalhe']) {
  const e = criar(tipo, detalhe);
  if (!e) return;
  try { await guardarEvento(e); avisar(); } catch { /* sem espaço no aparelho: a leitura não pode falhar por isto */ }
}

let aEnviar: Promise<Resultado> | undefined;
export function enviar(): Promise<Resultado> {
  return (aEnviar ??= (async () => {
    const r = navigator.onLine ? await enviarFila().catch((): Resultado => 'sem-rede') : 'sem-rede';
    avisar(r);
    return r;
  })().finally(() => { aEnviar = undefined; }));
}
/** Pede ao sistema que envie mesmo com a aplicação fechada (Android; o iPhone não tem esta função). */
async function agendar() {
  try {
    const r = await navigator.serviceWorker?.getRegistration();
    await (r as unknown as { sync?: { register(t: string): Promise<void> } })?.sync?.register('pen-uso');
  } catch { /* envia-se ao voltar a abrir */ }
}

/** Conta o tempo só com a página visível e guarda-o aos poucos, para nada se perder se a aplicação for fechada. */
export async function iniciarRegisto() {
  const p = perfil();
  if (!p) return;
  await guardarEstado('utilizador', p.id).catch(() => {});

  // Nova abertura: mais de 30 minutos desde a última actividade
  const ultima = Number(localStorage.getItem(`pen-actividade-${p.id}`) ?? 0);
  if (Date.now() - ultima > 30 * 60_000) await registar('abertura');
  const activo = () => localStorage.setItem(`pen-actividade-${p.id}`, String(Date.now()));
  activo();

  const pagina = criar('pagina')!;
  let desde = document.visibilityState === 'visible' ? performance.now() : null;
  let acumulado = 0;
  const guardar = () => {
    if (perfil()?.id !== p.id) return Promise.resolve(); // saiu da conta entretanto
    const total = acumulado + (desde === null ? 0 : performance.now() - desde);
    pagina.duracao_s = Math.min(Math.round(total / 1000), 4 * 3600);
    if (desde !== null) activo();
    return guardarEvento({ ...pagina }).then(() => avisar(), () => {});
  };
  await guardar();
  setInterval(() => { if (desde !== null) guardar(); }, 10_000);
  setInterval(() => { if (desde !== null) enviar(); }, 60_000);
  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState === 'hidden') {
      if (desde !== null) { acumulado += performance.now() - desde; desde = null; }
      await guardar();
      agendar();
      enviar();
    } else { desde = performance.now(); enviar(); }
  });
  addEventListener('online', () => enviar());
  addEventListener('offline', () => { avisar('sem-rede'); agendar(); });
  enviar();
}
export const contarPendentes = async () => (await pendentes()).length;
