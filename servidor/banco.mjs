// Ligação ao Postgres. Em produção: DATABASE_URL (Neon).
// No computador local, sem DATABASE_URL: PGlite, um Postgres embutido, guardado em .dados/.
import { readFile, mkdir } from 'node:fs/promises';

const esquema = await readFile(new URL('./esquema.sql', import.meta.url), 'utf8');

export async function abrirBanco({ url = process.env.DATABASE_URL, pasta = '.dados/banco' } = {}) {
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
