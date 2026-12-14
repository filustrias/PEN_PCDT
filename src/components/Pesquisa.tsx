import { useEffect, useRef, useState } from 'react';
import { criarIndice } from '../lib/pesquisa';
import { registar } from '../lib/uso';
import type { Documento } from '../lib/conteudo';

const SUGESTOES = ['metformina', 'estatina', 'pé diabético', 'tensão alta', 'cetonas', 'referenciar'];

export default function Pesquisa() {
  const [termo, setTermo] = useState('');
  const [procurar, setProcurar] = useState<((t: string) => Documento[]) | null>(null);
  const [falhou, setFalhou] = useState(false);
  const registado = useRef('');
  const campo = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setTermo(new URLSearchParams(location.search).get('q') ?? '');
    campo.current?.focus();
    fetch('/pesquisa.json')
      .then((r) => { if (!r.ok) throw new Error(); return r.json(); })
      .then((d) => { const f = criarIndice(d); setProcurar(() => f); })
      .catch(() => setFalhou(true));
  }, []);

  const limpo = termo.trim();
  const resultados = procurar && limpo.length >= 2 ? procurar(limpo) : [];

  const anotar = (escolhido?: string) => {
    if (!procurar || limpo.length < 2 || (!escolhido && registado.current === limpo)) return;
    // Escolher um resultado logo a seguir pertence à mesma pesquisa: regista-se à parte, sem contar duas vezes
    const tipo = escolhido && registado.current === limpo ? 'escolha' : 'pesquisa';
    registado.current = limpo;
    registar(tipo, { termo: limpo.slice(0, 80), resultados: resultados.length, escolhido: escolhido ?? null });
  };
  // Regista a pesquisa quando a pessoa pára de escrever, não a cada letra
  useEffect(() => {
    if (!procurar || limpo.length < 2) return;
    history.replaceState(null, '', `?q=${encodeURIComponent(limpo)}`);
    const t = setTimeout(() => anotar(), 1800);
    return () => clearTimeout(t);
  }, [limpo, procurar]);

  return (
    <>
      <form className="pesquisa" role="search" onSubmit={(e) => { e.preventDefault(); anotar(); campo.current?.blur(); }}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5 20 20" /></svg>
        <input ref={campo} type="search" enterKeyHint="search" autoComplete="off" aria-label="Pesquisar nos protocolos"
          placeholder="Sintoma, medicamento, exame…" maxLength={80} value={termo} onChange={(e) => setTermo(e.target.value)} />
      </form>
      {falhou && <p className="erro" role="alert" style={{ marginTop: '1rem' }}>Não foi possível carregar a pesquisa. Abra a aplicação uma vez com internet.</p>}
      {limpo.length < 2 && <div className="sugestoes">{SUGESTOES.map((s) => <button key={s} type="button" onClick={() => setTermo(s)}>{s}</button>)}</div>}
      <p className="suave" role="status">
        {procurar && limpo.length >= 2 && (resultados.length
          ? `${resultados.length} ${resultados.length === 1 ? 'resultado' : 'resultados'}`
          : 'Nada encontrado. A pesquisa fica registada, para sabermos o que falta escrever.')}
      </p>
      <ul className="resultados">
        {resultados.map((r, i) => (
          <li key={i}><a href={r.rota} onClick={() => anotar(r.rota)}><span>{r.contexto}</span><strong>{r.titulo}</strong><p>{r.texto}</p></a></li>
        ))}
      </ul>
    </>
  );
}
