import { defineConfig } from '@playwright/test';

/** Backend real con base temporal y el build de Angular. Cada prueba corre en móvil, tablet y PC. */
const PORT = 4700;
const size = (width: number, height: number, touch: boolean) => ({ viewport: { width, height }, hasTouch: touch, isMobile: touch });
export default defineConfig({
  testDir: './e2e', timeout: 60_000, workers: 1, reporter: [['list']],
  use: { baseURL: `http://127.0.0.1:${PORT}`, trace: 'off', launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] } },
  projects: [
    { name: 'movil', use: size(390, 844, true) },
    { name: 'tablet', use: size(820, 1180, true) },
    { name: 'pc', use: size(1440, 900, false) },
  ],
  webServer: {
    command: 'rm -rf /tmp/rol-e2e && node --disable-warning=ExperimentalWarning ../backend/src/server.js',
    url: `http://127.0.0.1:${PORT}/api/health`, reuseExistingServer: false,
    env: { PORT: String(PORT), HTTPS_PORT: String(PORT + 1), DATA_DIR: '/tmp/rol-e2e', ADMIN_PASSWORD: 'admin-pass-1', LOGIN_MAX_ATTEMPTS: '1000', SIGNUP_MAX_PER_HOUR: '1000', STATIC_DIR: 'dist/frontend/browser' },
  },
});
