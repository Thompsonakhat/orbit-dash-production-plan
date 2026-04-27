import express from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getTopLeaderboard, submitScore } from "./services/leaderboard.js";
import { validateWebAppInitData } from "./lib/telegramAuth.js";
import { log, safeErr } from "./lib/log.js";

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(currentDir, "..");

export async function startServer(cfg) {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "64kb" }));

  app.get("/health", (_req, res) => {
    res.json({ ok: true, service: "orbit-dash", telegramTokenSet: Boolean(cfg.TELEGRAM_BOT_TOKEN) });
  });

  app.post("/api/session", (req, res) => {
    const auth = validateWebAppInitData(req.body?.initData || "", cfg.TELEGRAM_BOT_TOKEN);
    if (!auth.ok) {
      log.warn("telegram webapp auth failed", {
        operation: "session",
        reason: auth.reason,
      });
      return res.status(401).json({ ok: false, error: "Telegram session is invalid. Please reopen Orbit Dash from the bot." });
    }

    return res.json({
      ok: true,
      player: {
        id: String(auth.user.id),
        firstName: auth.user.first_name || "",
        username: auth.user.username || "",
      },
    });
  });

  app.get("/api/leaderboard", async (req, res) => {
    const result = await getTopLeaderboard(req.query.limit || 20);
    if (!result.ok) return res.status(result.status || 500).json(result);
    return res.json(result);
  });

  app.post("/api/leaderboard/submit", async (req, res) => {
    const result = await submitScore(req.body || {});
    if (!result.ok) return res.status(result.status || 500).json(result);
    return res.json(result);
  });

  const distDir = path.join(rootDir, "webapp", "dist");
  const indexHtml = path.join(distDir, "index.html");

  function sendIndex(_req, res) {
    if (fs.existsSync(indexHtml)) return res.sendFile(indexHtml);
    return res.status(200).send("Orbit Dash web app is not built yet. Run npm run build:webapp, then restart the service.");
  }

  if (fs.existsSync(distDir)) {
    app.use("/app", express.static(distDir, { index: false, maxAge: "1h" }));
  }

  app.get("/app", sendIndex);
  app.get("/app/*splat", sendIndex);
  app.get("/", (_req, res) => res.redirect("/app"));

  app.use((err, _req, res, _next) => {
    log.error("http server error", { err: safeErr(err) });
    res.status(500).json({ ok: false, error: "Server error." });
  });

  await new Promise((resolve) => {
    app.listen(cfg.PORT, () => resolve(null));
  });

  log.info("web server started", {
    port: cfg.PORT,
    miniAppUrl: cfg.MINI_APP_URL,
  });
}
