const ADMIN_KEY_STORAGE = "cms_demo_admin_key_v1";

export function getAdminKey(): string {
  try {
    return window.sessionStorage.getItem(ADMIN_KEY_STORAGE) ?? "";
  } catch {
    return "";
  }
}

export function setAdminKey(value: string): void {
  const cleaned = value.trim();
  if (!cleaned) {
    clearAdminKey();
    return;
  }
  window.sessionStorage.setItem(ADMIN_KEY_STORAGE, cleaned);
}

export function clearAdminKey(): void {
  window.sessionStorage.removeItem(ADMIN_KEY_STORAGE);
}
