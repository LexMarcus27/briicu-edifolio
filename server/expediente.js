/* Lectura y escritura del expediente de un edificio. */
import { consulta, transaccion } from './db.js';
import { ErrorHttp } from './error.js';

// La asamblea vigente es la próxima; si no hay ninguna futura, la más reciente.
const ASAMBLEA_VIGENTE = `
  SELECT id, fecha, tipo, informe_compartido_en FROM asambleas
   WHERE edificio_id = $1
   ORDER BY (fecha >= current_date) DESC, abs(fecha - current_date) LIMIT 1`;

/* Devuelve la misma estructura que tenía el antiguo js/datos.js, más `informe`. */
export async function leer({ id: usuarioId, edificio_id: edificioId }) {
  const [edificio, asamblea, activos, historial, plan, vencimientos] = await Promise.all([
    consulta('SELECT * FROM edificios WHERE id = $1', [edificioId]),
    consulta(ASAMBLEA_VIGENTE, [edificioId]),
    consulta(`
      SELECT a.codigo AS id, a.nombre, a.zona, a.estado, a.ultima_intervencion AS ultima,
             a.proximo_paso AS proximo, a.mantenimiento_fecha AS mantenimiento, a.responsable,
             COALESCE((SELECT json_agg(h.descripcion ORDER BY h.orden)
                         FROM activo_hallazgos h WHERE h.activo_id = a.id), '[]') AS hallazgos,
             COALESCE((SELECT json_agg(json_build_array(d.etiqueta, d.valor) ORDER BY d.orden)
                         FROM activo_datos d WHERE d.activo_id = a.id), '[]') AS datos
        FROM activos a WHERE a.edificio_id = $1 ORDER BY a.orden, a.id`, [edificioId]),
    consulta(`
      SELECT i.fecha, a.codigo AS activo, i.tipo, i.responsable, i.soporte, i.verificado
        FROM intervenciones i JOIN activos a ON a.id = i.activo_id
       WHERE a.edificio_id = $1 ORDER BY i.fecha DESC, i.id DESC`, [edificioId]),
    consulta(`
      SELECT a.codigo AS activo, p.titulo, p.costo, p.plazo, p.fuente
        FROM plan_inversion p JOIN activos a ON a.id = p.activo_id
       WHERE p.edificio_id = $1 ORDER BY p.prioridad`, [edificioId]),
    consulta(`
      SELECT a.codigo AS activo, v.titulo, v.fecha, v.accion
        FROM vencimientos v JOIN activos a ON a.id = v.activo_id
       WHERE a.edificio_id = $1 ORDER BY v.fecha, v.id`, [edificioId])
  ]);
  const e = edificio.rows[0], as = asamblea.rows[0];
  const revisiones = as ? (await consulta(
    `SELECT count(*) AS total, COALESCE(bool_or(usuario_id = $2), false) AS mia
       FROM informe_revisiones WHERE asamblea_id = $1`, [as.id, usuarioId])).rows[0] : { total: 0, mia: false };

  return {
    edificio: {
      nombre: e.nombre,
      apartamentos: e.apartamentos,
      ciudad: e.ciudad,
      administracion: e.administracion,
      diagnostico: { fecha: e.diagnostico_fecha, firma: e.diagnostico_firma },
      asamblea: as ? { fecha: as.fecha, tipo: as.tipo } : null,
      consejeros: e.consejeros,
      fondoImprevistos: e.fondo_imprevistos,
      presupuestoAnual: e.presupuesto_anual
    },
    activos: activos.rows,
    historial: historial.rows,
    plan: plan.rows,
    vencimientos: vencimientos.rows,
    informe: {
      compartido: Boolean(as?.informe_compartido_en),
      revisiones: revisiones.total,
      revisadoPorMi: revisiones.mia
    }
  };
}

function texto(v, campo, { max = 200, obligatorio = true } = {}) {
  const t = typeof v === 'string' ? v.replaceAll('\0', '').trim() : '';
  if (!t && obligatorio) throw new ErrorHttp(400, `Falta completar: ${campo}.`);
  if (t.length > max) throw new ErrorHttp(400, `El campo ${campo} admite máximo ${max} caracteres.`);
  return t;
}

function fechaISO(v) {
  const d = typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T00:00:00Z`) : null;
  // El segundo control descarta fechas imposibles como 2026-02-31.
  if (!d || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v || v < '1900-01-01')
    throw new ErrorHttp(400, 'La fecha no es válida.');
  return v;
}

export async function registrarIntervencion(usuario, cuerpo) {
  const b = cuerpo ?? {};
  const codigo = texto(b.activo, 'activo');
  const fecha = fechaISO(b.fecha);
  const tipo = texto(b.tipo, 'tipo de intervención');
  const responsable = texto(b.responsable, 'responsable');
  const soporte = texto(b.soporte, 'soporte', { obligatorio: false });

  await transaccion(async c => {
    const { rows: [a] } = await c.query(
      `UPDATE activos SET ultima_intervencion = GREATEST(ultima_intervencion, $3::date)
        WHERE edificio_id = $1 AND codigo = $2
        RETURNING id, $3::date > current_date AS futura`, [usuario.edificio_id, codigo, fecha]);
    if (!a) throw new ErrorHttp(404, 'El activo no existe.');
    if (a.futura) throw new ErrorHttp(400, 'La fecha no puede ser futura.');
    await c.query(
      `INSERT INTO intervenciones (activo_id, fecha, tipo, responsable, soporte, verificado, registrado_por)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      // Sin soporte escrito, la intervención queda con el soporte pendiente.
      [a.id, fecha, tipo, responsable, soporte || 'Soporte', Boolean(soporte), usuario.id]);
  });
}

async function asambleaVigente(usuario) {
  const { rows: [as] } = await consulta(ASAMBLEA_VIGENTE, [usuario.edificio_id]);
  if (!as) throw new ErrorHttp(409, 'El edificio no tiene una asamblea programada.');
  return as.id;
}

export async function compartirInforme(usuario) {
  await consulta(
    `UPDATE asambleas SET informe_compartido_en = now(), informe_compartido_por = $2
      WHERE id = $1 AND informe_compartido_en IS NULL`, [await asambleaVigente(usuario), usuario.id]);
}

export async function marcarRevision(usuario, revisado) {
  const as = await asambleaVigente(usuario);
  await consulta(revisado
    ? 'INSERT INTO informe_revisiones (asamblea_id, usuario_id) VALUES ($1, $2) ON CONFLICT DO NOTHING'
    : 'DELETE FROM informe_revisiones WHERE asamblea_id = $1 AND usuario_id = $2', [as, usuario.id]);
}
