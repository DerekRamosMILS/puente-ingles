# Consultas a IA: evaluación y adaptación (entrega final)

La actividad pide consultar una IA en tres puntos y **evaluar** la respuesta antes de usarla. La herramienta fue **GitHub Copilot (chat web, github.com/copilot), 28 de noviembre de 2026**. Las respuestas originales están sin editar en esta carpeta:

| Archivo | Pregunta |
|---|---|
| `1-paginacion.copilot.js` | Ejemplo de paginación en una API Express con MySQL |
| `2-api-externa.copilot.js` | Ejemplo básico de consumo de una API REST externa desde Express |
| `3-rutas-dinamicas.copilot.jsx` | Opciones de rutas dinámicas con React Router y protección de rutas |

Criterio de evaluación en los tres casos: **¿es correcto?, ¿es seguro?, ¿encaja con lo que ya existe en Puente (formato `{ ok, datos }`, `ErrorApi`, manejador central de errores)?**

---

## 1. Paginación

**Lo que propuso Copilot:** `parseInt(req.query.page) || 1`, `LIMIT ? OFFSET ?` con `pool.execute`, un `SELECT *` y luego un `COUNT(*)`, y la respuesta `{ data, meta: { total, totalPages, currentPage } }`.

Antes de juzgarla la probé en MySQL 8.0.46 con mysql2 3.24. **`LIMIT ? OFFSET ?` con `execute` sí funciona**, así que la base de la idea es válida.

| Aspecto | Ejemplo de Copilot | Problema | Cómo quedó en Puente |
|---|---|---|---|
| Lectura de parámetros | `parseInt(x) \|\| 1` | `'2abc'` se vuelve 2 y `'0'` o `'-5'` caen al valor por defecto sin avisar; el cliente no se entera de su error | `leerPaginacion()` valida con `/^\d{1,6}$/`, exige `pagina ≥ 1` y `1 ≤ limite ≤ máximo`, y si no cumple responde **400** con detalles por campo |
| Columnas | `SELECT *` | Aplicado a `usuarios`, expondría `password_hash` | Lista explícita de columnas (`CAMPOS_PUBLICOS`, `SELECCION`) |
| Filtros y orden | No tiene | Un `ORDER BY` armado con texto del usuario sería inyección SQL | Filtros por nivel, habilidad, tipo, texto y "mis recursos"; el orden sale de una **lista blanca** (`ORDENES_RECURSOS`) y el texto de `LIKE` se escapa (`% _ \`) |
| Consultas | Página y conteo una tras otra | Doble latencia hacia la base | Las dos consultas corren con `Promise.all` |
| Metadatos | `total, totalPages, currentPage` | `totalPages` da 0 si no hay resultados y el frontend tiene que calcular si hay página siguiente | `armarPaginacion()` → `{ pagina, limite, total, totalPaginas (mín. 1), hayAnterior, haySiguiente }` |
| Reutilización | Código dentro de una sola ruta | Se repetiría en cada listado | Middleware `validarPaginacion()` usado en recursos, usuarios, favoritos y vocabulario |

Cubierto por `pruebas/unitarias/paginacion.test.js` y por las pruebas funcionales de cada listado.

## 2. Consumo de una API externa

**Lo que propuso Copilot:** un `fetch` directo a la API dentro de la ruta, `if (!response.ok) return res.status(response.status).json(...)`, y devolver el JSON tal cual al cliente.

| Aspecto | Ejemplo de Copilot | Problema | Cómo quedó en Puente |
|---|---|---|---|
| Tiempo de espera | Ninguno | Si la API externa se cuelga, la petición del usuario se queda colgada | `AbortSignal.timeout(5000)` → **504** con mensaje claro |
| Validación de entrada | Ninguna | Se reenvía cualquier texto a un servicio de terceros | `validarPalabra`: solo letras, espacio, guion o apóstrofo, 1–40 caracteres → **400** |
| Errores | Copia el código de estado de la API y responde ahí mismo | Salta el manejador central; un 500 de la API externa parecería un error nuestro | Servicio `diccionario.service.js`: no encontrada → **404**, falla de red o respuesta inválida → **502**, todo vía `ErrorApi` y el manejador central |
| Forma de los datos | JSON crudo | El frontend depende del formato de un tercero | `normalizarEntradas()` devuelve un objeto propio y acotado (máx. 4 significados, 3 definiciones, audio solo `https`) |
| Disponibilidad | — | — | **Respaldo con Wiktionary REST** cuando la API principal falla (en producción dictionaryapi.dev bloquea con 403 a Render) |
| Rendimiento y límites | Sin caché | Cada búsqueda repetida golpea la API pública | Caché en memoria 24 h (máx. 300 palabras), `Cache-Control` de 1 h y límite de 30 consultas/min por IP |
| Segunda API | — | — | Traducción al español con MyMemory; si falla, la búsqueda **sigue funcionando** sin traducción (degradación elegante) |
| Integridad | — | — | Al guardar en el vocabulario, el servidor vuelve a consultar el diccionario: no confía en lo que mande el cliente |

En las pruebas `fetch` se simula con `jest.spyOn(globalThis, 'fetch')` para cubrir éxito, 404, caída, timeout, JSON inválido y caché sin depender de internet.

## 3. Rutas dinámicas en React Router

Copilot mostró dos opciones:

| Opción | Cómo funciona | Ventajas | Desventajas |
|---|---|---|---|
| A. `useParams` + `useEffect` | El componente se monta y luego pide los datos | Simple, conocida | Parpadeo de pantalla vacía, manejo de carga y errores repetido en cada página, condiciones de carrera al cambiar rápido de `:id` |
| **B. Data router** (`createBrowserRouter` + `loader` + `errorElement`) | La ruta carga sus datos antes de pintar | Datos listos al mostrar, errores centralizados por ruta, cancelación automática | Un poco más de configuración |

**Elegí la opción B.** Del ejemplo corregí:

- Usaba `recurso.nombre`, pero en la API el campo es `titulo`, y no desempaquetaba el formato `{ ok, datos }`. El `loader` usa el cliente `api()` del proyecto, que ya lo hace y convierte errores en `ErrorApi`.
- No validaba el `:id`: `/recursos/abc` ahora lanza un 404 propio sin llamar al servidor.
- La protección solo revisaba si había sesión. En Puente hay tres niveles: `RequiereSesion`, `RequierePermiso({ permiso })`, que usa **el mismo mapa de permisos que el backend**, y `SoloVisitantes`.
- Al recargar la página redirigía al login antes de restaurar la sesión. Ahora hay un estado `cargando` y `hydrateFallbackElement`.
- Después de iniciar sesión, el usuario vuelve a la página que intentaba abrir (`destinoTrasEntrar`).

---

**Conclusión:** las tres respuestas sirvieron como punto de partida, pero ninguna se podía copiar tal cual. Faltaban validación estricta, columnas explícitas, timeouts, manejo central de errores y protección por rol. La IA aceleró el arranque; la revisión y las pruebas decidieron la versión final.
