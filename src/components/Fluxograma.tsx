import { useRef, useState } from 'react';
import { registar } from '../lib/uso';

interface Opcao { rotulo: string; para: string }
interface No { tipo: string; texto: string; detalhe?: string; opcoes: Opcao[] }
interface Props { id: string; titulo: string; pagina: string; inicio: string; nos: Record<string, No> }
interface Passo { no: string; resposta: string }

export default function Fluxograma({ id, titulo, pagina, inicio, nos }: Props) {
  const [caminho, setCaminho] = useState<Passo[]>([]);
  const [actual, setActual] = useState(inicio);
  const caixa = useRef<HTMLDivElement>(null);
  const no = nos[actual];
  const ir = (destino: string, novo: Passo[]) => {
    setActual(destino);
    setCaminho(novo);
    requestAnimationFrame(() => caixa.current?.focus()); // o leitor de ecrã lê o passo novo
  };
  const escolher = (o: Opcao) => {
    ir(o.para, [...caminho, { no: actual, resposta: o.rotulo }]);
    if (!nos[o.para].opcoes.length) registar('fluxograma', { fluxograma: id, fim: o.para, passos: caminho.length + 1 });
  };
  return (
    <section className="fluxo" id={id} aria-labelledby={`${id}-t`}>
      <div className="bloco-titulo"><h3 id={`${id}-t`}>{titulo}</h3><span className="fonte">PEN, p. {pagina}</span></div>
      {caminho.length > 0 && (
        <ol className="fluxo-trilho">
          {caminho.map((c, i) => (
            <li key={i}>
              <span>{nos[c.no].texto} <strong>{c.resposta}</strong></span>
              <button className="ligacao" type="button" aria-label={`Mudar a resposta: ${nos[c.no].texto}`} onClick={() => ir(c.no, caminho.slice(0, i))}>Mudar</button>
            </li>
          ))}
        </ol>
      )}
      <div className={`fluxo-no ${no.tipo === 'referir' ? 'fluxo-referir' : ''}`} tabIndex={-1} ref={caixa}>
        <strong>{no.texto}</strong>
        {no.detalhe && <p>{no.detalhe}</p>}
      </div>
      {no.opcoes.length > 0 ? (
        <div className="fluxo-opcoes">{no.opcoes.map((o) => <button key={o.rotulo} type="button" onClick={() => escolher(o)}>{o.rotulo}</button>)}</div>
      ) : (
        <div className="botoes"><button type="button" className="botao" onClick={() => ir(inicio, [])}>Recomeçar</button></div>
      )}
    </section>
  );
}
