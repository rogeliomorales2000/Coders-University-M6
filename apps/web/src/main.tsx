import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app/app";
import { isMockMode } from "./lib/env";
import "./styles/globals.css";

async function enableMocking() {
  if (!isMockMode) return;
  if (import.meta.env.MODE === "test") return;

  const { worker } = await import("./mocks/browser");

  await worker.start({
    serviceWorker: { url: "/mockServiceWorker.js" },
    onUnhandledFrame: "bypass",
  });
}

function render() {
  const container = document.getElementById("root");

  if (!container) {
    throw new Error("Elemento #root não encontrado.");
  }

  createRoot(container).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

void enableMocking().then(render);
