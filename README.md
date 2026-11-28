# Puente · Recursos gratuitos para aprender inglés

[![CI](https://github.com/DerekRamosMILS/puente-ingles/actions/workflows/ci.yml/badge.svg)](https://github.com/DerekRamosMILS/puente-ingles/actions/workflows/ci.yml)

Aplicación full stack con un catálogo público de recursos gratuitos para aprender inglés, organizados por nivel del Marco Común Europeo (A1–C2) y por habilidad. Incluye:

- un **diccionario inglés–español** conectado a dos APIs externas;
- **favoritos** y un **vocabulario personal** con modo de práctica para estudiantes;
- un **panel editorial** y **gestión de usuarios** protegidos por roles.

Entrega final del reto · Desarrollo Full Stack · Universidad Tecmilenio
Derek Joan Ramos del Ángel · AL07195561

- **Producción (Render + Aiven MySQL):** https://puente-ingles.onrender.com
- **Repositorio:** https://github.com/DerekRamosMILS/puente-ingles

## Tecnologías

| Capa | Herramientas |
|---|---|
| Frontend | React 19, React Router 7 (data router: `loader`, `errorElement`), Vite 7, CSS mobile-first, fuentes Fraunces y Atkinson Hyperlegible |
| Backend | Node.js 22, Express 5 (ESM) |
| Base de datos | MySQL 8 con `mysql2` (pool, consultas parametrizadas, migración automática) |
| Seguridad | JWT HS256 con roles y revocación (`version_token`), `bcryptjs`, `helmet` (CSP), `express-rate-limit`, límite de intentos de login, CORS |
| APIs externas | [Free Dictionary API](https://dictionaryapi.dev) (definiciones, fonética, audio), [Wiktionary REST](https://en.wiktionary.org/api/rest_v1/) (respaldo) y [MyMemory](https://mymemory.translated.net) (traducción) |
| Pruebas | Jest 30 + Supertest: 116 pruebas unitarias, funcionales y de seguridad contra MySQL real |
| Entrega continua | GitHub Actions (pruebas en Node 22 y 24, build del frontend, imagen Docker) → Render |
| Contenedores (opcional) | Dockerfile de dos etapas y `docker-compose.yml` con MySQL 8.4 |

## Estructura del proyecto

```
puente-ingles/
├── package.json                 Scripts de raíz: build (backend + frontend) y start, usados por Render
├── Dockerfile · docker-compose.yml · .dockerignore
├── .github/workflows/ci.yml     Integración continua
├── backend/
│   ├── server.js                Arranque: conecta con MySQL, migra la base y escucha el puerto
│   ├── db/                      schema.sql (usuarios, recursos, favoritos, vocabulario) y datos iniciales
│   ├── src/
│   │   ├── app.js               Middlewares, rutas, frontend compilado (SPA) y manejo de errores
│   │   ├── config/              env.js, db.js, inicializarBD.js (crea tablas y migra el esquema del avance)
│   │   ├── routes/              auth, recursos, usuarios, estudio (favoritos, diccionario, vocabulario)
│   │   ├── controllers/         Lógica HTTP de cada sección
│   │   ├── models/              Solo SQL: usuario, recurso, favorito, vocabulario
│   │   ├── services/            diccionario.service.js (consumo de las APIs externas)
│   │   ├── middleware/          auth (token, permisos, intentos), validacion, seguridad, errores, registro
│   │   └── utils/               ErrorApi, permisos (mapa rol → permiso), paginacion, catalogos
│   └── pruebas/
│       ├── unitarias/           paginación, permisos, validación, servicio del diccionario, errores
│       ├── funcionales/         auth, recursos, usuarios, estudio (flujos completos con Supertest)
│       └── seguridad/           inyección SQL, XSS/CSP, JWT alterado, escalada de privilegios, IDOR, fuerza bruta…
├── frontend/
│   ├── vite.config.js           Proxy /api → :3000 en desarrollo
│   └── src/
│       ├── main.jsx             Proveedores: Avisos → Sesión → Router
│       ├── rutas.jsx            Mapa de rutas, loaders y protecciones
│       ├── api/cliente.js       fetch con token, ErrorApi y expiración de sesión
│       ├── sesion/              SesionContext (localStorage, auto-logout, sincronía entre pestañas) y Protecciones
│       ├── componentes/         Diseño, tarjetas, paginación, estados, avisos, confirmación
│       ├── paginas/             Inicio, DetalleRecurso, Diccionario, Favoritos, Vocabulario, Acceso, Cuenta,
│       │                        Panel, FormularioRecurso, Usuarios, Errores
│       └── estilos/global.css
└── docs/
    ├── ia/                      Respuestas de Copilot y su evaluación (paginación, API externa, rutas)
    └── consultas-ia.md          Consultas del avance
```

Flujo de una petición: **ruta → middlewares (token → permiso → validación) → controlador → modelo o servicio → MySQL / API externa**. Cualquier error termina en el manejador central con el mismo formato JSON.

## Roles y permisos

Las rutas piden un **permiso**, no un rol. El mapa vive en `backend/src/utils/permisos.js`. El frontend recibe la lista de permisos del usuario y usa las mismas claves para mostrar menús y proteger rutas.

| Sección | Visitante | Estudiante | Editor | Admin |
|---|:-:|:-:|:-:|:-:|
| Catálogo, detalle y diccionario | ✔ | ✔ | ✔ | ✔ |
| Favoritos y vocabulario personal | — | ✔ | ✔ | ✔ |
| Panel editorial: crear y editar recursos **propios** | — | — | ✔ | ✔ |
| Editar recursos de otros / eliminar recursos | — | — | — | ✔ |
| Gestión de usuarios (crear, cambiar rol, desactivar) | — | — | — | ✔ |

**Sesión:**

- **Contenido del JWT:** `sub`, `nombre`, `rol`, `ver` y el emisor `puente-api`. Dura 2 h.
- **Rol vigente:** el servidor no confía en el rol del token. En cada petición lee de MySQL el rol, si la cuenta está activa y el `version_token`.
- **Revocación:** cerrar sesión, cambiar el rol o desactivar una cuenta sube `version_token`, y los tokens anteriores dejan de servir al instante.
- **Registro público:** siempre crea un **estudiante**. Mandar `"rol": "admin"` se rechaza con 400.

## Endpoints de la API

**Formato de las respuestas:**

- Éxito: `{ "ok": true, "datos": …, "paginacion?": … }`.
- Error: `{ "ok": false, "error": { "estado", "mensaje", "detalles?" } }`.

**Encabezado en las rutas protegidas:** `Authorization: Bearer <token>`.

| Método | Ruta | Acceso | Descripción | Códigos |
|---|---|---|---|---|
| GET | `/api/salud` | Público | Estado del servidor, de la base y versión desplegada | 200, 503 |
| POST | `/api/auth/registro` | Público (10/h por IP) | Crea una cuenta de estudiante y abre sesión | 201, 400, 409, 429 |
| POST | `/api/auth/login` | Público (5 fallos / 15 min) | Devuelve token, expiración, usuario y permisos | 200, 400, 401, 429 |
| GET | `/api/auth/perfil` | Sesión | Usuario actual y sus permisos | 200, 401 |
| POST | `/api/auth/logout` | Sesión | Invalida todos los tokens del usuario | 200, 401 |
| GET | `/api/recursos` | Público (`mios=true` requiere sesión) | Filtros `nivel, habilidad, tipo, q, orden, mios`; paginación `pagina, limite` | 200, 400, 401 |
| GET | `/api/recursos/estadisticas` | Público | Totales por nivel y habilidad | 200 |
| GET | `/api/recursos/:id` | Público | Un recurso | 200, 400, 404 |
| POST | `/api/recursos` | `recursos:crear` | Crea un recurso | 201, 400, 401, 403 |
| PUT | `/api/recursos/:id` | `recursos:editar` (+ dueño o admin) | Reemplaza un recurso | 200, 400, 401, 403, 404 |
| DELETE | `/api/recursos/:id` | `recursos:eliminar` | Elimina un recurso | 200, 401, 403, 404 |
| GET | `/api/usuarios` | `usuarios:gestionar` | Filtros `rol, activo, q`; paginado | 200, 400, 401, 403 |
| POST | `/api/usuarios` | `usuarios:gestionar` | Crea estudiante, editor o admin | 201, 400, 403, 409 |
| PATCH | `/api/usuarios/:id` | `usuarios:gestionar` | Cambia `rol` y/o `activo` (no el propio) | 200, 400, 403, 404 |
| GET | `/api/diccionario/:palabra` | Público (30/min por IP) | Definiciones, fonética, audio y traducción | 200, 400, 404, 429, 502, 504 |
| GET | `/api/favoritos` | `favoritos:gestionar` | Recursos favoritos, paginados | 200, 401, 403 |
| GET | `/api/favoritos/ids` | `favoritos:gestionar` | Solo los ids (para marcar corazones) | 200 |
| POST | `/api/favoritos/:recursoId` | `favoritos:gestionar` | Agrega un favorito | 201, 200, 404 |
| DELETE | `/api/favoritos/:recursoId` | `favoritos:gestionar` | Quita un favorito | 200, 404 |
| GET | `/api/vocabulario` | `vocabulario:gestionar` | Palabras guardadas; `q`, paginado | 200, 400 |
| POST | `/api/vocabulario` | `vocabulario:gestionar` | `{ palabra, nota? }`; el servidor consulta el diccionario | 201, 400, 404, 409, 502 |
| PUT | `/api/vocabulario/:id` | `vocabulario:gestionar` | Cambia la nota | 200, 400, 404 |
| DELETE | `/api/vocabulario/:id` | `vocabulario:gestionar` | Elimina una palabra (solo propias) | 200, 404 |

**Ejemplo de paginación** (`GET /api/recursos?nivel=B1&orden=titulo&pagina=2&limite=6`):

```json
"paginacion": { "pagina": 2, "limite": 6, "total": 14, "totalPaginas": 3, "hayAnterior": true, "haySiguiente": true }
```

## Integración con la API externa

`backend/src/services/diccionario.service.js`:

1. Valida y normaliza la palabra. Solo acepta letras, espacio, guion o apóstrofo, de 1 a 40 caracteres.
2. Revisa la caché en memoria (24 h, máx. 300 palabras).
3. Consulta Free Dictionary con un timeout de 5 s:
   - si la palabra no existe → 404;
   - si la API no responde a tiempo → 504;
   - si hay una falla de red o un JSON inválido → 502.
4. Normaliza la respuesta a un formato propio. El audio solo se acepta por `https`.
5. **Respaldo:** si Free Dictionary falla (5xx, 403 o timeout), consulta Wiktionary REST, que es la fuente original de esas definiciones, y limpia su HTML. En producción esto ocurrió de verdad: dictionaryapi.dev bloquea con 403 las IP de Render, y el respaldo mantiene el diccionario funcionando. Un 404 de la API principal significa que la palabra no existe, así que en ese caso no se reintenta.
6. Pide la traducción a MyMemory. Si esa API falla, la palabra se muestra igual, sin traducción.

El análisis de la sugerencia de la IA está en [`docs/ia/README.md`](docs/ia/README.md).

## Frontend y rutas

| Ruta | Página | Protección |
|---|---|---|
| `/` | Portada y catálogo con filtros en la URL | Pública |
| `/recursos/:id` | Detalle (con `loader`) | Pública |
| `/diccionario`, `/diccionario/:palabra` | Diccionario | Pública |
| `/entrar`, `/registro` | Acceso | Solo visitantes |
| `/cuenta` | Mi cuenta | Sesión |
| `/favoritos`, `/vocabulario` | Estudio personal y práctica | Permiso |
| `/panel`, `/panel/recursos/nuevo`, `/panel/recursos/:id/editar` | Panel editorial | `panel:ver` |
| `/admin/usuarios` | Gestión de usuarios | `usuarios:gestionar` |
| `/sin-permiso`, `*` | Errores 403 y 404 | — |

## Pruebas

```bash
cd backend
npm test                  # las 116 pruebas
npm run test:unitarias
npm run test:funcionales
npm run test:seguridad
npm run test:cobertura    # informe de cobertura (≈ 94 % de líneas)
```

Las pruebas usan una base separada (`puente_pruebas`) que se reinicia en cada archivo, y simulan las APIs externas.

## Depuración

```bash
cd backend
npm run debug             # node --inspect: abre chrome://inspect o el depurador de VS Code
npm run debug:pausa       # --inspect-brk: se detiene en la primera línea
```

## Cómo ejecutarlo en local

Requisitos: Node.js 22 y MySQL 8 (o Docker).

```bash
# Opción A — sin Docker
cd backend && cp .env.example .env     # completa DB_PASSWORD, JWT_SECRET y SEED_*
npm install && npm run dev             # API en http://localhost:3000
cd ../frontend && npm install && npm run dev   # React en http://localhost:5173

# Opción B — con Docker
docker compose up --build              # todo en http://localhost:3000
```

## Despliegue en producción

- **Base de datos:** Aiven for MySQL, con conexión TLS (`DB_SSL=true`, `DB_SSL_CA`).
- **Aplicación:** un servicio web de Render. Express sirve la API y también el build de React, así que todo está en un mismo dominio y no hace falta CORS.
  - Build: `npm run build` (instala el backend y compila el frontend).
  - Start: `npm start`.
  - Health check: `/api/salud`.
  - Auto-Deploy: solo cuando GitHub Actions termina en verde.
- **Variables de entorno:** las de `backend/.env.example`, con `NODE_ENV=production`.

En el plan gratuito de Render el servicio se duerme tras 15 minutos sin visitas. La primera petición puede tardar cerca de un minuto.

---
Proyecto académico · Los recursos del catálogo pertenecen a sus respectivos sitios. Datos del diccionario: Free Dictionary API (CC BY-SA 3.0) y MyMemory.
