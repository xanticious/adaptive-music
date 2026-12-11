import path from 'node:path'
import fs from 'node:fs'
import type { ServerResponse } from 'node:http'
import react from '@vitejs/plugin-react'
import { defineConfig, type Connect } from 'vite'

const dataDir = path.resolve(import.meta.dirname, 'data')

const SPA_ROUTE_PREFIXES = ['/player', '/editor', '/piano']

function createDataFolderMiddleware(): Connect.NextHandleFunction {
  return async (req, res, next) => {
    const response = res as ServerResponse
    try {
      const urlPath = (req.url ?? '/').split('?')[0]!
      const rel = decodeURIComponent(urlPath).replace(/^\/+/, '')
      const fsPromises = await import('node:fs/promises')
      const filePath = path.resolve(dataDir, rel)
      const relToData = path.relative(dataDir, filePath)
      if (relToData.startsWith('..') || path.isAbsolute(relToData)) {
        response.statusCode = 403
        response.end('Forbidden')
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
      response.setHeader('Content-Type', type)
      response.end(data)
    } catch (err) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code: string }).code)
          : ''
      if (code === 'ENOENT') {
        response.statusCode = 404
        response.end('Not found')
        return
      }
      next()
    }
  }
}

function copyDataSoundfontsToDist(distDir: string): void {
  const srcDir = path.join(dataDir, 'soundfonts')
  if (!fs.existsSync(srcDir)) return
  const destDir = path.join(distDir, 'data', 'soundfonts')
  fs.mkdirSync(destDir, { recursive: true })
  for (const name of fs.readdirSync(srcDir)) {
    if (!name.toLowerCase().endsWith('.sf2')) continue
    fs.copyFileSync(path.join(srcDir, name), path.join(destDir, name))
  }
}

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
        server.middlewares.use('/data', createDataFolderMiddleware())
      },
      configurePreviewServer(server) {
        server.middlewares.use('/data', createDataFolderMiddleware())
      },
      closeBundle() {
        if (command !== 'build') return
        copyDataSoundfontsToDist(path.resolve(import.meta.dirname, 'dist'))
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
