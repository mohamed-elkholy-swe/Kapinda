import { defineConfig, loadEnv } from 'vite';
import { safeDiagnostic } from './src/diagnostics';

function validateMobileEnvironment(env: Record<string, string>) {
  const apiUrl = URL.parse(env.VITE_API_BASE_URL || '');
  if (!apiUrl || apiUrl.protocol !== 'https:' || !/\.[a-z][a-z0-9-]*$/i.test(apiUrl.hostname) ||
    !/^\/api\/?$/.test(apiUrl.pathname) || apiUrl.username || apiUrl.password || apiUrl.search || apiUrl.hash) {
    throw new Error('Set VITE_API_BASE_URL to your public production HTTPS backend URL ending in /api.');
  }

  const requiredFirebaseSettings = [
    'VITE_FIREBASE_API_KEY',
    'VITE_FIREBASE_AUTH_DOMAIN',
    'VITE_FIREBASE_PROJECT_ID',
    'VITE_FIREBASE_APP_ID',
  ];
  const missing = requiredFirebaseSettings.filter(name => !env[name]?.trim());
  if (missing.length) throw new Error(`Missing production Firebase settings: ${missing.join(', ')}`);
}

export default defineConfig(({ command, mode }) => {
  if (command === 'build' && mode === 'mobile') validateMobileEnvironment(loadEnv(mode, process.cwd()));

  return {
    build: mode === 'mobile' ? { outDir: 'dist-mobile' } : undefined,
    plugins: command === 'serve' && mode === 'debug' ? [{
      name: 'kapinda-development-logs',
      configureServer(server) {
        server.ws.on('qanater:diagnostic', data => {
          const entry = safeDiagnostic(data);
          if (!entry) return;
          const line = `[Kapinda] ${entry.event} ${JSON.stringify(entry.details)}`;
          if (entry.event.endsWith('.failed') || entry.event.endsWith('.missing')) server.config.logger.warn(line, { timestamp: true });
          else server.config.logger.info(line, { timestamp: true });
        });
      },
    }] : [],
    server: { port: 5173, proxy: { '/api': { target: 'http://localhost:8080', changeOrigin: true } } },
  };
});
