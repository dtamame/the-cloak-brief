import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { resolve } from 'node:path';

export default defineConfig(({ command, mode }) => {
  const isExt = mode === 'ext';
  const isBuild = command === 'build';
  const input: Record<string, string> = isExt
    ? {
        index: resolve(__dirname, 'index.html'),
        background: resolve(__dirname, 'src/extension/background.ts'),
      }
    : {
        index: resolve(__dirname, 'index.html'),
      };

  const define: Record<string, string> = {
    __BUILD_TARGET__: JSON.stringify(isExt ? 'ext' : 'web'),
  };

  // Never bake a private App Check debug UUID into production bundles.
  // - Web production build (dist-web/): strip debug token completely so ReCaptchaEnterpriseProvider is used cleanly.
  // - Extension build (dist-ext/): default to "true" (auto-generated per-browser debug token in chrome-extension://).
  if (isBuild) {
    define['import.meta.env.VITE_FIREBASE_APPCHECK_DEBUG_TOKEN'] = JSON.stringify(
      isExt ? 'true' : ''
    );
  }

  return {
    plugins: [react(), tailwindcss()],
    base: isExt ? './' : '/',
    define,
    build: {
      outDir: isExt ? 'dist-ext' : 'dist-web',
      emptyOutDir: true,
      sourcemap: false,
      rollupOptions: {
        input,
        output: {
          entryFileNames: (chunkInfo) => {
            if (isExt && chunkInfo.name === 'background') {
              return 'background.js';
            }
            return 'assets/[name]-[hash].js';
          },
          chunkFileNames: 'assets/[name]-[hash].js',
          assetFileNames: 'assets/[name]-[hash].[ext]',
        },
      },
    },
  };
});
