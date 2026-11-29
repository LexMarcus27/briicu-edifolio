/* Edifolio — servidor: API en /api y, en desarrollo, los archivos de public/.
   En el VPS, Nginx sirve public/ y solo reenvía /api a este proceso. */
import { join } from 'node:path';
import express from 'express';
import { config, RAIZ } from './config.js';
import { consulta, pool } from './db.js';
import { ErrorHttp } from './error.js';
import { entrar, exigir, salir, usuarioPublico } from './sesiones.js';
import * as expediente from './expediente.js';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 'loopback'); // la IP del visitante llega en X-Forwarded-For desde Nginx

const api = express.Router();
api.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  // Rechaza escrituras disparadas desde otro sitio (además de SameSite en la cookie).
  const origen = req.get('Sec-Fetch-Site');
  if (!['GET', 'HEAD'].includes(req.method) && origen && origen !== 'same-origin')
    throw new ErrorHttp(403, 'Origen no permitido.');
  next();
});
api.use(express.json({ limit: '20kb' }));

const responder = async (req, res) =>
  res.json({ usuario: usuarioPublico(req.usuario), ...(await expediente.leer(req.usuario)) });

// Cada escritura responde con el expediente ya actualizado.
const escribir = accion => async (req, res) => {
  await accion(req.usuario, req.body);
  await responder(req, res);
};

api.get('/salud', async (_req, res) => {
  await consulta('SELECT 1');
  res.json({ ok: true });
});
api.post('/sesion', entrar);
api.delete('/sesion', salir);
api.get('/expediente', exigir(), responder);
api.post('/intervenciones', exigir('admin'), escribir(expediente.registrarIntervencion));
api.post('/informe/compartir', exigir('admin'), escribir(expediente.compartirInforme));
api.put('/informe/revision', exigir('consejero'), escribir(u => expediente.marcarRevision(u, true)));
api.delete('/informe/revision', exigir('consejero'), escribir(u => expediente.marcarRevision(u, false)));

api.use((_req, _res, next) => next(new ErrorHttp(404, 'No existe.')));
api.use((e, _req, res, _next) => {
  // e.estado: errores propios. e.status < 500: peticiones mal formadas que detecta Express.
  const estado = e.estado ?? (e.status < 500 ? e.status : 500);
  if (estado === 500) console.error(e);
  const mensaje = e.estado ? e.message
    : estado === 500 ? 'Ocurrió un error en el servidor. Intenta de nuevo.' : 'La petición no es válida.';
  res.status(estado).json({ error: mensaje });
});

app.use('/api', api);
app.use(express.static(join(RAIZ, 'public')));

const servidor = app.listen(config.puerto, config.host, e => {
  if (e) {
    console.error('No se pudo iniciar el servidor:', e.message);
    process.exit(1);
  }
  console.log(`Edifolio en http://${config.host}:${config.puerto}`);
});

for (const s of ['SIGTERM', 'SIGINT']) {
  process.on(s, () => {
    servidor.close(() => pool.end().then(() => process.exit(0)));
    servidor.closeIdleConnections();
  });
}
