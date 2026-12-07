import path from 'node:path'
import fs from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const dataDir = path.resolve(import.meta.dirname, 'data')

const SPA_ROUTE_PREFIXES = ['/player', '/editor']

function isSpaDocumentRequest(urlPath: string, method: string | undefined): boolean {
  if (method && method !== 'GET') return false
  if (urlPath.startsWith('/data') || urlPath.startsWith('/@') || urlPath.startsWith('/src/')) {
    return false
  }
  if (urlPath.includes('.')) return false
  if (
    urlPath === '/' ||
    SPA_ROUTE_PREFIXES.some((p) => urlPath === p || urlPath.startsWith(`${p}/`))
  ) {
    return true
  }
  return false
}

export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/adaptive-music/' : '/',
  build: {
    chunkSizeWarningLimit: 1600,
  },
  server: {
    fs: { allow: [dataDir] },
  },
  plugins: [
    react(),
    {
      name: 'serve-data-folder',
      configureServer(server) {
        server.middlewares.use('/data', async (req, res, next) => {
          try {
            const urlPath = (req.url ?? '/').split('?')[0]!
            const fsPromises = await import('node:fs/promises')
            const filePath = path.join(dataDir, decodeURIComponent(urlPath))
            if (!filePath.startsWith(dataDir)) {
              res.statusCode = 403
              res.end('Forbidden')
              return
            }
            const data = await fsPromises.readFile(filePath)
            const ext = path.extname(filePath).toLowerCase()
            const type =
              ext === '.json'
                ? 'application/json'
                : ext === '.sf2'
                  ? 'application/octet-stream'
                  : 'application/octet-stream'
            res.setHeader('Content-Type', type)
            res.end(data)
          } catch {
            next()
          }
        })
      },
    },
    {
      name: 'spa-history-fallback',
      configureServer(server) {
        server.middlewares.use((req, _res, next) => {
          const urlPath = (req.url ?? '/').split('?')[0]!
          if (isSpaDocumentRequest(urlPath, req.method)) {
            req.url = '/index.html'
          }
          next()
        })
      },
      configurePreviewServer(server) {
        server.middlewares.use((req, _res, next) => {
          const urlPath = (req.url ?? '/').split('?')[0]!
          if (isSpaDocumentRequest(urlPath, req.method)) {
            req.url = '/index.html'
          }
          next()
        })
      },
    },
    {
      name: 'gh-pages-spa-fallback',
      closeBundle() {
        if (command !== 'build') return
        const distDir = path.resolve(import.meta.dirname, 'dist')
        const index = path.join(distDir, 'index.html')
        const fallback = path.join(distDir, '404.html')
        if (fs.existsSync(index)) {
          fs.copyFileSync(index, fallback)
        }
      },
    },
  ],
}))
