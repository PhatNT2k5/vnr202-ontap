/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { devSyncPlugin } from './scripts/dev-sync-plugin'

export default defineConfig({
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    devSyncPlugin(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'VNR202 Ôn Thi — Lịch sử Đảng',
        short_name: 'VNR202',
        description: 'Ôn thi trắc nghiệm Lịch sử Đảng Cộng sản Việt Nam (VNR202), chạy offline.',
        lang: 'vi',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#f6f8f3',
        theme_color: '#5fae3b',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [
          { name: 'Ôn câu sai', url: './#/quiz?mode=wrong' },
          { name: 'Thi thử', url: './#/setup?mode=mock' },
          { name: 'Thống kê', url: './#/stats' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        globIgnores: ['q/**'],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.includes('/q/') && url.pathname.endsWith('.webp'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'source-images',
              expiration: { maxEntries: 1500 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        navigateFallbackDenylist: [/^\/api\//],
      },
    }),
  ],
  build: {
    chunkSizeWarningLimit: 1200,
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test-setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'api/**/*.test.ts', 'scripts/**/*.test.ts'],
  },
})
