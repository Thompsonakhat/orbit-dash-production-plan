import crypto from "node:crypto";

export function validateWebAppInitData(initData, botToken, maxAgeSeconds = 86400) {
  if (!initData || !botToken) {
    return { ok: false, reason: "missing_init_data_or_token" };
  }

  const params = new URLSearchParams(initData);
  const receivedHash = params.get("hash") || "";
  if (!receivedHash) {
    return { ok: false, reason: "missing_hash" };
  }

  params.delete("hash");
  const dataCheckString = Array.from(params.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");

  const secret = crypto.createHmac("sha256", "WebAppData").update(botToken).digest();
  const calculatedHash = crypto.createHmac("sha256", secret).update(dataCheckString).digest("hex");

  const a = Buffer.from(calculatedHash, "hex");
  const b = Buffer.from(receivedHash, "hex");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { ok: false, reason: "invalid_hash" };
  }

  const authDate = Number(params.get("auth_date") || 0);
  if (!Number.isFinite(authDate) || authDate <= 0) {
    return { ok: false, reason: "missing_auth_date" };
  }

  const age = Math.floor(Date.now() / 1000) - authDate;
  if (age > maxAgeSeconds) {
    return { ok: false, reason: "expired_init_data" };
  }

  let user = null;
  try {
    user = JSON.parse(params.get("user") || "null");
  } catch {
    return { ok: false, reason: "invalid_user_json" };
  }

  if (!user?.id) {
    return { ok: false, reason: "missing_user" };
  }

  return {
    ok: true,
    user,
    authDate,
  };
}

export function displayNameFromTelegramUser(user) {
  const first = String(user?.first_name || "").trim();
  const last = String(user?.last_name || "").trim();
  const username = String(user?.username || "").trim();
  const name = `${first} ${last}`.trim();
  return name || (username ? `@${username}` : "Orbit Pilot");
}
