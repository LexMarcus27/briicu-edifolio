# Edifolio: base de datos y despliegue

| Carpeta | Contenido |
|---|---|
| `public/` | Interfaz. Es lo único que Nginx publica. |
| `server/` | API en Node + Express (`/api/…`) |
| `db/migraciones/` | Esquema de PostgreSQL. Un cambio nuevo va en un archivo nuevo (`002_….sql`). |
| `db/edificios/` | Datos de cada edificio en JSON, para la carga inicial |
| `scripts/` | Migrar, cargar un edificio, crear usuarios |
| `deploy/` | systemd, Nginx y script de despliegue |
| `.env` | Conexión a la base de datos. **No se sube al repo**; la plantilla es `.env.example`. |

## Roles

- **admin**: ve todo, registra intervenciones y comparte el informe.
- **consejero**: solo la vista del consejo; confirma que revisó el informe.

Cada usuario pertenece a un edificio y solo ve los datos de ese edificio.

## En tu computador

Necesita Node 20.12 o superior y PostgreSQL. Crea el rol y la base con la contraseña que está en `PGPASSWORD` del `.env`:

```powershell
& "C:\Program Files\PostgreSQL\18\bin\psql.exe" -h 127.0.0.1 -U postgres
```
```sql
CREATE ROLE edifolio LOGIN PASSWORD 'la-del-.env';
CREATE DATABASE edifolio OWNER edifolio;
\q
```
```powershell
npm install
npm run db:migrar
npm run db:cargar -- db/edificios/los-cedros.json
npm run usuario -- --correo tu@correo.com --nombre "Tu nombre" --rol admin
npm run dev
```
Abre <http://localhost:3000>.

## Primera vez en el VPS

Haz los pasos 1 a 3 antes de actualizar el código. Entre el `git pull` (paso 4) y la recarga de Nginx (paso 6) el sitio responde error unos minutos, porque `index.html` pasa a `public/`. **No uses el script viejo `~/deploy-edifolio.sh` para esta actualización.**

### 1. Paquetes
```bash
sudo apt update && sudo apt install -y postgresql nodejs npm
node --version    # debe ser v20.12 o superior
```
PostgreSQL escucha solo en localhost; no hay que abrir el 5432 en UFW.

### 2. Usuario de sistema
```bash
sudo useradd --system --no-create-home --shell /usr/sbin/nologin edifolio
```

### 3. Rol y base de datos
```bash
CLAVE=$(openssl rand -hex 24)
sudo -u postgres psql -v ON_ERROR_STOP=1 <<SQL
CREATE ROLE edifolio LOGIN PASSWORD '$CLAVE';
CREATE DATABASE edifolio OWNER edifolio;
SQL
```
No cierres la terminal: el paso 4 usa `$CLAVE`.

### 4. Código, `.env` y datos
```bash
cd /var/www/edifolio
git pull --ff-only
cp .env.example .env && chmod 600 .env
sed -i "s|^PGPASSWORD=.*|PGPASSWORD=$CLAVE|; s|^NODE_ENV=.*|NODE_ENV=production|" .env
sudo chgrp edifolio .env && chmod 640 .env    # lo leen lex y el servicio; nadie más
unset CLAVE

npm ci --omit=dev
npm run db:migrar
npm run db:cargar -- db/edificios/los-cedros.json
npm run usuario -- --correo admin@ejemplo.com --nombre "Nombre" --rol admin
npm run usuario -- --correo consejero@ejemplo.com --nombre "Nombre" --rol consejero
```

### 5. Servicio
```bash
sudo cp deploy/edifolio.service /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now edifolio
curl -s http://127.0.0.1:3000/api/salud       # {"ok":true}
```

### 6. Nginx
La IP real del visitante es necesaria para que el límite de intentos de ingreso funcione detrás de Cloudflare:
```bash
{ for u in ips-v4 ips-v6; do curl -fsS "https://www.cloudflare.com/$u"; echo; done \
    | sed '/^$/d; s/.*/set_real_ip_from &;/'
  echo 'real_ip_header CF-Connecting-IP;'; } | sudo tee /etc/nginx/conf.d/cloudflare-realip.conf

sudo cp /etc/nginx/sites-available/edifolio ~/nginx-edifolio.anterior
sudo cp deploy/nginx-edifolio.conf /etc/nginx/sites-available/edifolio
sudo nginx -t && sudo systemctl reload nginx
cp deploy/deploy-edifolio.sh ~/deploy-edifolio.sh && chmod +x ~/deploy-edifolio.sh
```
Después: Cloudflare → Caching → Purge Cache.

### 7. Verificar
```bash
curl -s  https://edifolio.briicu.com/api/salud                     # {"ok":true}
for r in api/expediente .env package.json server/index.js db/edificios/los-cedros.json; do
  curl -s -o /dev/null -w "%{http_code} $r\n" https://edifolio.briicu.com/$r   # 401 y luego 404
done
```

**Volver atrás:** `git switch --detach f3feab3`, restaurar `~/nginx-edifolio.anterior` y recargar Nginx.

## Uso diario

- **Publicar cambios:** push a `main` → `ssh briicu` → `~/deploy-edifolio.sh` (instala, migra y reinicia).
- **Cambiar una contraseña:** el mismo `npm run usuario`; además cierra las sesiones de esa persona.
- **Retirar el acceso:** `UPDATE usuarios SET habilitado = false WHERE correo = '…';`
- **Cargar un edificio nuevo:** copia `los-cedros.json` con otro `slug`, edítalo y usa `npm run db:cargar`.
- **Quitar un edificio (por ejemplo, el de muestra) con todo lo suyo, usuarios incluidos:** `DELETE FROM edificios WHERE slug = 'los-cedros';`
- **Consola SQL en el VPS:** `sudo -u postgres psql edifolio`
- **Registros:** `journalctl -u edifolio -f`
- **Copia de seguridad:** `sudo -u postgres pg_dump -Fc edifolio > ~/edifolio-$(date +%F).dump`
