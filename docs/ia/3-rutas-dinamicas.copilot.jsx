// Respuesta original de GitHub Copilot (28/nov/2026), sin cambios.
// Pregunta: rutas dinámicas en React Router (/recursos/:id con datos de una API), una ruta protegida
// para usuarios con sesión y una página 404; comparar opciones si hay varias.
// React Router 6.4+
// La app proporciona el estado real de sesión mediante AuthContext.
import {
  createBrowserRouter,
  Navigate,
  Outlet,
  RouterProvider,
  useLoaderData,
  useLocation,
  useRouteError,
} from "react-router-dom";
import { useContext } from "react";
import { AuthContext } from "./AuthContext";

async function recursoLoader({ params }) {
  const response = await fetch(`/api/recursos/${params.id}`);

  if (response.status === 404) {
    throw new Response("Recurso no encontrado", { status: 404 });
  }
  if (!response.ok) {
    throw new Response("No se pudo cargar el recurso", {
      status: response.status,
    });
  }

  return response.json();
}

function DetalleRecurso() {
  const recurso = useLoaderData();

  return (
    <main>
      <h1>{recurso.nombre}</h1>
      <p>{recurso.descripcion}</p>
    </main>
  );
}

function RequiereSesion() {
  const { usuario } = useContext(AuthContext);
  const location = useLocation();

  return usuario
    ? <Outlet />
    : <Navigate to="/login" replace state={{ from: location }} />;
}

function Cuenta() {
  const { usuario } = useContext(AuthContext);
  return <h1>Hola, {usuario.nombre}</h1>;
}

function NoEncontrado() {
  return <h1>404: página no encontrada</h1>;
}

function ErrorRuta() {
  const error = useRouteError();

  if (error.status === 404) return <NoEncontrado />;
  return <h1>Error al cargar la página</h1>;
}

const router = createBrowserRouter([
  {
    path: "/",
    errorElement: <ErrorRuta />,
    children: [
      {
        path: "recursos/:id",
        loader: recursoLoader,
        element: <DetalleRecurso />,
      },
      {
        element: <RequiereSesion />,
        children: [{ path: "cuenta", element: <Cuenta /> }],
      },
      { path: "*", element: <NoEncontrado /> },
    ],
  },
]);

export default function App() {
  return <RouterProvider router={router} />;
}

// Explicación de Copilot: recursos/:id captura el identificador, y el loader obtiene los datos antes de mostrar
// la página. Para una petición sencilla también puedes leer id con useParams() y cargar con useEffect; los
// loaders suelen facilitar estados de navegación y manejo de errores. La protección con <Outlet /> es cómoda
// para agrupar rutas; alternativamente, puedes comprobar la sesión dentro de cada página. En ambos casos,
// valida también la sesión en el servidor: proteger una ruta del cliente no protege la API.
