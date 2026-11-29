/* Carga un edificio completo desde un JSON (ver db/edificios/los-cedros.json).
   Uso: npm run db:cargar -- db/edificios/los-cedros.json */
import { readFileSync } from 'node:fs';
import { pool, transaccion } from '../server/db.js';

const ruta = process.argv[2];
try {
  if (!ruta) throw new Error('indica el archivo: npm run db:cargar -- db/edificios/<archivo>.json');
  const d = JSON.parse(readFileSync(ruta, 'utf8')), e = d.edificio;

  await transaccion(async c => {
    const insertar = async (tabla, fila) => {
      const k = Object.keys(fila);
      const marcas = k.map((_, i) => `$${i + 1}`).join(', ');
      const r = await c.query(`INSERT INTO ${tabla} (${k.join(', ')}) VALUES (${marcas}) RETURNING *`, Object.values(fila));
      return r.rows[0].id;
    };
    if ((await c.query('SELECT 1 FROM edificios WHERE slug = $1', [e.slug])).rowCount)
      throw new Error(`el edificio «${e.slug}» ya existe; no se modificó nada`);

    const edificio_id = await insertar('edificios', {
      slug: e.slug, nombre: e.nombre, apartamentos: e.apartamentos, ciudad: e.ciudad,
      administracion: e.administracion, consejeros: e.consejeros,
      diagnostico_fecha: e.diagnostico.fecha, diagnostico_firma: e.diagnostico.firma,
      fondo_imprevistos: e.fondoImprevistos, presupuesto_anual: e.presupuestoAnual
    });
    if (e.asamblea) await insertar('asambleas', { edificio_id, fecha: e.asamblea.fecha, tipo: e.asamblea.tipo });

    const ids = {};
    for (const [orden, a] of d.activos.entries()) {
      const activo_id = ids[a.id] = await insertar('activos', {
        edificio_id, codigo: a.id, nombre: a.nombre, zona: a.zona, estado: a.estado,
        ultima_intervencion: a.ultima ?? null, proximo_paso: a.proximo,
        mantenimiento_fecha: a.mantenimiento ?? null, responsable: a.responsable, orden
      });
      for (const [i, descripcion] of a.hallazgos.entries())
        await insertar('activo_hallazgos', { activo_id, orden: i, descripcion });
      for (const [i, [etiqueta, valor]] of a.datos.entries())
        await insertar('activo_datos', { activo_id, orden: i, etiqueta, valor });
    }
    const idActivo = codigo => {
      if (!ids[codigo]) throw new Error(`el activo «${codigo}» no está en la lista de activos`);
      return ids[codigo];
    };
    for (const h of d.historial) await insertar('intervenciones', {
      activo_id: idActivo(h.activo), fecha: h.fecha, tipo: h.tipo,
      responsable: h.responsable, soporte: h.soporte, verificado: h.verificado
    });
    for (const [i, p] of d.plan.entries()) await insertar('plan_inversion', {
      edificio_id, activo_id: idActivo(p.activo), prioridad: i + 1,
      titulo: p.titulo, costo: p.costo, plazo: p.plazo, fuente: p.fuente
    });
    for (const v of d.vencimientos) await insertar('vencimientos', {
      activo_id: idActivo(v.activo), titulo: v.titulo, fecha: v.fecha, accion: v.accion
    });
  });
  console.log(`✔ ${e.nombre}: ${d.activos.length} activos, ${d.historial.length} intervenciones, ` +
    `${d.plan.length} prioridades, ${d.vencimientos.length} vencimientos`);
} catch (e) {
  console.error('No se pudo cargar:', e.message || e.code);
  process.exitCode = 1;
} finally {
  await pool.end();
}
