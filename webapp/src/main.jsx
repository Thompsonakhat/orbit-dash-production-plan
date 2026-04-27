import React from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { initTelegramWebApp } from "./telegram.js";
import App from "./App.jsx";

initTelegramWebApp();

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
