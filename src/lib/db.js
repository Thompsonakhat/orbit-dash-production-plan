import { MongoClient } from "mongodb";
import { cfg } from "./config.js";
import { log, safeErr } from "./log.js";

let client = null;
let db = null;

export async function connectDb() {
  if (db) return db;

  if (!cfg.MONGODB_URI) {
    log.warn("mongodb not configured", {
      MONGODB_URI_set: false,
      note: "leaderboard persistence disabled until MONGODB_URI is set",
    });
    return null;
  }

  try {
    client = new MongoClient(cfg.MONGODB_URI, {
      ignoreUndefined: true,
      maxPoolSize: 10,
    });
    await client.connect();
    db = client.db();
    await ensureIndexes(db);
    log.info("mongodb connected", { MONGODB_URI_set: true });
    return db;
  } catch (err) {
    log.error("mongodb connect failed", {
      collection: "n/a",
      operation: "connect",
      err: safeErr(err),
    });
    return null;
  }
}

async function ensureIndexes(database) {
  try {
    await database.collection("players").createIndex({ telegramUserId: 1 }, { unique: true });
    await database.collection("player_bests").createIndex({ score: -1, updatedAt: -1 });
    await database.collection("player_bests").createIndex({ telegramUserId: 1 }, { unique: true });
    await database.collection("score_attempts").createIndex({ telegramUserId: 1, createdAt: -1 });
    await database.collection("score_attempts").createIndex({ runId: 1 }, { unique: true, sparse: true });
  } catch (err) {
    log.error("mongodb index setup failed", {
      collection: "players/player_bests/score_attempts",
      operation: "createIndex",
      err: safeErr(err),
    });
  }
}

export function getDb() {
  return db;
}

export async function closeDb() {
  if (!client) return;
  try {
    await client.close();
  } catch (err) {
    log.warn("mongodb close failed", { err: safeErr(err) });
  } finally {
    client = null;
    db = null;
  }
}
