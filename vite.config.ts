import path from 'node:path'
import { defineConfig } from 'vite'

const dataDir = path.resolve(__dirname, 'data')

export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/adaptive-music/' : '/',
  server: {
    fs: { allow: [dataDir] },
  },
  plugins: [
    {
      name: 'serve-data-folder',
      configureServer(server) {
        server.middlewares.use('/data', async (req, res, next) => {
          try {
            const urlPath = (req.url ?? '/').split('?')[0]!
            const fs = await import('node:fs/promises')
            const filePath = path.join(dataDir, decodeURIComponent(urlPath))
            if (!filePath.startsWith(dataDir)) {
              res.statusCode = 403
              res.end('Forbidden')
              return
            }
            const data = await fs.readFile(filePath)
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
  ],
}))