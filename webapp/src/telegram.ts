type Haptic = "light" | "medium" | "heavy" | "success" | "warning" | "error";

function getTg(): any {
  return (window as any)?.Telegram?.WebApp;
}

export function tgInit() {
  const tg = getTg();
  try { tg?.ready?.(); tg?.expand?.(); } catch {}
}

export function tgHaptic(t: Haptic) {
  const tg = getTg();
  const h = tg?.HapticFeedback;
  if (!h) return;
  try {
    if (t === "success" || t === "warning" || t === "error") h.notificationOccurred(t);
    else h.impactOccurred(t);
  } catch {}
}
