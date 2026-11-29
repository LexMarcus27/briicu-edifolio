/* Aplica en orden los archivos de db/migraciones que aún no se hayan aplicado.
   Uso: npm run db:migrar */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { RAIZ } from '../server/config.js';
import { pool, transaccion } from '../server/db.js';

const carpeta = join(RAIZ, 'db', 'migraciones');
try {
  const hechas = await transaccion(async c => {
    await c.query('SELECT pg_advisory_xact_lock(727001)'); // evita dos migraciones a la vez
    await c.query(`CREATE TABLE IF NOT EXISTS migraciones (
      nombre text PRIMARY KEY, aplicada_en timestamptz NOT NULL DEFAULT now())`);
    const previas = new Set((await c.query('SELECT nombre FROM migraciones')).rows.map(r => r.nombre));
    const nuevas = readdirSync(carpeta).filter(f => f.endsWith('.sql') && !previas.has(f)).sort();
    for (const f of nuevas) {
      await c.query(readFileSync(join(carpeta, f), 'utf8'));
      await c.query('INSERT INTO migraciones (nombre) VALUES ($1)', [f]);
    }
    return nuevas;
  });
  console.log(hechas.length ? hechas.map(f => `✔ ${f}`).join('\n') : 'La base de datos ya está al día.');
} catch (e) {
  console.error('No se pudo migrar:', e.message || e.code);
  process.exitCode = 1;
} finally {
  await pool.end();
}
