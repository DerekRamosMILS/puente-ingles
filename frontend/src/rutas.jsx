// Sistema de navegación con React Router (modo "data router" con loaders).
// Elegido después de comparar las opciones que dio la IA (docs/ia/README.md):
//  - createBrowserRouter + loader: los datos del detalle se cargan ANTES de mostrar la página
//    y los errores (404) caen en errorElement sin código repetido en cada página.
//  - Rutas protegidas agrupadas con <Outlet/>: una regla protege varias páginas.
import { createBrowserRouter } from 'react-router';
import { Diseno } from './componentes/Diseno.jsx';
import { RequiereSesion, RequierePermiso, SoloVisitantes } from './sesion/Protecciones.jsx';
import { Inicio } from './paginas/Inicio.jsx';
import { DetalleRecurso, cargarRecurso } from './paginas/DetalleRecurso.jsx';
import { Diccionario } from './paginas/Diccionario.jsx';
import { Favoritos } from './paginas/Favoritos.jsx';
import { Vocabulario } from './paginas/Vocabulario.jsx';
import { Entrar, Registro } from './paginas/Acceso.jsx';
import { Cuenta } from './paginas/Cuenta.jsx';
import { Panel } from './paginas/Panel.jsx';
import { FormularioRecurso } from './paginas/FormularioRecurso.jsx';
import { Usuarios } from './paginas/Usuarios.jsx';
import { NoEncontrado, SinPermiso, ErrorRuta } from './paginas/Errores.jsx';
import { Cargando } from './componentes/Estados.jsx';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <Diseno />,
    errorElement: <ErrorRuta />,
    // Lo que se ve mientras corre el loader al entrar directo a /recursos/12
    hydrateFallbackElement: <Cargando texto="Cargando Puente…" />,
    children: [
      { index: true, element: <Inicio /> },
      // Rutas dinámicas: el segmento :id / :palabra cambia según lo que se visita
      { path: 'recursos/:id', loader: cargarRecurso, element: <DetalleRecurso />, errorElement: <ErrorRuta /> },
      { path: 'diccionario', element: <Diccionario /> },
      { path: 'diccionario/:palabra', element: <Diccionario /> },
      {
        element: <SoloVisitantes />,
        children: [
          { path: 'entrar', element: <Entrar /> },
          { path: 'registro', element: <Registro /> },
        ],
      },
      { element: <RequiereSesion />, children: [{ path: 'cuenta', element: <Cuenta /> }] },
      {
        element: <RequierePermiso permiso="favoritos:gestionar" />,
        children: [{ path: 'favoritos', element: <Favoritos /> }],
      },
      {
        element: <RequierePermiso permiso="vocabulario:gestionar" />,
        children: [{ path: 'vocabulario', element: <Vocabulario /> }],
      },
      {
        element: <RequierePermiso permiso="panel:ver" />,
        children: [
          { path: 'panel', element: <Panel /> },
          { path: 'panel/recursos/nuevo', element: <FormularioRecurso /> },
          { path: 'panel/recursos/:id/editar', loader: cargarRecurso, element: <FormularioRecurso />, errorElement: <ErrorRuta /> },
        ],
      },
      {
        element: <RequierePermiso permiso="usuarios:gestionar" />,
        children: [{ path: 'admin/usuarios', element: <Usuarios /> }],
      },
      { path: 'sin-permiso', element: <SinPermiso /> },
      { path: '*', element: <NoEncontrado /> },
    ],
  },
]);
