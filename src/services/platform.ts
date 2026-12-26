const key = 'djm-defense:theme';

export function prefersDark() {
  try {
    return localStorage.getItem(key) === 'dark';
  } catch {
    return false;
  }
}

export function setDark(enabled: boolean) {
  document.documentElement.classList.toggle('dark', enabled);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', enabled ? '#0f1117' : '#f6f7f9');
  try {
    localStorage.setItem(key, enabled ? 'dark' : 'light');
  } catch { /* The theme still applies in this tab when storage is disabled. */ }
}
