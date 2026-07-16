# 构建阶段
FROM node:22-alpine AS builder

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# Docker 部署走同源 /api 反代，避免浏览器 CORS
ARG VITE_API_BASE_URL=/api
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL

RUN npm run build

# 运行阶段：Node 托管静态资源 + 反代 OA API
# （不用 Nginx 直连上游 HTTPS，规避 Docker Desktop 下 SSL 握手 502）
FROM node:22-alpine

WORKDIR /app

COPY --from=builder /app/dist /app/html
COPY docker/server.mjs /app/server.mjs

ENV STATIC_ROOT=/app/html
ENV OA_UPSTREAM=https://oa.eastsco.com
ENV PORT=80

EXPOSE 80

CMD ["node", "/app/server.mjs"]
