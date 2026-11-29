/* Inicio de sesión con cookie HttpOnly y roles. */
import { createHash, randomBytes } from 'node:crypto';
import { config } from './config.js';
import { consulta } from './db.js';
import { HASH_FALSO, verificarClave } from './claves.js';
import { ErrorHttp } from './error.js';

const COOKIE = config.produccion ? '__Host-edifolio' : 'edifolio';
const DURACION = config.diasSesion * 864e5;
const opcionesCookie = { httpOnly: true, sameSite: 'lax', secure: config.produccion, path: '/' };
const sha = t => createHash('sha256').update(t).digest();

function leerCookie(req) {
  for (const par of (req.headers.cookie || '').split(';')) {
    const i = par.indexOf('=');
    if (i > 0 && par.slice(0, i).trim() === COOKIE) return par.slice(i + 1).trim();
  }
  return null;
}

/* Freno a la fuerza bruta: intentos por IP y por correo + IP, en memoria.
   El intento se cuenta antes de verificar, para que las peticiones simultáneas
   no se salten el límite. */
const VENTANA = 15 * 60e3;
const intentos = new Map();
function contar(clave, max) {
  const ahora = Date.now();
  let r = intentos.get(clave);
  if (!r || r.hasta < ahora) intentos.set(clave, r = { n: 0, hasta: ahora + VENTANA });
  if (++r.n > max) throw new ErrorHttp(429, 'Demasiados intentos. Espera 15 minutos y vuelve a probar.');
}
setInterval(() => {
  const ahora = Date.now();
  for (const [k, r] of intentos) if (r.hasta < ahora) intentos.delete(k);
}, VENTANA).unref();

export const usuarioPublico = u => ({ nombre: u.nombre, rol: u.rol });

export async function entrar(req, res) {
  const { correo, clave } = req.body ?? {};
  if (typeof correo !== 'string' || typeof clave !== 'string' || !correo.trim() || !clave || correo.length > 200 || clave.length > 200)
    throw new ErrorHttp(400, 'Escribe tu correo y tu contraseña.');
  const c = correo.trim().toLowerCase();
  contar(`ip:${req.ip}`, 50);
  contar(`cuenta:${c}:${req.ip}`, 8);

  const { rows: [u] } = await consulta(
    'SELECT id, nombre, rol, clave_hash FROM usuarios WHERE correo = $1 AND habilitado', [c]);
  const coincide = await verificarClave(clave, u?.clave_hash ?? HASH_FALSO);
  if (!u || !coincide) throw new ErrorHttp(401, 'Correo o contraseña incorrectos.');
  intentos.delete(`cuenta:${c}:${req.ip}`);

  const token = randomBytes(32).toString('base64url');
  await consulta('DELETE FROM sesiones WHERE expira_en < now()');
  await consulta('INSERT INTO sesiones (token_hash, usuario_id, expira_en) VALUES ($1, $2, $3)',
    [sha(token), u.id, new Date(Date.now() + DURACION)]);
  res.cookie(COOKIE, token, { ...opcionesCookie, maxAge: DURACION });
  res.json({ usuario: usuarioPublico(u) });
}

export async function salir(req, res) {
  const token = leerCookie(req);
  if (token) await consulta('DELETE FROM sesiones WHERE token_hash = $1', [sha(token)]);
  res.clearCookie(COOKIE, opcionesCookie);
  res.status(204).end();
}

/* Deja pasar solo a usuarios con sesión vigente y, si se indican, con alguno de los roles. */
export const exigir = (...roles) => async (req, _res, next) => {
  const token = leerCookie(req);
  const { rows: [u] } = token ? await consulta(
    `SELECT u.id, u.edificio_id, u.nombre, u.rol
       FROM sesiones s JOIN usuarios u ON u.id = s.usuario_id
      WHERE s.token_hash = $1 AND s.expira_en > now() AND u.habilitado`, [sha(token)]) : { rows: [] };
  if (!u) throw new ErrorHttp(401, 'Inicia sesión para continuar.');
  if (roles.length && !roles.includes(u.rol)) throw new ErrorHttp(403, 'Tu usuario no tiene permiso para esta acción.');
  req.usuario = u;
  next();
};
