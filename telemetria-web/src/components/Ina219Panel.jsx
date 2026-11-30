import { useEffect, useRef } from "react";
import { SmoothieChart, TimeSeries } from "smoothie";
import useTelemetry from "../mqtt/useTelemetry";

// Sin telemetria el hook entrega ceros; el fallback cubre valores no numericos.
// El firmware mide en mA y la web guarda A: se convierte de vuelta para mostrar
// la misma escala de la TFT (32..150 mA, 0 decimales).
const safe = (value) => (Number.isFinite(value) ? value : 0);
const fmtMilliamps = (value) => Math.round(safe(value) * 1000);
const fmtPower = (value) => safe(value).toFixed(3);

// Tooltip nativo de smoothie: hora local y valor entero en mA.
const formatTooltip = (timestamp, datos) => {
  if (!datos.length) return "";

  const hora = new Date(timestamp).toLocaleTimeString();
  const valor = Math.round(datos[0].value);
  return `${hora}<br>Corriente (mA): ${valor} mA`;
};

// Consumo del INA219: grafico en tiempo real + lecturas de corriente y potencia.
export default function Ina219Panel() {
  const { data, source, lastSeen, historyCount, getHistory } = useTelemetry();
  const live = source === "esp32";

  const canvasRef = useRef(null);
  const seriesRef = useRef(null);
  const lastSampleRef = useRef(null);

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(getHistory(), null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `telemetria-${new Date()
      .toISOString()
      .replace(/[:.]/g, "-")}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  // El canvas se dibuja solo con requestAnimationFrame: no depende de los
  // renders de React, que llegan a 20 por segundo con cada mensaje MQTT.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const series = new TimeSeries();
    const chart = new SmoothieChart({
      responsive: true,
      millisPerPixel: 10,
      minValue: 32,
      maxValue: 150,
      interpolation: "bezier",
      grid: {
        fillStyle: "transparent",
        strokeStyle: "#1f2937",
        millisPerLine: 1000,
        verticalSections: 4,
      },
      labels: { fillStyle: "#9ca3af", fontSize: 12, precision: 0 },
      tooltip: true,
      tooltipLine: { lineWidth: 1, strokeStyle: "#6b7280" },
      tooltipFormatter: formatTooltip,
    });

    chart.addTimeSeries(series, {
      strokeStyle: "#ff5722",
      fillStyle: "rgba(255, 87, 34, 0.18)",
      lineWidth: 2,
      tooltipLabel: "Corriente (mA)",
    });
    // Pequeño retardo para que el punto nuevo entre deslizandose en vez de
    // aparecer de golpe en el borde derecho.
    chart.streamTo(canvas, 100);

    seriesRef.current = series;

    return () => {
      chart.stop();
      seriesRef.current = null;
    };
  }, []);

  useEffect(() => {
    const series = seriesRef.current;
    if (!series) return;

    if (!live) {
      series.clear();
      lastSampleRef.current = null;
      return;
    }

    if (
      !Number.isFinite(data.corrienteMotor) ||
      lastSeen === lastSampleRef.current
    ) {
      return;
    }

    lastSampleRef.current = lastSeen;
    series.append(lastSeen, data.corrienteMotor * 1000);
  }, [live, lastSeen, data.corrienteMotor]);

  const corrienteMotor = fmtMilliamps(data.corrienteMotor);
  const potenciaMotor = fmtPower(data.potenciaMotor);

  return (
    <section className="home__ina" aria-label="Consumo del motor INA219">
      <div className="dashboard-card home__ina-chart">
        <h4 className="card-title">Consumo del motor (INA219)</h4>
        <div className="home__ina-chart-body">
          <canvas
            ref={canvasRef}
            className="home__ina-canvas"
            role="img"
            aria-label="Corriente del motor en mA"
          />
          {!live && (
            <div className="home__ina-empty">OFFLINE — sin telemetría</div>
          )}
        </div>
      </div>

      <div className="home__ina-metrics">
        <div className="dashboard-card">
          <div className="card-title">Corriente del motor</div>
          <div className="home__ina-value">
            {corrienteMotor} <span className="home__ina-unit">mA</span>
          </div>
        </div>

        <div className="dashboard-card">
          <div className="card-title">Potencia del motor</div>
          <div className="home__ina-value">
            {potenciaMotor} <span className="home__ina-unit">W</span>
          </div>
        </div>
      </div>

      <div className="dashboard-card home__ina-export">
        <div className="card-title">Exportar telemetría</div>
        <div className="home__export">
          <span>{historyCount} mensajes capturados</span>
          <button
            type="button"
            className="home__export-button"
            onClick={handleExport}
            disabled={historyCount === 0}
          >
            Exportar JSON
          </button>
        </div>
      </div>
    </section>
  );
}
