import tabela from '../dados/risco-africa-central.json';

export interface Dados { idade: number; sexo: 'mulher' | 'homem'; fuma: boolean; pas: number; peso: number; altura: number }
export const FONTE = tabela.fonte;

/** Faixas e condutas: PEN, p. 13–14. O limite de 20% segue a cor da tabela (20% ou mais). */
export const FAIXAS = [
  { ate: 5, id: 'f0', rotulo: 'Menos de 5%', pa: 'Considerar anti-hipertensivo se PA persistente ≥ 140/90 mmHg, conforme a política nacional.', estatina: false, retorno: 'Consulta aos 12 meses, se não iniciou tratamento.' },
  { ate: 10, id: 'f1', rotulo: '5% a menos de 10%', pa: 'Considerar anti-hipertensivo se PA persistente ≥ 140/90 mmHg, conforme a política nacional.', estatina: false, retorno: 'Consulta a cada 3 meses até atingir as metas; depois, a cada 6–9 meses.' },
  { ate: 20, id: 'f2', rotulo: '10% a menos de 20%', pa: 'Considerar anti-hipertensivo se PA persistente ≥ 140/90 mmHg.', estatina: false, retorno: 'Consulta a cada 3–6 meses.' },
  { ate: 30, id: 'f3', rotulo: '20% a menos de 30%', pa: 'Considerar anti-hipertensivo se PA persistente ≥ 130/80 mmHg.', estatina: true, retorno: 'Consulta a cada 3 meses. Sem redução do risco em 6 meses, referenciar.' },
  { ate: Infinity, id: 'f4', rotulo: '30% ou mais', pa: 'Considerar anti-hipertensivo se PA persistente ≥ 130/80 mmHg.', estatina: true, retorno: 'Consulta a cada 3 meses. Sem redução do risco em 6 meses, referenciar.' },
] as const;

export const calcularImc = (peso: number, alturaCm: number) => peso / (alturaCm / 100) ** 2;

export function calcularRisco(d: Dados) {
  if (!(d.idade >= 40 && d.idade < 75)) return null; // fora da tabela da OMS
  const inicio = Math.floor(d.idade / 5) * 5;
  const imc = calcularImc(d.peso, d.altura);
  const linha = d.pas >= 180 ? 0 : d.pas >= 160 ? 1 : d.pas >= 140 ? 2 : d.pas >= 120 ? 3 : 4;
  const coluna = imc < 20 ? 0 : imc < 25 ? 1 : imc < 30 ? 2 : imc < 35 ? 3 : 4;
  const grupo = (tabela.tabelas as Record<string, Record<string, number[][]>>)[`${d.sexo}-${d.fuma ? 'sim' : 'nao'}`];
  const valor = grupo[`${inicio}-${inicio + 4}`][linha][coluna];
  return { valor, imc, faixa: FAIXAS.find((f) => valor < f.ate)! };
}
