import Ina219Panel from "../components/Ina219Panel";
import MeterGauge from "../components/MeterGauge";
import StatusLights from "../components/StatusLights";
import TftPanel from "../components/TftPanel";
import useTelemetry from "../mqtt/useTelemetry";
import "./Home.css";

const MAX_SPEED = 120;

const SPEED_LABELS = ["0", "30", "60", "90", "120"];
const RPM_LABELS = ["0", "1500", "3000", "4500", "6000"];

// Zonas en % de fondo escala, igual que setZones() de MeterWidget
const SPEED_ZONES = {
  green: [0, 60],
  yellow: [60, 80],
  orange: [80, 90],
  red: [90, 100],
};

const RPM_ZONES = {
  green: [0, 55],
  yellow: [55, 70],
  orange: [70, 85],
  red: [85, 100],
};

const THR_ZONES = [
  [0, 60, "green"],
  [60, 85, "yellow"],
  [85, 100, "red"],
];

export default function Home() {
  const { data, deviceOnline } = useTelemetry();

  return (
    <div className="home">

      {/* CONTENEDOR QUE REPLICA LA PANTALLA FISICA */}
      <div className="tft-stage">
        <div className="tft-frame">
          <div className="tft-screen">
            <MeterGauge
              value={data.velocidad}
              fullScale={MAX_SPEED}
              label="KM/H"
              unit="km/h"
              scaleLabels={SPEED_LABELS}
              zones={SPEED_ZONES}
            />

            <StatusLights online={deviceOnline} />

            <MeterGauge
              value={data.rpm}
              fullScale={data.maxRpm}
              label="RPM"
              unit="rpm"
              scaleLabels={RPM_LABELS}
              zones={RPM_ZONES}
            />

            <TftPanel
              title="THR"
              value={data.potenciometro}
              unit="%"
              footer="POT"
              percent={data.potenciometro}
              zones={THR_ZONES}
            />

            <div className="tft-screen__scanlines" aria-hidden="true" />
          </div>
        </div>
      </div>

      <Ina219Panel />
    </div>
  );
}
