const int = (v, d) => (Number.isFinite(Number(v)) && v !== '' && v != null ? Number(v) : d);
const bool = (v, d) => (v == null || v === '' ? d : /^(1|true|yes|si)$/i.test(v));

/** Toda la configuración sale del entorno y tiene valor por defecto. */
export function loadConfig(env = process.env) {
  return {
    port: int(env.PORT, 4300),
    // Segundo puerto con HTTPS propio: sin él, el móvil no deja usar el sensor de movimiento.
    httpsPort: int(env.HTTPS_PORT, 0),
    httpsPublicPort: int(env.HTTPS_PUBLIC_PORT, int(env.HTTPS_PORT, 0)),
    httpsHosts: (env.HTTPS_HOSTS || '').split(',').map((h) => h.trim().toLowerCase()).filter((h) => /^[a-z0-9.:-]+$/.test(h)),
    dataDir: env.DATA_DIR || './data',
    staticDir: env.STATIC_DIR || '../frontend/dist/frontend/browser',
    adminUsername: (env.ADMIN_USERNAME || 'admin').toLowerCase(),
    adminPassword: env.ADMIN_PASSWORD || '',
    registrationOpen: bool(env.REGISTRATION_OPEN, true),
    cookieSecure: bool(env.COOKIE_SECURE, false),
    trustProxy: int(env.TRUST_PROXY, 0),
    sessionDays: int(env.SESSION_DAYS, 30),
    defaultQuotaMb: int(env.DEFAULT_QUOTA_MB, 200),
    maxImageMb: int(env.MAX_IMAGE_MB, 15),
    maxAudioMb: int(env.MAX_AUDIO_MB, 30),
    minFreeDiskMb: int(env.MIN_FREE_DISK_MB, 2048),
    loginMaxAttempts: int(env.LOGIN_MAX_ATTEMPTS, 8),
    loginWindowMs: int(env.LOGIN_WINDOW_MS, 15 * 60_000),
    signupMaxPerHour: int(env.SIGNUP_MAX_PER_HOUR, 20),
  };
}
