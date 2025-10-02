import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { VitePWA } from 'vite-plugin-pwa';
import { sentryVitePlugin } from '@sentry/vite-plugin';

export default defineConfig(({ mode }) => ({
  plugins: [
    vue(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'robots.txt', 'pwa-icon.svg'],
      workbox: {
        navigateFallbackDenylist: [/^\/server\//, /\.m3u8$/, /\.ts$/],
        navigateFallback: '/offline.html',
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-cache',
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 24 * 365 // 1 year
              },
              cacheableResponse: {
                statuses: [0, 200]
              }
            }
          },
          {
            urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'gstatic-fonts-cache',
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 24 * 365 // 1 year
              },
              cacheableResponse: {
                statuses: [0, 200]
              }
            }
          },
          {
            urlPattern: /\.(?:png|jpg|jpeg|svg|gif|webp)$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'images-cache',
              expiration: {
                maxEntries: 100,
                maxAgeSeconds: 60 * 60 * 24 * 30 // 30 days
              }
            }
          },
          {
            urlPattern: /\.(?:js|css)$/i,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'static-resources-cache',
              expiration: {
                maxEntries: 50,
                maxAgeSeconds: 60 * 60 * 24 * 7 // 7 days
              }
            }
          },
          {
            urlPattern: /\.(?:m3u8|ts)$/i,
            handler: 'NetworkFirst', // Don't cache HLS streams, but allow fallback
            options: {
              networkTimeoutSeconds: 3,
              cacheName: 'hls-cache',
              expiration: {
                maxEntries: 0 // Don't store anything
              }
            }
          }
        ],
        skipWaiting: mode === 'development',
        clientsClaim: mode === 'development',
      },
      manifest: {
        name: "Эрудит‑баттл",
        short_name: 'Erudit',
        description: 'Интеллектуальная игра-баттл с вопросами и ответами',
        start_url: '/',
        display: 'standalone',
        background_color: '#0b0f19',
        theme_color: '#0ea5e9',
        orientation: 'portrait-primary',
        scope: '/',
        lang: 'ru',
        categories: ['games', 'entertainment', 'education'],
        icons: [
          { src: 'pwa-icon.svg', sizes: 'any', type: 'image/svg+xml' },
          { src: 'vite.svg', sizes: 'any', type: 'image/svg+xml' }
        ]
      }
    }),
    // Sentry plugin только для production
    ...(mode === 'production' ? [
      sentryVitePlugin({
        org: process.env.SENTRY_ORG,
        project: process.env.SENTRY_PROJECT,
        authToken: process.env.SENTRY_AUTH_TOKEN,
        sourcemaps: {
          assets: './dist/**',
          ignore: ['node_modules/**'],
        },
        release: {
          name: process.env.SENTRY_RELEASE || 'erudit-battle@' + process.env.npm_package_version,
          setCommits: {
            auto: true,
          },
        },
        telemetry: false,
      })
    ] : []),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 5173,
    // Оптимизация для dev режима - отключаем все "горячие" функции
    hmr: false, // Полностью отключаем HMR
    // Настройки для правильной работы с UTF-8
    headers: {
      'Content-Type': 'text/html; charset=utf-8'
    },
    watch: {
      ignored: [
        '**/node_modules/**', 
        '**/dist/**', 
        '**/.git/**',
        '**/temp/**',
        '**/media/**',
        '**/uploads/**',
        '**/cypress/**',
        '**/k6/**',
        '**/docs/**',
        '**/patches/**',
        '**/__mocks__/**',
        '**/coverage/**',
        '**/.nyc_output/**',
        '**/logs/**',
        '**/cache/**'
      ]
    },
    proxy: {
      '/api': 'http://localhost:3001',
      '/socket.io': {
        target: 'ws://localhost:3001',
        ws: true
      }
    }
  },
  // Memory optimization
  esbuild: {
    target: 'es2020',
    minifyIdentifiers: false,
    minifySyntax: false,
    minifyWhitespace: false
  },
  build: {
    // Source maps только для production
    sourcemap: false, // Отключаем source maps для экономии памяти
    // Оптимизация сборки
    minify: 'terser',
    terserOptions: {
      compress: {
        drop_console: mode === 'production',
        drop_debugger: mode === 'production',
      },
    },
    rollupOptions: {
      output: {
        // Разделение кода на чанки для лучшего кеширования
        manualChunks: (id) => {
          // Vendor libraries
          if (id.includes('node_modules/vue') || id.includes('node_modules/vue-router') || id.includes('node_modules/pinia')) {
            return 'vendor';
          }
          
          // UI libraries
          if (id.includes('node_modules/@vueuse') || id.includes('node_modules/vue-i18n')) {
            return 'ui';
          }
          
          // Map libraries
          if (id.includes('node_modules/leaflet') || id.includes('node_modules/@maplibre')) {
            return 'leaflet';
          }
          
          // Analytics
          if (id.includes('node_modules/@sentry') || id.includes('node_modules/posthog')) {
            return 'analytics';
          }
          
          // Media libraries
          if (id.includes('node_modules/hls.js') || id.includes('node_modules/socket.io-client')) {
            return 'media';
          }
          
          // Round components (lazy loaded)
          if (id.includes('src/components/rounds/')) {
            const roundType = id.split('/').pop()?.replace('.vue', '').toUpperCase();
            return `round-${roundType}`;
          }
          
          // Host components
          if (id.includes('src/components/host/')) {
            return 'host-components';
          }
          
          // Shared components
          if (id.includes('src/components/shared/')) {
            return 'shared-components';
          }
          
          // Utils
          if (id.includes('src/utils/')) {
            return 'utils';
          }
          
          // Stores
          if (id.includes('src/stores/')) {
            return 'stores';
          }
        },
      },
    },
    // Ограничение размера чанков
    chunkSizeWarningLimit: 1000,
  },
  // Оптимизация зависимостей
  optimizeDeps: {
    include: [
      'vue',
      'vue-router',
      'pinia',
      'leaflet',
      '@vueuse/core',
      'socket.io-client'
    ],
    exclude: [
      // Исключаем тяжелые dev зависимости
      'cypress',
      '@types/*'
    ]
  },
  // Настройки для dev режима
  define: {
    // Отключаем Sentry в dev режиме
    __SENTRY_DEBUG__: mode === 'development' ? false : true,
  }
}));
