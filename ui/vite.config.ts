import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { agentJobEndpoint } from './agentJobPlugin.ts'
import { DATA_FOLDERS, repoRoot, resolveDataRoot, uiRoot } from './dataRoot.ts'
import { createLibraryGit } from './librarySync.ts'
import { proposalStatusEndpoint } from './proposalStatusPlugin.ts'
import { PROJECTS_FILE } from './src/content/projectConfig.ts'

const dataRoot = resolveDataRoot()
const library = createLibraryGit(dataRoot)
const contentPaths = [...DATA_FOLDERS.map((folder) => path.join(dataRoot, folder)), path.join(dataRoot, PROJECTS_FILE)]

function watchLibraryContent(): Plugin {
  return {
    name: 'alexandria-watch-library-content',
    configureServer(server) {
      server.watcher.add(contentPaths)
    },
  }
}

const productionServiceWorkerPath = '/sw.js'

const retiringServiceWorker = `self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const cacheNames = await caches.keys()
    await Promise.all(cacheNames.map((name) => caches.delete(name)))
    await self.registration.unregister()
    const windows = await self.clients.matchAll({ type: 'window' })
    await Promise.all(windows.map((client) => client.navigate(client.url)))
  })())
})
`

function retireProductionServiceWorker(): Plugin {
  return {
    name: 'alexandria-retire-production-service-worker',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(productionServiceWorkerPath, (request, response, next) => {
        if (request.method !== 'GET' && request.method !== 'HEAD') {
          next()
          return
        }
        response.setHeader('Content-Type', 'text/javascript; charset=utf-8')
        response.setHeader('Cache-Control', 'no-store')
        response.end(request.method === 'HEAD' ? undefined : retiringServiceWorker)
      })
    },
  }
}

const darkBackground = '#15191e'
const tailnetHosts = ['.ts.net']

const pwa = VitePWA({
  strategies: 'generateSW',
  registerType: 'autoUpdate',
  injectRegister: false,
  devOptions: {
    enabled: true,
    suppressWarnings: true,
  },
  includeAssets: ['favicon.ico', 'favicon.svg', 'apple-touch-icon-180x180.png', 'logo.svg'],
  manifest: {
    id: './',
    name: 'Alexandria',
    short_name: 'Alexandria',
    description: 'Notes, topics and transcripts from YouTube videos.',
    lang: 'en',
    dir: 'ltr',
    display: 'standalone',
    start_url: './',
    scope: './',
    theme_color: darkBackground,
    background_color: darkBackground,
    icons: [
      { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
      { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
      { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
      { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      { src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml' },
    ],
  },
  workbox: {
    globPatterns: ['**/*.{js,css,html,svg,png,ico,woff,woff2,webmanifest,json}'],
    maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
    navigateFallback: 'index.html',
    cleanupOutdatedCaches: true,
    skipWaiting: true,
    clientsClaim: true,
    runtimeCaching: [
      {
        urlPattern: ({ url }) => url.origin === 'https://i.ytimg.com',
        handler: 'StaleWhileRevalidate',
        options: {
          cacheName: 'youtube-thumbnails',
          expiration: { maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 30 },
          cacheableResponse: { statuses: [0, 200] },
        },
      },
    ],
  },
})

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), watchLibraryContent(), retireProductionServiceWorker(), proposalStatusEndpoint(dataRoot, library), agentJobEndpoint({ repoRoot, dataRoot }, library), pwa],
  resolve: {
    alias: {
      '@data': dataRoot,
      '@': path.resolve(uiRoot, 'src'),
    },
  },
  build: {
    chunkSizeWarningLimit: 1400,
  },
  server: {
    port: 5173,
    strictPort: true,
    allowedHosts: tailnetHosts,
    watch: process.platform === 'win32' ? { usePolling: true, interval: 750 } : undefined,
    fs: {
      allow: [repoRoot, dataRoot],
    },
  },
  preview: {
    allowedHosts: tailnetHosts,
  },
})
