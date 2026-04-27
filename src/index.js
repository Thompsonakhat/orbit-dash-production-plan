import "dotenv/config";
import { safeErr, log } from "./lib/log.js";

process.on("unhandledRejection", (err) => {
  log.error("unhandled rejection", { err: safeErr(err) });
  process.exit(1);
});

process.on("uncaughtException", (err) => {
  log.error("uncaught exception", { err: safeErr(err) });
  process.exit(1);
});

async function boot() {
  try {
    log.info("boot start", { service: "orbit-dash" });

    const { cfg, logEnvSanity } = await import("./lib/config.js");
    const { connectDb, closeDb } = await import("./lib/db.js");
    const { startServer } = await import("./server.js");
    const { createBot, startBotPolling } = await import("./bot.js");

    logEnvSanity();

    if (!cfg.TELEGRAM_BOT_TOKEN) {
      console.error("TELEGRAM_BOT_TOKEN is required. Add it to your environment and restart the service.");
      process.exit(1);
    }

    await connectDb();
    await startServer(cfg);

    const bot = await createBot(cfg);

    const memoryTimer = setInterval(() => {
      const m = process.memoryUsage();
      log.info("memory", {
        rssMB: Math.round(m.rss / 1e6),
        heapUsedMB: Math.round(m.heapUsed / 1e6),
      });
    }, 60000);
    memoryTimer.unref?.();

    const shutdown = async () => {
      clearInterval(memoryTimer);
      await closeDb();
    };
    process.once("SIGTERM", () => { void shutdown(); });
    process.once("SIGINT", () => { void shutdown(); });

    await startBotPolling(bot);
  } catch (err) {
    log.error("boot failed", {
      err: safeErr(err),
      code: err?.code || null,
    });
    if (err?.code === "ERR_MODULE_NOT_FOUND") {
      console.error("A module import failed. Check that npm install and npm run build completed successfully.");
    }
    process.exit(1);
  }
}

boot();
