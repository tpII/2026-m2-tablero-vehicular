import { useEffect, useMemo, useState } from "react";
import { useMqtt } from "./useMqtt";

// Si el broker deja de mandar mensajes, despues de esto pasamos a simulado
const STALE_MS = 3000;


const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const round = (v, decimals) => Number(v.toFixed(decimals));

// Une los datos reales del ESP32 con el simulador de respaldo: el panel nunca
// se queda sin valores, y si el ESP32 se desconecta seguimos viendo algo.
export default function useTelemetry() {
  const {
    status,
    deviceStatus,
    data: mqttData,
    lastSeen,
    lastMessage,
  } = useMqtt();
  const [mock, setMock] = useState(MOCK_DATA);
  const [now, setNow] = useState(() => Date.now());

  const connected = status === "conectado";
  const live = connected && mqttData !== null && now - lastSeen < STALE_MS;

  // Fusionar dentro de useMemo mantiene la misma referencia mientras no cambien
  // las entradas. Armar el objeto en linea devolvia una referencia nueva en cadaconst MOCK_PERIOD_MS = 150
  // render, y eso hacia disparar en bucle los efectos que dependen de `data`.
  const data = useMemo(
    () => (live ? { ...mock, ...mqttData } : mock),
    [live, mock, mqttData],
  );

  return {
    data,
    source: live ? "esp32" : "offline",
    status: live ? "conectado" : connected ? "sin-datos" : status,
    deviceStatus,
    lastSeen,
    // Se pasa sin transformar: la consola de pruebas necesita el payload crudo
    // y el veredicto del parser, no solo los datos ya validados.
    lastMessage,
  };
}
