// Sesión real de depuración con el inspector de Node (protocolo Chrome DevTools).
// Arranca el backend con --inspect, pone un punto de interrupción en leerPaginacion,
// dispara una petición con ?pagina=0 y lee las variables en el momento de la pausa.
import { spawn } from 'node:child_process';

const RAIZ = new URL('..', import.meta.url).pathname;
const log = (...a) => console.log(...a);
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

const servidor = spawn('node', ['--inspect=127.0.0.1:9230', 'server.js'], {
  cwd: RAIZ, env: { ...process.env, PORT: '3200' }, stdio: ['ignore', 'pipe', 'pipe'],
});
let wsUrl;
servidor.stderr.on('data', (d) => {
  const t = d.toString();
  const m = t.match(/ws:\/\/\S+/);
  if (m) wsUrl = m[0];
  t.split('\n').filter(Boolean).forEach((l) => log('[node]', l));
});
servidor.stdout.on('data', (d) => d.toString().split('\n').filter(Boolean).forEach((l) => log('[node]', l)));

while (!wsUrl) await espera(100);
const ws = new WebSocket(wsUrl);
await new Promise((r) => ws.addEventListener('open', r));
let n = 0; const pend = new Map(); const pausas = [];
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pend.has(m.id)) { pend.get(m.id)(m.result ?? m.error); pend.delete(m.id); }
  if (m.method === 'Debugger.paused') pausas.push(m.params);
});
const cdp = (method, params = {}) => new Promise((r) => { const id = ++n; pend.set(id, r); ws.send(JSON.stringify({ id, method, params })); });

await cdp('Runtime.enable');
await cdp('Debugger.enable');
const bp = await cdp('Debugger.setBreakpointByUrl', { urlRegex: '.*utils/paginacion\\.js$', lineNumber: 24 });
log(`[inspector] punto de interrupción ${bp.breakpointId} → src/utils/paginacion.js:25`);
await cdp('Runtime.runIfWaitingForDebugger');
await espera(2500);

for (const url of ['/api/recursos?pagina=0&limite=6', '/api/recursos?pagina=2&limite=6']) {
  log(`\n$ curl "http://localhost:3200${url}"`);
  const peticion = fetch(`http://127.0.0.1:3200${url}`).then((r) => r.json().then((j) => [r.status, j]));
  while (!pausas.length) await espera(50);
  const pausa = pausas.shift();
  const marco = pausa.callFrames[0];
  log(`[inspector] PAUSA en ${marco.functionName}() ${marco.url.split('/').slice(-2).join('/')}:${marco.location.lineNumber + 1}`);
  log('[inspector] pila:', pausa.callFrames.slice(0, 3).map((f) => f.functionName || '(anónima)').join(' ← '));
  for (const expr of ['JSON.stringify(query)', 'pagina', 'limite', 'JSON.stringify(errores)']) {
    const r = await cdp('Debugger.evaluateOnCallFrame', { callFrameId: marco.callFrameId, expression: expr });
    log(`  > ${expr.padEnd(24)} = ${r.result.value ?? r.result.description}`);
  }
  await cdp('Debugger.resume');
  const [estado, cuerpo] = await peticion;
  log(`[respuesta] ${estado}`, JSON.stringify(cuerpo.error ?? cuerpo.paginacion));
}
ws.close();
servidor.kill();
