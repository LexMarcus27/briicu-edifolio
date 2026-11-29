/* Hash de contraseñas con scrypt (incluido en Node). Formato: scrypt$N$sal$hash */
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derivar = promisify(scrypt);
const N = 32768;
const opciones = n => ({ N: n, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });

export const CLAVE_MINIMA = 10;

export async function hashClave(clave) {
  const sal = randomBytes(16);
  const h = await derivar(clave, sal, 32, opciones(N));
  return `scrypt$${N}$${sal.toString('base64')}$${h.toString('base64')}`;
}

export async function verificarClave(clave, guardado) {
  const [, n, sal, h] = guardado.split('$');
  const esperado = Buffer.from(h, 'base64');
  const calculado = await derivar(clave, Buffer.from(sal, 'base64'), esperado.length, opciones(Number(n)));
  return timingSafeEqual(esperado, calculado);
}

// Se compara contra este hash cuando el correo no existe, para que la respuesta
// tarde lo mismo y no revele qué correos están registrados.
export const HASH_FALSO = await hashClave(randomBytes(16).toString('hex'));
