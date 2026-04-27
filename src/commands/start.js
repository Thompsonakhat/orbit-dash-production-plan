import { InlineKeyboard } from "grammy";

export function register(bot, cfg) {
  bot.command("start", async (ctx) => {
    const keyboard = new InlineKeyboard().webApp("Play Orbit Dash", cfg.MINI_APP_URL);

    const fallbackNote = cfg.MINI_APP_URL.includes("localhost")
      ? "\n\nDevelopment note: the Mini App URL is using localhost. Set WEBAPP_URL or deploy with RENDER_EXTERNAL_URL for Telegram mobile testing."
      : "";

    await ctx.reply(
      "Welcome to Orbit Dash.\n\nPilot a spacecraft around a glowing core, dodge incoming threats, blast enemies, survive escalating waves, and chase the top leaderboard score." + fallbackNote,
      { reply_markup: keyboard },
    );
  });
}
