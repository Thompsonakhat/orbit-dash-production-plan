# Orbit Dash Documentation

Orbit Dash is a high-performance Telegram Mini App game. Players orbit a glowing core, dodge enemies, shoot incoming threats, survive waves, and compete on a MongoDB-backed leaderboard.

## Public commands

/start

Opens Orbit Dash with an inline Telegram Web App button. It welcomes the player and explains the core game loop.

/help

Shows gameplay help, controls, scoring rules, leaderboard behavior, and troubleshooting tips.

## Environment variables

TELEGRAM_BOT_TOKEN

Required. Used by grammY for the Telegram bot and by the backend to validate Telegram WebApp initData.

MONGODB_URI

Required for production leaderboard persistence. If it is missing, the service still boots, but leaderboard reads and writes return a friendly unavailable message.

WEBAPP_URL

Optional. Public base URL used as a fallback for the Mini App button. Defaults to http://localhost:4000 for local development. On Render, RENDER_EXTERNAL_URL is preferred automatically when available.

PORT

Optional. HTTP port for the single Node service. Defaults to 4000.

## Local setup

1) Copy .env.sample to .env.
2) Add TELEGRAM_BOT_TOKEN.
3) Add MONGODB_URI for leaderboard support.
4) Run npm install.
5) Run npm run build.
6) Run npm start.

The service listens on PORT and serves the Mini App at /app.

## Deployment as one service

Deploy this repository as one Node.js web service. The start command is npm start. The build command is npm run build. Do not run a separate worker or separate frontend service.

## BotFather Web App setup

After deployment, open BotFather and configure the bot Web App or menu button to point at your public URL plus /app. Example: https://your-service.example.com/app.

The /start command also sends an inline Web App button, so a menu button is helpful but not required.

## Gameplay controls

Use the left virtual joystick to orbit around the core. Tap or hold Fire to shoot toward the core and intercept enemies. Use Pause to stop the run temporarily.

## Scoring

The score increases from survival time, destroyed enemies, wave progression, and combo streaks. Collisions reset the combo and damage shields or health. Later waves spawn faster enemies and different patterns.

## Leaderboard behavior

The client submits score, survival time, wave reached, destroyed enemy count, combo, run ID, and Telegram initData. The backend validates initData before storing anything.

MongoDB collections:

1) players: Telegram identity snapshot and attempt count.
2) score_attempts: accepted run history.
3) player_bests: one best-score document per Telegram user.

The player_bests updater keeps createdAt insert-only and updates updatedAt only in mutable update fields.

## Error states

If Telegram session validation fails, the Mini App explains that the user should reopen the game from /start. If MongoDB is unavailable, leaderboard endpoints return a friendly error and startup logs include collection and operation details without secrets.

## Mobile performance considerations

Telegram WebView performance varies by device. Orbit Dash uses simple Three.js geometry, capped pixel ratio, compact UI overlays, and bounded gameplay arrays. For best performance, test on real Telegram mobile clients and avoid oversized textures or expensive post-processing.
