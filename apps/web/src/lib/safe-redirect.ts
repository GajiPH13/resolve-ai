const allowed = new Set(['/', '/security', '/organizations']);
export function safeRedirect(value: string | null | undefined): string {
  if (!value) return '/security';
  try {
    if (value.includes('\\') || value.startsWith('//')) return '/security';
    const decoded = decodeURIComponent(value);
    return allowed.has(decoded) ? decoded : '/security';
  } catch {
    return '/security';
  }
}
