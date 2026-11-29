/* Configuración: se lee del archivo .env de la raíz del proyecto.
   Las variables que ya existan en el entorno tienen prioridad sobre el archivo. */
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const RAIZ = fileURLToPath(new URL('..', import.meta.url));
const archivo = fileURLToPath(new URL('../.env', import.meta.url));
if (existsSync(archivo)) process.loadEnvFile(archivo);

const faltan = ['PGHOST', 'PGDATABASE', 'PGUSER', 'PGPASSWORD'].filter(k => !process.env[k]);
if (faltan.length) {
  console.error(`Faltan variables de conexión: ${faltan.join(', ')}. Copia .env.example como .env y complétalas.`);
  process.exit(1);
}

export const config = {
  host: process.env.HOST || '127.0.0.1',
  puerto: Number(process.env.PORT) || 3000,
  produccion: process.env.NODE_ENV === 'production',
  diasSesion: 30,
  zonaHoraria: 'America/Bogota'
};
