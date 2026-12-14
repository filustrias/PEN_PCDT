import { useRef, useState, type FormEvent } from 'react';
import { calcularRisco, FONTE } from '../lib/risco';
import { registar } from '../lib/uso';

type Saida =
  | { tipo: 'evento' }
  | { tipo: 'idade'; idade: number }
  | { tipo: 'valor'; r: NonNullable<ReturnType<typeof calcularRisco>>; dm: boolean };

function Escolha({ nome, titulo, opcoes }: { nome: string; titulo: string; opcoes: [string, string][] }) {
  return (
    <fieldset><legend>{titulo}</legend><div className="opcoes">
      {opcoes.map(([v, r]) => <label className="opcao" key={v}><input type="radio" name={nome} value={v} required />{r}</label>)}
    </div></fieldset>
  );
}
function Numero({ nome, titulo, min, max, passo = '1' }: { nome: string; titulo: string; min: number; max: number; passo?: string }) {
  return (
    <div className="campo"><label htmlFor={nome}>{titulo}</label>
      <input id={nome} name={nome} type="number" inputMode="decimal" min={min} max={max} step={passo} required /></div>
  );
}

export default function Risco() {
  const [saida, setSaida] = useState<Saida | null>(null);
  const alvo = useRef<HTMLDivElement>(null);
  const calcular = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const n = (c: string) => Number(f.get(c));
    const r = calcularRisco({
      idade: n('idade'), sexo: f.get('sexo') as 'mulher' | 'homem', fuma: f.get('fuma') === 'sim',
      pas: n('pas'), peso: n('peso'), altura: n('altura'),
    });
    const s: Saida = f.get('evento') === 'sim' ? { tipo: 'evento' }
      : r ? { tipo: 'valor', r, dm: f.get('dm') === 'sim' }
      : { tipo: 'idade', idade: n('idade') };
    setSaida(s);
    registar('calculadora', { resultado: s.tipo }); // nunca os valores da pessoa
    requestAnimationFrame(() => alvo.current?.focus());
  };
  return (
    <>
      <form onSubmit={calcular} onChange={() => setSaida(null)}>
        <Escolha nome="evento" titulo="Já teve enfarte, angina, AVC, AIT ou doença vascular periférica, ou tem insuficiência renal?" opcoes={[['nao', 'Não'], ['sim', 'Sim']]} />
        <Escolha nome="sexo" titulo="Sexo" opcoes={[['mulher', 'Mulher'], ['homem', 'Homem']]} />
        <Escolha nome="fuma" titulo="Fuma, ou fumou nos últimos 12 meses?" opcoes={[['nao', 'Não'], ['sim', 'Sim']]} />
        <Escolha nome="dm" titulo="Tem diabetes?" opcoes={[['nao', 'Não ou não sabe'], ['sim', 'Sim']]} />
        <div className="dois">
          <Numero nome="idade" titulo="Idade (anos)" min={18} max={120} />
          <Numero nome="pas" titulo="PA sistólica (mmHg)" min={70} max={300} />
          <Numero nome="peso" titulo="Peso (kg)" min={25} max={300} passo="0.1" />
          <Numero nome="altura" titulo="Altura (cm)" min={100} max={230} />
        </div>
        <button className="botao botao-cheio botao-largo">Calcular o risco</button>
      </form>
      <div ref={alvo} tabIndex={-1} style={{ outline: 'none', scrollMarginTop: '5rem' }} aria-live="polite">
        {saida?.tipo === 'evento' && (
          <div className="risco-resultado">
            <div className="risco-valor f3"><strong>Risco elevado, sem precisar de tabela</strong></div>
            <div className="risco-corpo">
              <p>A pessoa precisa de intervenção intensiva no estilo de vida e da terapêutica farmacológica apropriada. A tabela poderia subestimar o risco.</p>
              <p className="fonte">PEN da OMS, p. 14</p>
            </div>
          </div>
        )}
        {saida?.tipo === 'idade' && <p className="aviso">A tabela da OMS abrange dos 40 aos 74 anos. Para {saida.idade} anos não há valor calculado.</p>}
        {saida?.tipo === 'valor' && (
          <div className="risco-resultado">
            <div className={`risco-valor ${saida.r.faixa.id}`}>
              <b>{saida.r.valor}%</b><span>risco de um evento cardiovascular, fatal ou não, em 10 anos</span>
            </div>
            <div className="risco-corpo">
              {saida.dm && <p className="erro" style={{ marginTop: '1rem' }}>Com diabetes, esta tabela subestima bastante o risco. Havendo laboratório, use a tabela com colesterol.</p>}
              <ul>
                <li>Aconselhar sobre alimentação, actividade física, tabaco e álcool.</li>
                <li>{saida.dm ? 'Tratar a hipertensão a partir de 130 e/ou 80 mmHg, por ter diabetes (PEN, p. 22).' : saida.r.faixa.pa}</li>
                {saida.r.faixa.estatina
                  ? <li>Dar uma estatina.</li>
                  : saida.dm && <li>Dar uma estatina depois dos 40 anos, por ter diabetes tipo 2, se isso não prejudicar o acesso aos medicamentos para a glicose e a PA (PEN, p. 22).</li>}
                <li>{saida.r.faixa.retorno}</li>
                {saida.r.valor >= 10 && <li>A OMS recomenda avaliar também com a tabela de laboratório (colesterol e diabetes).</li>}
              </ul>
              <p className="pequeno suave">IMC {saida.r.imc.toFixed(1).replace('.', ',')} kg/m². Conduta: PEN, p. 13–14. Tabela sem laboratório: {FONTE}</p>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
