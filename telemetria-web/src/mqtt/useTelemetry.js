import { useEffect, useMemo, useState } from "react";
import { useMqtt } from "./useMqtt";

// Sin telemetria valida el tablero muestra cero en todas las mediciones.
// maxRpm no llega del ESP32: se mantiene como escala fija del medidor.
const OFFLINE_DATA = {
  velocidad: 0,
  rpm: 0,
  maxRpm: 6000,
  potenciometro: 0,
  corrienteMotor: 0,
  tensionMotor: 0,
  potenciaMotor: 0,
};

// Si el broker deja de mandar mensajes, despues de esto volvemos a cero.
const STALE_MS = 3000;

export default function useTelemetry() {
  const {
    status,
    deviceStatus,
    data: mqttData,
    lastSeen,
    lastMessage,
    historyCount,
    getHistory,
  } = useMqtt();
  const [now, setNow] = useState(() => Date.now());

  const connected = status === "conectado";
  // El semaforo depende solo del topic de estado (LWT retained del ESP32).
  const deviceOnline = deviceStatus === "online";
  // Los datos se muestran solo si el ESP32 esta online y el payload es reciente.
  const live =
    deviceOnline && connected && mqttData !== null && now - lastSeen < STALE_MS;

  // Reloj para detectar que los datos envejecieron (nadie re-renderiza solo).
  useEffect(() => {
    if (!live) return undefined;

    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [live]);

  // Referencia estable mientras no cambien las entradas: armar el objeto en
  // linea disparaba en bucle los efectos que dependen de `data`.
  const data = useMemo(
    () => (live ? { ...OFFLINE_DATA, ...mqttData } : OFFLINE_DATA),
    [live, mqttData],
  );

  return {
    data,
    source: live ? "esp32" : "offline",
    status: live ? "conectado" : connected ? "sin-datos" : status,
    deviceStatus,
    deviceOnline,
    lastSeen,
    // Se pasa sin transformar: la consola de pruebas necesita el payload crudo
    // y el veredicto del parser, no solo los datos ya validados.
    lastMessage,
    historyCount,
    getHistory,
  };
}
