import { Bot } from "grammy";
import { run } from "@grammyjs/runner";
import { registerCommands } from "./commands/loader.js";
import { log, safeErr } from "./lib/log.js";

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function createBot(cfg) {
  const bot = new Bot(cfg.TELEGRAM_BOT_TOKEN);

  bot.catch((err) => {
    log.error("telegram bot error", {
      err: safeErr(err.error || err),
      updateId: err.ctx?.update?.update_id || null,
    });
  });

  await registerCommands(bot, cfg);

  bot.on("message:text", async (ctx, next) => {
    const text = ctx.message?.text || "";
    if (text.startsWith("/")) return next();
    await ctx.reply("Tap /start to launch Orbit Dash or /help for controls, scoring, and leaderboard tips.");
  });

  return bot;
}

export async function startBotPolling(bot) {
  let stopped = false;
  let activeRunner = null;
  let backoffMs = 2000;

  const stop = async () => {
    stopped = true;
    if (activeRunner) {
      try {
        await activeRunner.stop();
      } catch (err) {
        log.warn("telegram runner stop failed", { err: safeErr(err) });
      }
    }
  };

  process.once("SIGINT", () => { void stop(); });
  process.once("SIGTERM", () => { void stop(); });

  while (!stopped) {
    try {
      log.info("telegram polling preparing", { dropPendingUpdates: true });
      await bot.api.deleteWebhook({ drop_pending_updates: true });

      await bot.api.setMyCommands([
        { command: "start", description: "Open Orbit Dash" },
        { command: "help", description: "Game guide and troubleshooting" },
      ]);

      log.info("telegram polling started", { concurrency: 1 });
      activeRunner = run(bot);
      await activeRunner.task();
      backoffMs = 2000;
    } catch (err) {
      if (stopped) break;
      log.warn("telegram polling failure", {
        err: safeErr(err),
        retryInMs: backoffMs,
      });
      await sleep(backoffMs);
      backoffMs = Math.min(backoffMs * 2, 20000);
    } finally {
      activeRunner = null;
    }
  }
}
