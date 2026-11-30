import { useEffect, useRef, useState } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import useTelemetry from "../mqtt/useTelemetry";

// Sin telemetria el hook entrega ceros; el fallback cubre valores no numericos.
// El firmware mide en mA y la web guarda A: se convierte de vuelta para mostrar
// la misma escala de la TFT (32..150 mA, 0 decimales).
const safe = (value) => (Number.isFinite(value) ? value : 0);
const fmtMilliamps = (value) => Math.round(safe(value) * 1000);
const fmtPower = (value) => safe(value).toFixed(3);

// Consumo del INA219: grafico de corriente + lecturas de corriente y potencia.
export default function Ina219Panel() {
  const { data, source, lastSeen, historyCount, getHistory } = useTelemetry();
  const live = source === "esp32";
  const [energyData, setEnergyData] = useState([]);
  const wasLive = useRef(false);
  const lastEnergySample = useRef(null);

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

  useEffect(() => {
    if (!live) {
      wasLive.current = false;
      lastEnergySample.current = null;
      return;
    }

    if (
      !Number.isFinite(data.corrienteMotor) ||
      lastSeen === lastEnergySample.current
    ) {
      return;
    }

    const startNewSeries = !wasLive.current;
    wasLive.current = true;
    lastEnergySample.current = lastSeen;
    setEnergyData((previous) => [
      ...(startNewSeries ? [] : previous).slice(-59),
      {
        time: new Date(lastSeen).toLocaleTimeString(),
        corriente: data.corrienteMotor * 1000,
      },
    ]);
  }, [lastSeen, live, data.corrienteMotor]);

  const corrienteMotor = fmtMilliamps(data.corrienteMotor);
  const potenciaMotor = fmtPower(data.potenciaMotor);
  const energyChartData =
    live && Number.isFinite(data.corrienteMotor) ? energyData : [];

  return (
    <section className="home__ina" aria-label="Consumo del motor INA219">
      <div className="dashboard-card home__ina-chart">
        <h4 className="card-title">Consumo del motor (INA219)</h4>
        <div className="home__ina-chart-body">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={energyChartData}
              margin={{ top: 10, right: 0, left: -20, bottom: 0 }}
            >
              <defs>
                <linearGradient
                  id="colorConsumoMotor"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop offset="5%" stopColor="#ff5722" stopOpacity={0.5} />
                  <stop offset="95%" stopColor="#ff5722" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#1f2937"
              />
              <XAxis dataKey="time" stroke="#6b7280" hide />
              <YAxis
                domain={[32, 150]}
                allowDataOverflow
                stroke="#6b7280"
                tick={{ fontSize: 12 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                formatter={(value) => Math.round(Number(value))}
                contentStyle={{
                  backgroundColor: "#1f2937",
                  borderRadius: "8px",
                  border: "1px solid #374151",
                  boxShadow: "0 4px 6px rgba(0,0,0,0.3)",
                }}
              />
              <Area
                type="monotone"
                dataKey="corriente"
                name="Corriente (mA)"
                stroke="#ff5722"
                strokeWidth={3}
                fill="url(#colorConsumoMotor)"
              />
            </AreaChart>
          </ResponsiveContainer>
          {energyChartData.length === 0 && (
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
