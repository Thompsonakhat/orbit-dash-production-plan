function cleanUrl(value) {
  return String(value || "").replace(/\/+$/, "");
}

const port = Number(process.env.PORT || 4000);
const renderBase = cleanUrl(process.env.RENDER_EXTERNAL_URL || process.env.PUBLIC_BASE_URL || "");
const configuredBase = cleanUrl(process.env.WEBAPP_URL || "");
const devBase = configuredBase || `http://localhost:${port}`;
const selectedBase = renderBase || devBase;

export const cfg = {
  TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN || "",
  MONGODB_URI: process.env.MONGODB_URI || "",
  WEBAPP_URL: selectedBase,
  MINI_APP_URL: `${selectedBase}/app`,
  PORT: port,
};

export function logEnvSanity() {
  console.log("[config] env sanity", {
    TELEGRAM_BOT_TOKEN_set: Boolean(cfg.TELEGRAM_BOT_TOKEN),
    MONGODB_URI_set: Boolean(cfg.MONGODB_URI),
    WEBAPP_URL_set: Boolean(process.env.WEBAPP_URL || process.env.RENDER_EXTERNAL_URL || process.env.PUBLIC_BASE_URL),
    PORT_set: Boolean(process.env.PORT),
  });
  console.log("[config] mini app url selected", {
    usesFallback: !(process.env.WEBAPP_URL || process.env.RENDER_EXTERNAL_URL || process.env.PUBLIC_BASE_URL),
    url: cfg.MINI_APP_URL,
  });
}
