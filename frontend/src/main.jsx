import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router/dom';
import '@fontsource/fraunces/600.css';
import '@fontsource/fraunces/700.css';
import '@fontsource/fraunces/600-italic.css';
import '@fontsource/atkinson-hyperlegible/400.css';
import '@fontsource/atkinson-hyperlegible/700.css';
import './estilos/global.css';
import { SesionProvider } from './sesion/SesionContext.jsx';
import { AvisosProvider } from './componentes/Avisos.jsx';
import { router } from './rutas.jsx';

createRoot(document.getElementById('raiz')).render(
  <StrictMode>
    <AvisosProvider>
      <SesionProvider>
        <RouterProvider router={router} />
      </SesionProvider>
    </AvisosProvider>
  </StrictMode>
);
