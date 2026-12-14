// Ligação ao Postgres. Em produção: DATABASE_URL (Neon).
// No computador local, sem DATABASE_URL: PGlite, um Postgres embutido, guardado em ~/.pen-pcdt/banco.
// Fica fora do projecto porque o OneDrive marca as pastas como só de leitura e o banco deixa de abrir.
import { readFile, mkdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';

const esquema = await readFile(new URL('./esquema.sql', import.meta.url), 'utf8');

const PASTA_LOCAL = join(homedir(), '.pen-pcdt', 'banco');

export async function abrirBanco({ url = process.env.DATABASE_URL, pasta = PASTA_LOCAL } = {}) {
  let banco;
  if (url) {
    const { default: pg } = await import('pg');
    const pool = new pg.Pool({ connectionString: url, max: 8 });
    pool.on('error', (e) => console.error('Ligação ao banco perdida:', e.message));
    banco = {
      consulta: async (sql, valores) => (await pool.query(sql, valores)).rows,
      executar: (sql) => pool.query(sql),
      fechar: () => pool.end(),
    };
  } else {
    if (process.env.NODE_ENV === 'production') throw new Error('Falta DATABASE_URL.');
    const { PGlite } = await import('@electric-sql/pglite');
    if (pasta) await mkdir(pasta, { recursive: true });
    const lite = pasta ? new PGlite(pasta) : new PGlite();
    banco = {
      consulta: async (sql, valores) => (await lite.query(sql, valores)).rows,
      executar: (sql) => lite.exec(sql),
      fechar: () => lite.close(),
    };
  }
  await banco.executar(esquema);
  return banco;
}
