export function getTelegramWebApp() {
  return window?.Telegram?.WebApp || null;
}

export function initTelegramWebApp() {
  const tg = getTelegramWebApp();
  try {
    tg?.ready?.();
    tg?.expand?.();
    tg?.disableVerticalSwipes?.();
  } catch {}

  const theme = tg?.themeParams || {};
  if (theme.bg_color) document.documentElement.style.setProperty("--tg-bg", theme.bg_color);
  if (theme.text_color) document.documentElement.style.setProperty("--tg-text", theme.text_color);
  if (theme.button_color) document.documentElement.style.setProperty("--tg-accent", theme.button_color);

  return tg;
}

export function haptic(kind = "light") {
  const feedback = getTelegramWebApp()?.HapticFeedback;
  try {
    if (["success", "warning", "error"].includes(kind)) feedback?.notificationOccurred?.(kind);
    else feedback?.impactOccurred?.(kind);
  } catch {}
}

export function getInitData() {
  return getTelegramWebApp()?.initData || "";
}
