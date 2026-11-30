import "./StatusLights.css";

// Semáforo de conexión del ESP32. Solo el tópico de estado decide qué luz
// se enciende; la otra queda atenuada.
export default function StatusLights({ online = false }) {
  const state = online ? "online" : "offline";

  return (
    <section
      className="status-lights"
      data-state={state}
      aria-label={`ESP32 ${state}`}
    >
      <span className="status-lights__title">ESP32</span>

      <div
        className={`status-lights__lamp status-lights__lamp--green${
          online ? " is-on" : ""
        }`}
        aria-hidden={!online}
      >
        <span className="status-lights__bulb" />
        <span className="status-lights__label">ONLINE</span>
      </div>

      <div
        className={`status-lights__lamp status-lights__lamp--red${
          online ? "" : " is-on"
        }`}
        aria-hidden={online}
      >
        <span className="status-lights__bulb" />
        <span className="status-lights__label">OFFLINE</span>
      </div>
    </section>
  );
}
