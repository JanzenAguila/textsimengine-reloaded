import { fileURLToPath } from 'node:url';
import { defineConfig, searchForWorkspaceRoot } from 'vite';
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

export default defineConfig({
  plugins: [react({ jsxRuntime: 'classic' }), d3BrowserContext()],
  optimizeDeps: { rolldownOptions: { plugins: [d3BrowserContext()] } },
  server: {
    port: 3000,
    fs: { allow: [searchForWorkspaceRoot(process.cwd()), fileURLToPath(new URL('../API/player', import.meta.url))] },
  },
});
