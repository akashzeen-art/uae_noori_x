import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

function rssProxyPlugin() {
  const handler = async (req, res) => {
    const reqUrl = new URL(req.url, 'http://localhost')
    const feedUrl = reqUrl.searchParams.get('url')
    if (!feedUrl) {
      res.statusCode = 400
      res.end('Missing url parameter')
      return
    }
    try {
      const target = new URL(feedUrl)
      const response = await fetch(feedUrl, {
        headers: {
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,text/plain,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          Referer: `${target.origin}/`,
        },
        redirect: 'follow',
      })
      if (!response.ok) {
        res.statusCode = response.status
        res.end(`Upstream HTTP ${response.status}`)
        return
      }
      const text = await response.text()
      const contentType = response.headers.get('content-type') || 'text/plain; charset=utf-8'
      res.setHeader('Content-Type', contentType)
      res.setHeader('Access-Control-Allow-Origin', '*')
      res.setHeader('Cache-Control', 'public, max-age=300')
      res.end(text)
    } catch (err) {
      res.statusCode = 502
      res.end(String(err?.message || err))
    }
  }

  return {
    name: 'rss-proxy',
    configureServer(server) {
      server.middlewares.use('/api/rss', handler)
      server.middlewares.use('/api/fetch', handler)
    },
    configurePreviewServer(server) {
      server.middlewares.use('/api/rss', handler)
      server.middlewares.use('/api/fetch', handler)
    },
  }
}

export default defineConfig({
  plugins: [react(), rssProxyPlugin()],
})
