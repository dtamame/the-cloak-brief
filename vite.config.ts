import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { resolve } from 'node:path';

export default defineConfig(({ mode }) => {
  const isExt = mode === 'ext';
  const input: Record<string, string> = isExt
    ? {
        index: resolve(__dirname, 'index.html'),
        background: resolve(__dirname, 'src/extension/background.ts'),
      }
    : {
        index: resolve(__dirname, 'index.html'),
      };

  return {
    plugins: [react(), tailwindcss()],
    base: isExt ? './' : '/',
    define: {
      __BUILD_TARGET__: JSON.stringify(isExt ? 'ext' : 'web'),
    },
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
