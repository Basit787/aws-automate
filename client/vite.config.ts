import tailwindcss from '@tailwindcss/vite';
import { devtools } from '@tanstack/devtools-vite';
import { tanstackRouter } from '@tanstack/router-plugin/vite';
import viteReact from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

const startupBanner = (): Plugin => {
  return {
    name: 'aws-automate-banner',
    configureServer: (server) => {
      server.httpServer?.once('listening', () => {
        const port = server.config.server.port ?? 3000;
        console.log(
          `\n  aws-automate frontend running on http://localhost:${port}\n`,
        );
      });
    },
  };
};

const config = defineConfig({
  resolve: { tsconfigPaths: true },
  plugins: [
    devtools(),
    tailwindcss(),
    tanstackRouter({
      target: 'react',
      autoCodeSplitting: true,
      routeFileIgnorePattern: '_lib',
    }),
    viteReact(),
    startupBanner(),
  ],
  server: {
    host: process.env.HOST ?? '127.0.0.1',
    port: 3000,
    strictPort: true,
    proxy: {
      // Same-origin API so the SameSite=Strict session cookie works.
      '/api': {
        target: process.env.API_TARGET ?? 'http://127.0.0.1:3001',
        changeOrigin: false,
      },
    },
  },
});

export default config;
