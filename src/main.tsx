import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { PluginGate } from "./obr/PluginGate";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <PluginGate>
      <App />
    </PluginGate>
  </StrictMode>,
);
