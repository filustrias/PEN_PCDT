export class ErroApi extends Error {
  constructor(public estado: number, mensagem: string, public campo?: string) { super(mensagem); }
}
export async function api<T>(rota: string, metodo = 'GET', corpo?: unknown): Promise<T> {
  let r: Response;
  try {
    r = await fetch(`/api${rota}`, {
      method: metodo, credentials: 'same-origin',
      ...(metodo !== 'GET' && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo ?? {}) }),
    });
  } catch { throw new ErroApi(0, 'Sem ligação à internet. Tente de novo quando houver rede.'); }
  const dados = await r.json().catch(() => ({}));
  if (!r.ok) throw new ErroApi(r.status, dados.erro ?? 'Não foi possível concluir.', dados.campo);
  return dados;
}
