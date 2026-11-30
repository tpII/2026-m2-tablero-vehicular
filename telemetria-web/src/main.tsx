import React from 'react';
import ReactDOM from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import './index.css';

import Layout from './Layout';
import Home from './pages/Home';
import MQTT from './pages/MQTT';
import MqttProvider from './mqtt/MqttProvider';

// Definimos el árbol de rutas
const router = createBrowserRouter([
  {
    path: "/",
    element: <Layout />,
    children: [
      {
        path: "/", // Ruta por defecto (Inicio)
        element: <Home />,
      },
      {
        path: "/mqtt", // Ruta para la consola MQTT
        element: <MQTT />,
      }
    ],
  },
]);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <MqttProvider>
      <RouterProvider router={router} />
    </MqttProvider>
  </React.StrictMode>
);
