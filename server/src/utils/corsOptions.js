// Capacitor Android hosts packaged assets at this exact HTTPS origin. It must
// remain allowed even when a deployment configures only website origins.
export const ANDROID_ORIGIN = 'https://localhost';
export function corsOptions(value = process.env.CORS_ORIGIN || '') {
  const configured = value.split(',').map((origin) => origin.trim()).filter(Boolean);
  // Preserve the existing unrestricted behavior when no allowlist is configured.
  return configured.length ? { origin: [...new Set([...configured, ANDROID_ORIGIN])] } : {};
}
