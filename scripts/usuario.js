/* Crea un usuario, o cambia su contraseña, nombre y rol si el correo ya existe.
   Uso: npm run usuario -- --correo ana@correo.com --nombre "Ana Ruiz" --rol admin|consejero [--edificio slug]
   La contraseña se pide por teclado para que no quede en el historial de la terminal. */
import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import { parseArgs } from 'node:util';
import { CLAVE_MINIMA, hashClave } from '../server/claves.js';
import { pool, transaccion } from '../server/db.js';

// La salida de readline se descarta para que la contraseña no se vea al escribirla.
const rl = createInterface({
  input: process.stdin,
  output: new Writable({ write(_t, _c, fin) { fin(); } }),
  terminal: Boolean(process.stdin.isTTY)
});
const lineas = rl[Symbol.asyncIterator]();
rl.on('SIGINT', () => process.exit(130));
async function preguntar(t) {
  process.stdout.write(t);
  const { value } = await lineas.next();
  process.stdout.write('\n');
  return value ?? '';
}

try {
  const { values: o } = parseArgs({
    options: { correo: { type: 'string' }, nombre: { type: 'string' }, rol: { type: 'string' }, edificio: { type: 'string' } }
  });
  if (!o.correo?.includes('@') || !o.nombre?.trim() || !['admin', 'consejero'].includes(o.rol))
    throw new Error('uso: npm run usuario -- --correo … --nombre "…" --rol admin|consejero [--edificio slug]');
  const correo = o.correo.trim().toLowerCase();

  const { rows } = await pool.query(
    'SELECT id, slug, nombre FROM edificios WHERE $1::text IS NULL OR slug = $1 ORDER BY slug', [o.edificio ?? null]);
  if (!rows.length) throw new Error(o.edificio ? `no existe el edificio «${o.edificio}»` : 'primero carga un edificio con npm run db:cargar');
  if (rows.length > 1) throw new Error(`hay varios edificios; indica --edificio con uno de: ${rows.map(r => r.slug).join(', ')}`);

  const clave = await preguntar(`Contraseña para ${correo} (mínimo ${CLAVE_MINIMA} caracteres): `);
  if (clave.length < CLAVE_MINIMA || clave.length > 200)
    throw new Error(`la contraseña debe tener entre ${CLAVE_MINIMA} y 200 caracteres`);
  if (clave !== await preguntar('Repítela: ')) throw new Error('las contraseñas no coinciden');

  const hash = await hashClave(clave);
  const nuevo = await transaccion(async c => {
    const { rows: [u] } = await c.query(
      `INSERT INTO usuarios (edificio_id, correo, nombre, rol, clave_hash) VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (correo) DO UPDATE
         SET edificio_id = $1, nombre = $3, rol = $4, clave_hash = $5, habilitado = true
       RETURNING id, (xmax = 0) AS nuevo`, [rows[0].id, correo, o.nombre.trim(), o.rol, hash]);
    await c.query('DELETE FROM sesiones WHERE usuario_id = $1', [u.id]); // cierra sesiones anteriores
    return u.nuevo;
  });
  console.log(`✔ Usuario ${nuevo ? 'creado' : 'actualizado'}: ${correo} (${o.rol}) en ${rows[0].nombre}`);
} catch (e) {
  console.error('No se pudo guardar el usuario:', e.message || e.code);
  process.exitCode = 1;
} finally {
  rl.close();
  await pool.end();
}
