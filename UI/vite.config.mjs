import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv, searchForWorkspaceRoot } from 'vite';
import react from '@vitejs/plugin-react';

function d3BrowserContext() {
  return {
    name: 'd3-browser-context',
    transform(code, id) {
      if (!id.replaceAll('\\', '/').endsWith('/node_modules/d3/d3.js')) return;

      // D3 v3 expects its top-level function's this to be the browser global.
      return code.replace(/\}\(\);\s*$/, '}.call(globalThis);');
    },
  };
}

export default defineConfig(({ mode }) => {
  const { STUDIO_API_URL = 'http://127.0.0.1:3001' } = loadEnv(mode, process.cwd(), 'STUDIO_API_URL');
  const studioApi = new URL(STUDIO_API_URL);
  if (studioApi.protocol !== 'http:' || !['localhost', '127.0.0.1', '[::1]'].includes(studioApi.hostname)) {
    throw new Error('STUDIO_API_URL must point to the local HTTP Studio API.');
  }

  return {
    plugins: [react({ jsxRuntime: 'classic' }), d3BrowserContext()],
    optimizeDeps: { rolldownOptions: { plugins: [d3BrowserContext()] } },
    server: {
      port: 3000,
      proxy: { '/studio/': { target: studioApi.origin, changeOrigin: false } },
      fs: { allow: [searchForWorkspaceRoot(process.cwd()), fileURLToPath(new URL('../API/player', import.meta.url))] },
    },
  };
});
