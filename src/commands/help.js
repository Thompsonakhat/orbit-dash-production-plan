export function register(bot) {
  bot.command("help", async (ctx) => {
    await ctx.reply(
      [
        "Orbit Dash help",
        "",
        "Goal: orbit the glowing core for as long as possible while destroying enemies and avoiding collisions.",
        "",
        "Controls: drag the left joystick to move around the orbit. Tap or hold the fire button to shoot. Use Pause if you need to stop mid-run.",
        "",
        "Scoring: earn points from survival time, destroyed enemies, wave progress, and combo streaks. Later waves are faster and worth more.",
        "",
        "Leaderboard: submit your game-over score from the Mini App. Scores are accepted only after Telegram Web App session validation.",
        "",
        "Troubleshooting: if the game cannot submit a score, reopen it from /start so Telegram refreshes your session. If the leaderboard is empty, be the first pilot to submit a run.",
        "",
        "Commands: /start opens the game. /help shows this guide.",
      ].join("\n"),
    );
  });
}
