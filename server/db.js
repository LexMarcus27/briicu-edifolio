import { config } from './config.js';
import pg from 'pg';

// Las fechas (date) viajan como 'AAAA-MM-DD', que es lo que espera la interfaz,
// y los bigint como número (los montos en pesos caben de sobra).
pg.types.setTypeParser(pg.types.builtins.DATE, v => v);
pg.types.setTypeParser(pg.types.builtins.INT8, Number);

// Host, puerto, base, usuario y contraseña salen de las variables PG* del .env.
export const pool = new pg.Pool({
  max: 10,
  connectionTimeoutMillis: 5000,
  options: `-c timezone=${config.zonaHoraria}`
});
pool.on('error', e => console.error('Conexión inactiva con PostgreSQL perdida:', e.message));

export const consulta = (sql, params) => pool.query(sql, params);

export async function transaccion(fn) {
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    const r = await fn(c);
    await c.query('COMMIT');
    return r;
  } catch (e) {
    await c.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}
