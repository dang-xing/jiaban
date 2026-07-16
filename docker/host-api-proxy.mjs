/**
 * 宿主机 API 代理：在 Mac 本机跑，用宿主机网络访问 OA HTTPS。
 * Docker Desktop 容器内 TLS 握手失败时使用：
 *   node docker/host-api-proxy.mjs
 * 容器通过 host.docker.internal:19090 走 HTTP 转发。
 */
import http from 'node:http'
import https from 'node:https'
import { URL } from 'node:url'

const UPSTREAM = process.env.OA_UPSTREAM || 'https://oa.eastsco.com'
const PORT = Number(process.env.HOST_PROXY_PORT || 19090)
const upstreamUrl = new URL(UPSTREAM)

const agent = new https.Agent({
  keepAlive: true,
  maxSockets: 64,
  servername: upstreamUrl.hostname,
  minVersion: 'TLSv1.2',
  maxVersion: 'TLSv1.2',
})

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

function buildHeaders(req) {
  const headers = {}
  for (const [key, value] of Object.entries(req.headers)) {
    if (value == null) continue
    const lower = key.toLowerCase()
    if (HOP_BY_HOP.has(lower)) continue
    if (lower === 'origin' || lower === 'referer') continue
    headers[key] = value
  }
  headers.host = upstreamUrl.host
  return headers
}

const server = http.createServer((req, res) => {
  if (req.url === '/healthz') {
    res.writeHead(200).end('ok')
    return
  }

  const options = {
    protocol: upstreamUrl.protocol,
    hostname: upstreamUrl.hostname,
    port: upstreamUrl.port || 443,
    method: req.method,
    path: req.url,
    headers: buildHeaders(req),
    agent,
    servername: upstreamUrl.hostname,
    minVersion: 'TLSv1.2',
    maxVersion: 'TLSv1.2',
    timeout: 60000,
    family: 4,
  }

  const upstream = https.request(options, (upRes) => {
    res.writeHead(upRes.statusCode || 502, upRes.headers)
    upRes.pipe(res)
  })

  upstream.on('timeout', () => upstream.destroy(new Error('timeout')))
  upstream.on('error', (err) => {
    console.error('[host-proxy]', req.method, req.url, err.message)
    if (!res.headersSent) {
      res.writeHead(502, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ code: 502, message: err.message }))
    } else {
      res.end()
    }
  })

  req.pipe(upstream)
})

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[host-proxy] http://0.0.0.0:${PORT} -> ${UPSTREAM}`)
  console.log(
    `[host-proxy] 容器请设置 OA_UPSTREAM=http://host.docker.internal:${PORT}`,
  )
})
