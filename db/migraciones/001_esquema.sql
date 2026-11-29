-- Edifolio: esquema inicial (PostgreSQL 14 o superior).
-- Se aplica con `npm run db:migrar`, que ejecuta cada archivo una sola vez dentro
-- de una transacción. Para cambiar el esquema, agrega 002_….sql; no edites este.

CREATE TABLE edificios (
  id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug              text    NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9-]+$'),
  nombre            text    NOT NULL,
  apartamentos      integer NOT NULL CHECK (apartamentos >= 0),
  ciudad            text    NOT NULL,
  administracion    text    NOT NULL,
  consejeros        integer NOT NULL DEFAULT 0 CHECK (consejeros >= 0),
  diagnostico_fecha date    NOT NULL,
  diagnostico_firma text    NOT NULL,
  -- Valores en pesos colombianos, sin centavos.
  fondo_imprevistos bigint  NOT NULL DEFAULT 0 CHECK (fondo_imprevistos >= 0),
  presupuesto_anual bigint  NOT NULL DEFAULT 0 CHECK (presupuesto_anual >= 0),
  creado_en         timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE usuarios (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  edificio_id bigint NOT NULL REFERENCES edificios (id) ON DELETE CASCADE,
  correo      text   NOT NULL UNIQUE CHECK (correo = lower(correo)),
  nombre      text   NOT NULL,
  rol         text   NOT NULL CHECK (rol IN ('admin', 'consejero')),
  clave_hash  text   NOT NULL,
  habilitado  boolean NOT NULL DEFAULT true,
  creado_en   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX usuarios_edificio_idx ON usuarios (edificio_id);

-- Solo se guarda el SHA-256 del token; el token vive en la cookie del navegador.
CREATE TABLE sesiones (
  token_hash bytea  PRIMARY KEY,
  usuario_id bigint NOT NULL REFERENCES usuarios (id) ON DELETE CASCADE,
  creada_en  timestamptz NOT NULL DEFAULT now(),
  expira_en  timestamptz NOT NULL
);
CREATE INDEX sesiones_usuario_idx ON sesiones (usuario_id);
CREATE INDEX sesiones_expira_idx ON sesiones (expira_en);

CREATE TABLE asambleas (
  id                     bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  edificio_id            bigint NOT NULL REFERENCES edificios (id) ON DELETE CASCADE,
  fecha                  date   NOT NULL,
  tipo                   text   NOT NULL,
  informe_compartido_en  timestamptz,
  informe_compartido_por bigint REFERENCES usuarios (id) ON DELETE SET NULL,
  UNIQUE (edificio_id, fecha)
);

-- Una fila por consejero que confirmó haber revisado el informe de la asamblea.
CREATE TABLE informe_revisiones (
  asamblea_id bigint NOT NULL REFERENCES asambleas (id) ON DELETE CASCADE,
  usuario_id  bigint NOT NULL REFERENCES usuarios (id) ON DELETE CASCADE,
  revisado_en timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (asamblea_id, usuario_id)
);

CREATE TABLE activos (
  id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  edificio_id         bigint NOT NULL REFERENCES edificios (id) ON DELETE CASCADE,
  codigo              text   NOT NULL CHECK (codigo ~ '^[a-z0-9-]+$'),
  nombre              text   NOT NULL,
  zona                text   NOT NULL,
  estado              text   NOT NULL CHECK (estado IN ('u', 'r', 'b')),  -- urgente, revisar, bien
  ultima_intervencion date,
  proximo_paso        text   NOT NULL,
  mantenimiento_fecha date,
  responsable         text   NOT NULL,
  orden               integer NOT NULL DEFAULT 0,
  UNIQUE (edificio_id, codigo),
  UNIQUE (edificio_id, id)  -- destino de la llave compuesta de plan_inversion
);

CREATE TABLE activo_datos (
  activo_id bigint  NOT NULL REFERENCES activos (id) ON DELETE CASCADE,
  orden     integer NOT NULL,
  etiqueta  text    NOT NULL,
  valor     text    NOT NULL,
  PRIMARY KEY (activo_id, orden)
);

CREATE TABLE activo_hallazgos (
  activo_id   bigint  NOT NULL REFERENCES activos (id) ON DELETE CASCADE,
  orden       integer NOT NULL,
  descripcion text    NOT NULL,
  PRIMARY KEY (activo_id, orden)
);

CREATE TABLE intervenciones (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  activo_id      bigint  NOT NULL REFERENCES activos (id) ON DELETE CASCADE,
  fecha          date    NOT NULL,
  tipo           text    NOT NULL,
  responsable    text    NOT NULL,
  soporte        text    NOT NULL,
  verificado     boolean NOT NULL DEFAULT false,  -- false: el soporte está pendiente
  registrado_por bigint  REFERENCES usuarios (id) ON DELETE SET NULL,
  creado_en      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX intervenciones_activo_fecha_idx ON intervenciones (activo_id, fecha DESC);

CREATE TABLE plan_inversion (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  edificio_id bigint  NOT NULL REFERENCES edificios (id) ON DELETE CASCADE,
  activo_id   bigint  NOT NULL,
  prioridad   integer NOT NULL CHECK (prioridad > 0),
  titulo      text    NOT NULL,
  costo       bigint  NOT NULL CHECK (costo >= 0),
  plazo       text    NOT NULL,
  -- La interfaz trata como financiado por el fondo lo que empieza por «Fondo».
  fuente      text    NOT NULL,
  FOREIGN KEY (edificio_id, activo_id) REFERENCES activos (edificio_id, id) ON DELETE CASCADE,
  UNIQUE (edificio_id, prioridad) DEFERRABLE INITIALLY IMMEDIATE
);

CREATE TABLE vencimientos (
  id        bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  activo_id bigint NOT NULL REFERENCES activos (id) ON DELETE CASCADE,
  titulo    text   NOT NULL,
  fecha     date   NOT NULL,
  accion    text   NOT NULL
);
CREATE INDEX vencimientos_activo_idx ON vencimientos (activo_id);
