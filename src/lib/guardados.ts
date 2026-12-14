import { perfil } from './uso';
interface Guardado { rota: string; titulo: string }
// Por conta, para não se misturarem num aparelho partilhado
const chave = (nome: string) => `pen-${nome}-${perfil()?.id ?? ''}`;
const ler = (nome: string): Guardado[] => { try { return JSON.parse(localStorage.getItem(chave(nome)) ?? '[]'); } catch { return []; } };
const gravar = (nome: string, v: Guardado[]) => localStorage.setItem(chave(nome), JSON.stringify(v));
export const recentes = () => ler('recentes');
export const favoritos = () => ler('favoritos');
export const marcarRecente = (g: Guardado) => gravar('recentes', [g, ...recentes().filter((x) => x.rota !== g.rota)].slice(0, 4));
export const eFavorito = (rota: string) => favoritos().some((x) => x.rota === rota);
export function alternarFavorito(g: Guardado) {
  const era = eFavorito(g.rota);
  gravar('favoritos', era ? favoritos().filter((x) => x.rota !== g.rota) : [...favoritos(), g]);
  return !era;
}
