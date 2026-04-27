# Orbit Dash

Orbit Dash is a Telegram-only Mini App game. The bot is built with grammY, the game runs in a React/Vite Telegram Web App, and the 3D shooter gameplay is rendered with Three.js.

## Features

1) Telegram bot entry points with /start and /help.
2) Inline Telegram Web App button that opens Orbit Dash.
3) Single Node.js service that runs the bot, HTTP server, static Mini App, and leaderboard API.
4) Real-time 3D orbit shooter with mobile joystick, fire button, shields, waves, combos, game over, and local best score.
5) MongoDB-backed leaderboard with Telegram WebApp initData validation before accepting scores.

## Architecture

1) src/index.js boots config, MongoDB, Express, and grammY polling.
2) src/bot.js creates the Telegram bot and starts long polling with @grammyjs/runner.
3) src/commands/start.js and src/commands/help.js contain public commands.
4) src/server.js serves /app and exposes /api/session, /api/leaderboard, and /api/leaderboard/submit.
5) src/services/leaderboard.js validates score submissions and writes MongoDB records.
6) webapp contains the React, Vite, TailwindCSS, and Three.js Mini App.

## Environment variables

Copy .env.sample to .env and set:

1) TELEGRAM_BOT_TOKEN: required. Get it from BotFather.
2) MONGODB_URI: required for production leaderboard persistence.
3) WEBAPP_URL: optional fallback public base URL. Defaults to http://localhost:4000 for local development.
4) PORT: optional server port. Defaults to 4000.

Never commit real secrets.

## Local development

Install and build:

npm install
npm run build
npm start

For frontend-only iteration:

npm --prefix webapp run dev

The production Node service serves the built Mini App at /app.

## Telegram setup

1) Create a bot with BotFather and set TELEGRAM_BOT_TOKEN.
2) Deploy the service with HTTPS.
3) Set WEBAPP_URL to your public service URL if your host does not provide RENDER_EXTERNAL_URL.
4) Use BotFather Web App settings if you want a named menu button, and point it to https://your-domain/app.
5) Open the bot and send /start.

## Commands

/start opens the game and explains Orbit Dash.

/help explains the goal, controls, scoring, leaderboard submission, and troubleshooting.

## Leaderboard behavior

Scores are submitted only from the Mini App. The backend validates Telegram WebApp initData with TELEGRAM_BOT_TOKEN before accepting a score.

Collections:

1) players stores Telegram player profile snapshots and attempt counts.
2) score_attempts stores accepted run attempts.
3) player_bests stores each player’s best score for fast leaderboard reads.

Indexes are created for telegramUserId, top score queries, and run IDs. The code never creates an _id index manually.

## Mobile performance notes

Orbit Dash caps renderer pixel ratio to reduce GPU pressure in Telegram WebView. It uses simple geometries, lightweight materials, bounded runtime arrays, and one requestAnimationFrame loop. On older phones, close other apps and avoid battery saver mode for smoother play.

## Troubleshooting

If /start does not respond, verify TELEGRAM_BOT_TOKEN is set and check startup logs.

If the game loads but score submission fails, reopen the Mini App from /start so Telegram refreshes initData.

If the leaderboard is unavailable, verify MONGODB_URI is set and reachable.

If /app says the web app is not built, run npm run build:webapp before starting the service.
