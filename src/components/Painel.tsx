import { useEffect, useState } from 'react';
import { api } from '../lib/api';

interface Pessoa {
  id: string; nome: string; contacto: string; categoria: string; unidade: string; papel: string; ultimo_uso: string | null;
  dias_activos: number; aberturas: number; protocolos: number; pesquisas: number; sem_rede: number; minutos: number;
}
interface Dados {
  dias: number; pessoas: Pessoa[];
  paginas: { pagina: string; vistas: number; pessoas: number; minutos: number }[];
  semResultado: { termo: string; vezes: number; pessoas: number }[];
  porDia: { dia: string; pessoas: number }[];
}
const data = (v: string | null) => (v ? new Date(v).toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' }) : 'Nunca');

function Tabela({ titulo, colunas, linhas }: { titulo: string; colunas: string[]; linhas: (string | number)[][] }) {
  return (
    <>
      <h2>{titulo}</h2>
      {linhas.length === 0 ? <p className="suave">Nada neste período.</p> : (
        <div className="tabela painel-tabela" tabIndex={0} role="region" aria-label={titulo}><table>
          <thead><tr>{colunas.map((c, i) => <th key={c} className={i ? 'n' : ''}>{c}</th>)}</tr></thead>
          <tbody>{linhas.map((l) => <tr key={l[0]}>{l.map((c, i) => <td key={i} className={i ? 'n' : ''}>{c}</td>)}</tr>)}</tbody>
        </table></div>
      )}
    </>
  );
}

export default function Painel() {
  const [dias, setDias] = useState(30);
  const [d, setD] = useState<Dados | null>(null);
  const [erro, setErro] = useState('');
  const [unidade, setUnidade] = useState('');
  const [pin, setPin] = useState<{ nome: string; pin: string } | null>(null);

  useEffect(() => {
    let vivo = true;
    setErro('');
    api<Dados>(`/painel?dias=${dias}`).then((x) => { if (vivo) setD(x); }).catch((e) => { if (vivo) setErro(e.message); });
    return () => { vivo = false; };
  }, [dias]);

  const repor = async (p: Pessoa) => {
    if (!confirm(`Criar um PIN provisório para ${p.nome}? O PIN actual deixa de funcionar.`)) return;
    try { setPin(await api('/painel/repor-pin', 'POST', { id: p.id })); scrollTo(0, 0); } catch (e) { setErro((e as Error).message); }
  };

  if (!d) return erro ? <p className="erro" role="alert" style={{ marginTop: '1rem' }}>{erro}</p> : <p className="suave">A carregar…</p>;
  const unidades = [...new Set(d.pessoas.map((p) => p.unidade))].sort();
  const pessoas = d.pessoas.filter((p) => !unidade || p.unidade === unidade);
  const soma = (c: 'minutos' | 'protocolos' | 'sem_rede') => pessoas.reduce((s, p) => s + p[c], 0);
  return (
    <>
      {erro && <p className="erro" role="alert" style={{ marginTop: '1rem' }}>{erro}</p>}
      {pin && (
        <div className="aviso" role="alert">
          <p>PIN provisório de <strong>{pin.nome}</strong>: <strong style={{ fontSize: '1.4rem', letterSpacing: '.1em' }}>{pin.pin}</strong></p>
          <p>Envie-o à pessoa. Não volta a ser mostrado.</p>
        </div>
      )}
      <div className="dois" style={{ maxWidth: '34rem', marginTop: '1.2rem' }}>
        <div className="campo"><label htmlFor="dias">Período</label>
          <select id="dias" value={dias} onChange={(e) => setDias(Number(e.target.value))}>{[7, 30, 90, 365].map((n) => <option key={n} value={n}>Últimos {n} dias</option>)}</select></div>
        <div className="campo"><label htmlFor="un">Unidade</label>
          <select id="un" value={unidade} onChange={(e) => setUnidade(e.target.value)}><option value="">Todas</option>{unidades.map((u) => <option key={u}>{u}</option>)}</select></div>
      </div>
      <div className="numeros">
        <div><b>{pessoas.length}</b>contas</div>
        <div><b>{pessoas.filter((p) => p.dias_activos > 0).length}</b>usaram no período</div>
        <div><b>{soma('protocolos')}</b>protocolos abertos</div>
        <div><b>{soma('minutos')}</b>minutos de leitura</div>
        <div><b>{soma('sem_rede')}</b>registos sem rede</div>
      </div>
      <div className="bloco-titulo"><h2>Por pessoa</h2><a href={`/api/painel.csv?dias=${dias}`} download>Descarregar para Excel (CSV)</a></div>
      <div className="tabela painel-tabela" tabIndex={0} role="region" aria-label="Uso por pessoa"><table>
        <thead><tr><th>Pessoa</th><th>Unidade</th><th>Último uso</th><th className="n">Dias activos</th><th className="n">Entradas</th><th className="n">Protocolos</th><th className="n">Pesquisas</th><th className="n">Minutos</th><th>PIN</th></tr></thead>
        <tbody>{pessoas.map((p) => (
          <tr key={p.id}>
            <th scope="row">{p.nome}<br /><span className="suave pequeno" style={{ fontWeight: 400 }}>{p.categoria} · {p.contacto}</span></th>
            <td>{p.unidade}</td><td>{data(p.ultimo_uso)}</td>
            <td className="n">{p.dias_activos}</td><td className="n">{p.aberturas}</td><td className="n">{p.protocolos}</td><td className="n">{p.pesquisas}</td><td className="n">{p.minutos}</td>
            <td>{p.papel === 'participante' && <button type="button" className="ligacao" onClick={() => repor(p)}>Repor</button>}</td>
          </tr>
        ))}</tbody>
      </table></div>
      <p className="suave pequeno">As tabelas seguintes contam todas as unidades.</p>
      <Tabela titulo="Pesquisas sem resultado" colunas={['Termo', 'Vezes', 'Pessoas']} linhas={d.semResultado.map((s) => [s.termo, s.vezes, s.pessoas])} />
      <Tabela titulo="Páginas mais vistas" colunas={['Página', 'Vistas', 'Pessoas', 'Minutos']} linhas={d.paginas.map((s) => [s.pagina, s.vistas, s.pessoas, s.minutos])} />
      <Tabela titulo="Pessoas activas por dia" colunas={['Dia', 'Pessoas']} linhas={[...d.porDia].reverse().map((s) => [s.dia.split('-').reverse().join('/'), s.pessoas])} />
    </>
  );
}
