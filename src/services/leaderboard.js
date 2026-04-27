import crypto from "node:crypto";
import { getDb } from "../lib/db.js";
import { cfg } from "../lib/config.js";
import { log, safeErr } from "../lib/log.js";
import { displayNameFromTelegramUser, validateWebAppInitData } from "../lib/telegramAuth.js";

function clampInteger(value, min, max, fallback = 0) {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function cleanMutableScore(doc) {
  const mutable = { ...doc };
  delete mutable._id;
  delete mutable.createdAt;
  return mutable;
}

function validateScorePayload(payload) {
  const score = clampInteger(payload.score, 0, 999999999, 0);
  const survivalTime = clampInteger(payload.survivalTime, 0, 60 * 60, 0);
  const wave = clampInteger(payload.wave, 1, 999, 1);
  const destroyed = clampInteger(payload.destroyed, 0, 100000, 0);
  const combo = clampInteger(payload.combo, 0, 999, 0);
  const clientVersion = String(payload.clientVersion || "webapp-1").slice(0, 40);
  const runId = String(payload.runId || crypto.randomUUID()).slice(0, 80);

  if (score <= 0) return { ok: false, reason: "Score must be greater than zero." };
  if (survivalTime <= 0) return { ok: false, reason: "Survival time is missing." };

  const generousMax = survivalTime * 1200 + wave * 8000 + destroyed * 1500 + combo * 1000 + 50000;
  if (score > generousMax) {
    return { ok: false, reason: "Score validation failed." };
  }

  return {
    ok: true,
    score,
    survivalTime,
    wave,
    destroyed,
    combo,
    clientVersion,
    runId,
  };
}

export async function getTopLeaderboard(limit = 20) {
  const db = getDb();
  if (!db) {
    return { ok: false, status: 503, entries: [], error: "Leaderboard database is not configured yet." };
  }

  const safeLimit = clampInteger(limit, 1, 50, 20);

  try {
    const entries = await db.collection("player_bests")
      .find({}, {
        projection: {
          _id: 0,
          telegramUserId: 0,
        },
      })
      .sort({ score: -1, updatedAt: 1 })
      .limit(safeLimit)
      .toArray();

    return {
      ok: true,
      entries: entries.map((entry, index) => ({
        rank: index + 1,
        displayName: entry.displayName || "Orbit Pilot",
        username: entry.username || "",
        score: entry.score || 0,
        survivalTime: entry.survivalTime || 0,
        wave: entry.wave || 1,
        updatedAt: entry.updatedAt,
      })),
    };
  } catch (err) {
    log.error("leaderboard read failed", {
      collection: "player_bests",
      operation: "findTop",
      err: safeErr(err),
    });
    return { ok: false, status: 500, entries: [], error: "Could not load leaderboard." };
  }
}

export async function submitScore(payload) {
  const db = getDb();
  if (!db) {
    return { ok: false, status: 503, error: "Leaderboard database is not configured yet." };
  }

  const auth = validateWebAppInitData(payload.initData || "", cfg.TELEGRAM_BOT_TOKEN);
  if (!auth.ok) {
    log.warn("telegram webapp auth failed", {
      operation: "submitScore",
      reason: auth.reason,
    });
    return { ok: false, status: 401, error: "Telegram session could not be verified. Please reopen the game from the bot." };
  }

  const checked = validateScorePayload(payload);
  if (!checked.ok) {
    return { ok: false, status: 400, error: checked.reason };
  }

  const now = new Date();
  const telegramUserId = String(auth.user.id);
  const username = String(auth.user.username || "").slice(0, 64);
  const displayName = displayNameFromTelegramUser(auth.user).slice(0, 96);

  try {
    await db.collection("players").updateOne(
      { telegramUserId },
      {
        $setOnInsert: { createdAt: now, telegramUserId },
        $set: {
          username,
          displayName,
          languageCode: String(auth.user.language_code || "").slice(0, 16),
          updatedAt: now,
          lastSeenAt: now,
        },
        $inc: { totalAttempts: 1 },
      },
      { upsert: true },
    );
  } catch (err) {
    log.error("player upsert failed", {
      collection: "players",
      operation: "updateOne",
      err: safeErr(err),
    });
    return { ok: false, status: 500, error: "Could not update player profile." };
  }

  const attempt = cleanMutableScore({
    telegramUserId,
    username,
    displayName,
    runId: checked.runId,
    score: checked.score,
    survivalTime: checked.survivalTime,
    wave: checked.wave,
    destroyed: checked.destroyed,
    combo: checked.combo,
    clientVersion: checked.clientVersion,
    validationStatus: "accepted",
    updatedAt: now,
  });

  try {
    await db.collection("score_attempts").insertOne({
      ...attempt,
      updatedAt: now,
    });
  } catch (err) {
    const message = safeErr(err);
    if (!message.includes("E11000")) {
      log.error("score attempt insert failed", {
        collection: "score_attempts",
        operation: "insertOne",
        err: message,
      });
      return { ok: false, status: 500, error: "Could not save score attempt." };
    }
  }

  const bestMutable = cleanMutableScore({
    telegramUserId,
    username,
    displayName,
    score: checked.score,
    survivalTime: checked.survivalTime,
    wave: checked.wave,
    destroyed: checked.destroyed,
    combo: checked.combo,
    runId: checked.runId,
    updatedAt: now,
  });

  try {
    const existing = await db.collection("player_bests").findOne({ telegramUserId });
    if (!existing || checked.score > Number(existing.score || 0)) {
      await db.collection("player_bests").updateOne(
        { telegramUserId },
        {
          $setOnInsert: { createdAt: now, telegramUserId },
          $set: bestMutable,
        },
        { upsert: true },
      );
    } else {
      await db.collection("player_bests").updateOne(
        { telegramUserId },
        {
          $setOnInsert: { createdAt: now, telegramUserId },
          $set: {
            username,
            displayName,
            updatedAt: now,
          },
        },
        { upsert: true },
      );
    }

    const best = await db.collection("player_bests").findOne(
      { telegramUserId },
      { projection: { _id: 0, telegramUserId: 0 } },
    );

    return {
      ok: true,
      accepted: true,
      bestScore: best?.score || checked.score,
      isPersonalBest: !existing || checked.score > Number(existing.score || 0),
    };
  } catch (err) {
    log.error("leaderboard best update failed", {
      collection: "player_bests",
      operation: "updateOne/findOne",
      err: safeErr(err),
    });
    return { ok: false, status: 500, error: "Could not update leaderboard." };
  }
}
