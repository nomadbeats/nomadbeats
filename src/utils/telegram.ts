export function triggerHaptic(type: 'light' | 'medium' | 'heavy' = 'light') {
  if (typeof window !== 'undefined' && (window as any).Telegram?.WebApp?.HapticFeedback) {
    (window as any).Telegram.WebApp.HapticFeedback.impactOccurred(type);
  }
}

export function resolveGroupId(): string {
  try {
    const tg = (window as any).Telegram?.WebApp;
    if (tg) {
      tg.ready?.();
      tg.expand?.();
      const chat = tg.initDataUnsafe?.chat;
      const user = tg.initDataUnsafe?.user;
      const startParam = tg.initDataUnsafe?.start_param;

      const urlGroupId = new URLSearchParams(window.location.search).get('groupId');
      if (urlGroupId) return urlGroupId;
      if (startParam) return startParam;
      if (chat?.id) return String(chat.id);
      if (user?.id) return String(user.id);
    }
  } catch (_) {}
  const urlGroupId = new URLSearchParams(window.location.search).get('groupId');
  return urlGroupId || 'default';
}

export function getTelegramUser() {
  const tg = (window as any).Telegram?.WebApp;
  const user = tg?.initDataUnsafe?.user;
  const chat = tg?.initDataUnsafe?.chat;
  return {
    userId: user?.id ? String(user.id) : `guest-${Math.random().toString(36).slice(2, 10)}`,
    userName: user?.first_name || 'A user',
    chatTitle: chat?.title || '',
  };
}
