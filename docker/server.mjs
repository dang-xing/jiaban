/**
 * Docker 运行时：
 * - 静态托管前端 dist
 * - /api/* 反代到 OA（默认 HTTPS；Docker Desktop TLS 异常时可改为宿主机 HTTP 代理）
 */
import http from 'node:http'
import https from 'node:https'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { URL } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = process.env.STATIC_ROOT || path.join(__dirname, 'html')
const UPSTREAM = process.env.OA_UPSTREAM || 'https://oa.eastsco.com'
const PORT = Number(process.env.PORT || 80)
const MAX_RETRIES = Number(process.env.PROXY_RETRIES || 3)
const upstreamUrl = new URL(UPSTREAM)
const isHttps = upstreamUrl.protocol === 'https:'
const transport = isHttps ? https : http

const agent = isHttps
  ? new https.Agent({
      keepAlive: false,
      maxSockets: 32,
      servername: upstreamUrl.hostname,
      minVersion: 'TLSv1.2',
      maxVersion: 'TLSv1.2',
    })
  : new http.Agent({ keepAlive: true, maxSockets: 32 })

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.map': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
}

const HOP_BY_HOP = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailers',
  'transfer-encoding',
  'upgrade',
  'host',
  'content-length',
])

function safeJoin(root, reqPath) {
  const decoded = decodeURIComponent(reqPath.split('?')[0])
  const cleaned = path.normalize(decoded).replace(/^(\.\.[/\\])+/, '')
  const full = path.join(root, cleaned)
  if (!full.startsWith(root)) return null
  return full
}

function sendFile(res, filePath) {
  const ext = path.extname(filePath).toLowerCase()
  const type = MIME[ext] || 'application/octet-stream'
  const stat = fs.statSync(filePath)
  const headers = {
    'content-type': type,
    'content-length': stat.size,
  }
  if (filePath.includes(`${path.sep}assets${path.sep}`)) {
    headers['cache-control'] = 'public, max-age=31536000, immutable'
  } else if (ext === '.html') {
    headers['cache-control'] = 'no-cache'
  }
  res.writeHead(200, headers)
  fs.createReadStream(filePath).pipe(res)
}

function serveStatic(req, res) {
  const urlPath = (req.url || '/').split('?')[0] || '/'
  let filePath = safeJoin(ROOT, urlPath === '/' ? '/index.html' : urlPath)
  if (!filePath) {
    res.writeHead(400).end('Bad Request')
    return
  }

  if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    sendFile(res, filePath)
    return
  }

  const indexPath = path.join(ROOT, 'index.html')
  if (fs.existsSync(indexPath)) {
    sendFile(res, indexPath)
    return
  }

  res.writeHead(404).end('Not Found')
}

function buildProxyHeaders(req) {
  const headers = {}
  for (const [key, value] of Object.entries(req.headers)) {
    if (value == null) continue
    const lower = key.toLowerCase()
    if (HOP_BY_HOP.has(lower)) continue
    if (lower === 'origin' || lower === 'referer') continue
    headers[key] = value
  }
  headers.host = isHttps ? upstreamUrl.host : upstreamUrl.host
  // 转给宿主机代理时 Host 用 host.docker.internal 无妨；代理自己会改
  if (!isHttps) {
    headers.host = upstreamUrl.host
  } else {
    headers.host = upstreamUrl.hostname.includes(':')
      ? upstreamUrl.host
      : `${upstreamUrl.hostname}`
    // 上游 HTTPS 需要正确 Host
    headers.host = upstreamUrl.host
  }
  headers['x-forwarded-proto'] = isHttps ? 'https' : 'http'
  if (req.headers['x-forwarded-for']) {
    headers['x-forwarded-for'] = req.headers['x-forwarded-for']
  } else if (req.socket.remoteAddress) {
    headers['x-forwarded-for'] = req.socket.remoteAddress
  }
  return headers
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    req.on('data', (c) => chunks.push(c))
    req.on('end', () => resolve(Buffer.concat(chunks)))
    req.on('error', reject)
  })
}

function requestOnce(options, body) {
  return new Promise((resolve, reject) => {
    const upstream = transport.request(options, (upRes) => {
      const chunks = []
      upRes.on('data', (c) => chunks.push(c))
      upRes.on('end', () => {
        resolve({
          statusCode: upRes.statusCode || 502,
          headers: upRes.headers,
          body: Buffer.concat(chunks),
        })
      })
    })
    upstream.on('timeout', () => {
      upstream.destroy(new Error('upstream timeout'))
    })
    upstream.on('error', reject)
    if (body && body.length) upstream.write(body)
    upstream.end()
  })
}

async function proxyApi(req, res) {
  const targetPath = req.url || '/'
  let body
  try {
    body = await readBody(req)
  } catch (err) {
    res.writeHead(400, { 'content-type': 'application/json; charset=utf-8' })
    res.end(JSON.stringify({ code: 400, message: err.message }))
    return
  }

  const baseOptions = {
    protocol: upstreamUrl.protocol,
    hostname: upstreamUrl.hostname,
    port: upstreamUrl.port || (isHttps ? 443 : 80),
    method: req.method,
    path: targetPath,
    headers: {
      ...buildProxyHeaders(req),
      'content-length': body.length,
    },
    agent,
    timeout: 30000,
    family: 4,
  }
  if (isHttps) {
    baseOptions.servername = upstreamUrl.hostname
    baseOptions.minVersion = 'TLSv1.2'
    baseOptions.maxVersion = 'TLSv1.2'
  }

  let lastError
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const result = await requestOnce(baseOptions, body)
      const outHeaders = { ...result.headers }
      delete outHeaders['access-control-allow-origin']
      delete outHeaders['access-control-allow-credentials']
      delete outHeaders['transfer-encoding']
      delete outHeaders['content-length']
      outHeaders['content-length'] = result.body.length
      res.writeHead(result.statusCode, outHeaders)
      res.end(result.body)
      return
    } catch (err) {
      lastError = err
      console.error(
        `[server] upstream error attempt ${attempt}/${MAX_RETRIES}`,
        req.method,
        targetPath,
        err.message,
      )
      if (attempt < MAX_RETRIES) {
        await new Promise((r) => setTimeout(r, 150 * attempt))
      }
    }
  }

  res.writeHead(502, { 'content-type': 'application/json; charset=utf-8' })
  res.end(
    JSON.stringify({
      code: 502,
      message: `上游服务不可用: ${lastError?.message || 'unknown'}`,
    }),
  )
}

const server = http.createServer((req, res) => {
  const url = req.url || '/'
  if (url === '/healthz') {
    res.writeHead(200, { 'content-type': 'text/plain' })
    res.end('ok')
    return
  }

  if (url.startsWith('/api/') || url === '/api') {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'access-control-allow-origin': '*',
        'access-control-allow-methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
        'access-control-allow-headers':
          req.headers['access-control-request-headers'] || '*',
        'access-control-max-age': '86400',
      })
      res.end()
      return
    }
    proxyApi(req, res)
    return
  }

  serveStatic(req, res)
})

server.listen(PORT, '0.0.0.0', () => {
  console.log(
    `[server] http://0.0.0.0:${PORT} static=${ROOT} upstream=${UPSTREAM} retries=${MAX_RETRIES}`,
  )
})
