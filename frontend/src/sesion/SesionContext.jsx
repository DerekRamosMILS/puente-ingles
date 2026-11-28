// Sistema de sesiones del frontend.
// - Guarda token + usuario en localStorage y lo restaura al recargar.
// - Al arrancar valida la sesión contra /api/auth/perfil (el rol vigente lo dicta el servidor).
// - Cierra la sesión sola cuando el token expira o cuando la API responde 401.
// - Sincroniza pestañas: cerrar sesión en una la cierra en las demás.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api, guardarSesion, leerSesionGuardada, registrarAlExpirar, CLAVE_ALMACENAMIENTO } from '../api/cliente.js';
import { useAvisos } from '../componentes/Avisos.jsx';

const SesionContext = createContext(null);

export function SesionProvider({ children }) {
  const avisar = useAvisos();
  const [sesion, setSesion] = useState(() => leerSesionGuardada());
  const [cargando, setCargando] = useState(() => Boolean(leerSesionGuardada()));
  const temporizador = useRef(null);

  const terminar = useCallback(
    (mensaje) => {
      guardarSesion(null);
      setSesion(null);
      if (mensaje) avisar(mensaje, 'error');
    },
    [avisar]
  );

  const establecer = useCallback((datos) => {
    const nueva = { token: datos.token, expiraEn: datos.expiraEn, usuario: datos.usuario };
    guardarSesion(nueva);
    setSesion(nueva);
  }, []);

  // 401 desde cualquier llamada a la API → la sesión ya no es válida
  useEffect(() => {
    registrarAlExpirar((mensaje) => terminar(mensaje ?? 'Tu sesión terminó. Inicia sesión de nuevo.'));
  }, [terminar]);

  // Al cargar la app: confirma con el servidor que el token sigue vigente y trae el rol actual
  useEffect(() => {
    const guardada = leerSesionGuardada();
    if (!guardada) return;
    api('/auth/perfil')
      .then(({ datos }) => {
        const actualizada = { ...guardada, usuario: datos };
        guardarSesion(actualizada);
        setSesion(actualizada);
      })
      .catch(() => {})
      .finally(() => setCargando(false));
  }, []);

  // Cierre automático exactamente cuando vence el token
  useEffect(() => {
    clearTimeout(temporizador.current);
    if (!sesion) return;
    const restante = new Date(sesion.expiraEn).getTime() - Date.now();
    temporizador.current = setTimeout(() => terminar('Tu sesión expiró. Inicia sesión de nuevo.'), Math.max(restante, 0));
    return () => clearTimeout(temporizador.current);
  }, [sesion, terminar]);

  // Otra pestaña inició o cerró sesión
  useEffect(() => {
    const alCambiar = (evento) => {
      if (evento.key === CLAVE_ALMACENAMIENTO) setSesion(leerSesionGuardada());
    };
    window.addEventListener('storage', alCambiar);
    return () => window.removeEventListener('storage', alCambiar);
  }, []);

  const valor = useMemo(
    () => ({
      usuario: sesion?.usuario ?? null,
      cargando,
      expiraEn: sesion?.expiraEn ?? null,
      tienePermiso: (permiso) => Boolean(sesion?.usuario?.permisos?.includes(permiso)),
      async iniciarSesion(correo, password) {
        const { datos } = await api('/auth/login', { metodo: 'POST', cuerpo: { correo, password } });
        establecer(datos);
        return datos.usuario;
      },
      async registrarse(nombre, correo, password) {
        const { datos } = await api('/auth/registro', { metodo: 'POST', cuerpo: { nombre, correo, password } });
        establecer(datos);
        return datos.usuario;
      },
      async cerrarSesion() {
        try {
          await api('/auth/logout', { metodo: 'POST' }); // el servidor invalida el token
        } finally {
          terminar();
          avisar('Cerraste sesión. ¡Hasta pronto!');
        }
      },
    }),
    [sesion, cargando, establecer, terminar, avisar]
  );

  return <SesionContext.Provider value={valor}>{children}</SesionContext.Provider>;
}

export function useSesion() {
  return useContext(SesionContext);
}
