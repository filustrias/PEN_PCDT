import { ErroApi } from './api';
import type { Perfil } from './uso';

export function lerPerfil(f: HTMLFormElement) {
  const d = new FormData(f);
  const t = (c: string) => String(d.get(c) ?? '').trim();
  const atende = t('atende_doentes') === 'sim';
  return {
    nome: t('nome'), categoria: t('categoria'), especialidade: t('especialidade'),
    anos_experiencia: t('anos_experiencia') === '' ? null : Number(t('anos_experiencia')),
    provincia: t('provincia'), municipio: t('municipio'), unidade: t('unidade'), nivel_atencao: t('nivel_atencao'),
    atende_doentes: atende, doentes_semana: atende ? t('doentes_semana') : '', condicoes: atende ? d.getAll('condicoes').map(String) : [],
    formacao_pen: t('formacao_pen') === 'sim',
  };
}

/** As perguntas clínicas só aparecem a quem atende doentes. */
export function ligarClinica(f: HTMLFormElement) {
  const caixa = f.querySelector<HTMLElement>('[data-clinica]')!;
  const ver = () => { caixa.hidden = f.querySelector<HTMLInputElement>('[name=atende_doentes]:checked')?.value !== 'sim'; };
  f.addEventListener('change', ver);
  ver();
}

export function preencher(f: HTMLFormElement, p: Perfil) {
  for (const [c, v] of Object.entries(p)) {
    const valores = Array.isArray(v) ? v : [typeof v === 'boolean' ? (v ? 'sim' : 'nao') : String(v ?? '')];
    for (const e of f.querySelectorAll<HTMLInputElement | HTMLSelectElement>(`[name="${c}"]`)) {
      if (e instanceof HTMLInputElement && (e.type === 'radio' || e.type === 'checkbox')) e.checked = valores.includes(e.value);
      else e.value = valores[0] ?? '';
    }
  }
}

/** Envia, mostra o erro junto ao campo certo e impede o envio duplo. */
export function aoEnviar(f: HTMLFormElement, accao: () => Promise<void>) {
  const erro = f.querySelector<HTMLElement>('.erro')!;
  f.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const botao = f.querySelector<HTMLButtonElement>('button[type=submit]')!;
    erro.hidden = true;
    f.querySelectorAll('[aria-invalid]').forEach((c) => c.removeAttribute('aria-invalid'));
    botao.disabled = true;
    try {
      await accao();
    } catch (e) {
      erro.textContent = e instanceof Error ? e.message : 'Não foi possível concluir.';
      erro.hidden = false;
      const campo = e instanceof ErroApi && e.campo ? f.querySelector<HTMLElement>(`[name="${e.campo}"]`) : null;
      campo?.setAttribute('aria-invalid', 'true');
      campo?.focus({ preventScroll: true });
      (campo ?? erro).scrollIntoView({ block: 'center' });
    } finally {
      botao.disabled = false;
    }
  });
}

/** Para onde voltar depois de entrar: só caminhos desta aplicação, nunca um endereço de fora. */
export function destino() {
  try {
    const u = new URL(new URLSearchParams(location.search).get('voltar') ?? '/', location.origin);
    return u.origin === location.origin && !/^\/(entrar|cadastro|api)\b/.test(u.pathname) ? u.pathname + u.search + u.hash : '/';
  } catch {
    return '/';
  }
}
