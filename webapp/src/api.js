import { getInitData } from "./telegram.js";

async function readJson(response) {
  const json = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(json.error || json.message || "Request failed");
  }
  return json;
}

export async function validateSession() {
  const initData = getInitData();
  if (!initData) {
    return { ok: false, error: "Open Orbit Dash from Telegram to enable score submission." };
  }

  const response = await fetch("/api/session", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ initData }),
  });
  return readJson(response);
}

export async function loadLeaderboard(limit = 20) {
  const response = await fetch(`/api/leaderboard?limit=${encodeURIComponent(String(limit))}`);
  return readJson(response);
}

export async function submitScore(score) {
  const response = await fetch("/api/leaderboard/submit", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      ...score,
      initData: getInitData(),
      clientVersion: "orbit-dash-webapp-1",
    }),
  });
  return readJson(response);
}
