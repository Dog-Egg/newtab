import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { initializeApp } from "./startup";
import "./styles.css";

const { dispose, storageFailed } = await initializeApp();
import.meta.hot?.dispose(dispose);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App storageFailed={storageFailed} />
  </StrictMode>,
);
