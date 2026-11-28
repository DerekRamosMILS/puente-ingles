# Depuración con las herramientas de Node

## 1. Inspector de Node (`--inspect`)

`npm run debug` arranca el servidor con `node --inspect`. Desde ahí se puede conectar Chrome (`chrome://inspect`) o el depurador de VS Code. `npm run debug:pausa` usa `--inspect-brk`, que detiene la ejecución en la primera línea.

`npm run debug:sesion` (`backend/herramientas/sesion-depuracion.mjs`) automatiza una sesión completa con el mismo protocolo que usa Chrome DevTools:

1. Arranca el servidor con `--inspect`.
2. Pone un punto de interrupción en `src/utils/paginacion.js:25`.
3. Hace dos peticiones al API.
4. En cada pausa evalúa las variables locales y muestra la pila de llamadas.

Salida real (28/nov/2026):

```
[node] Debugger listening on ws://127.0.0.1:9230/38d92153-695e-4fa3-a7b9-92e37c004656
[node] For help, see: https://nodejs.org/learn/getting-started/debugging
[node] Debugger attached.
[inspector] punto de interrupción 2:24:0:.*utils/paginacion\.js$ → src/utils/paginacion.js:25
[node] ✔ Conectado a MySQL: 127.0.0.1:3306/puente
[node] ✔ Tablas verificadas: usuarios, recursos, favoritos, vocabulario
[node] ✔ Puente en línea → http://localhost:3200  (entorno: development)

$ curl "http://localhost:3200/api/recursos?pagina=0&limite=6"
[inspector] PAUSA en leerPaginacion() :25
[inspector] pila: leerPaginacion ← validarFiltrosRecursos ← handleRequest
  > JSON.stringify(query)    = {"pagina":"0","limite":"6"}
  > pagina                   = 1
  > limite                   = 6
  > JSON.stringify(errores)  = {"pagina":"La página debe ser un entero mayor o igual a 1."}
[respuesta] 400 {"estado":400,"mensaje":"Los filtros no son válidos.","detalles":{"pagina":"La página debe ser un entero mayor o igual a 1."}}

$ curl "http://localhost:3200/api/recursos?pagina=2&limite=6"
[node] 2026-11-28T15:09:35.016Z  GET /api/recursos?pagina=0&limite=6 → 400 (184.3 ms)
[inspector] PAUSA en leerPaginacion() :25
[inspector] pila: leerPaginacion ← validarFiltrosRecursos ← handleRequest
  > JSON.stringify(query)    = {"pagina":"2","limite":"6"}
  > pagina                   = 2
  > limite                   = 6
  > JSON.stringify(errores)  = {}
[respuesta] 200 {"pagina":2,"limite":6,"total":14,"totalPaginas":3,"hayAnterior":true,"haySiguiente":true}
[node] 2026-11-28T15:09:35.256Z  GET /api/recursos?pagina=2&limite=6 → 200 (235.3 ms)
[node] Debugger ending on ws://127.0.0.1:9230/38d92153-695e-4fa3-a7b9-92e37c004656
[node] For help, see: https://nodejs.org/learn/getting-started/debugging
```

**Qué demuestra:**

- Con `?pagina=0`, `leerPaginacion` llena `errores.pagina` y la petición termina en **400**. El ejemplo de la IA lo convertía en silencio en la página 1.
- La pila `leerPaginacion ← validarFiltrosRecursos` confirma que la validación ocurre en el middleware, **antes** de llegar al controlador y a MySQL.

## 2. Errores encontrados al depurar durante el desarrollo

| Síntoma | Herramienta | Causa | Solución |
|---|---|---|---|
| Un middleware validaba bien, pero la prueba unitaria no veía `req.filtros` | Jest + `console.log` del objeto `req` | El ayudante de pruebas copiaba `req` con spread, así que las mutaciones del middleware se perdían | Mutar el mismo objeto `req` |
| La prueba de inyección `UNION SELECT` devolvía 400 en lugar de 200 sin datos | Respuesta `detalles` del manejador central | El texto pasaba de 60 caracteres y la validación de `q` lo rechazaba antes | Ajustar la carga útil de la prueba; la validación era correcta |
| La prueba de fuerza bruta daba 429 antes de tiempo | Encabezado `Retry-After` + lectura del limitador | Un login fallido anterior del mismo archivo compartía la IP | Cada prueba usa su propia IP (`X-Forwarded-For`) |
| Tras iniciar sesión, la app a veces volvía a la portada en lugar de la página pedida | Playwright + React Router | Dos navegaciones en carrera (`SoloVisitantes` y `Entrar`) | Una sola función `destinoTrasEntrar` usada por ambos |
| Aviso "No HydrateFallback element provided" en la consola | Consola del navegador | El data router no tenía un elemento de carga inicial | `hydrateFallbackElement` en `rutas.jsx` |

## 3. Registro de peticiones

`middleware/registro.middleware.js` imprime el método, la ruta, el estado y el tiempo de cada petición; se ve en la salida de arriba. En Render esas líneas aparecen en **Logs**, y es la primera fuente para diagnosticar en producción.
