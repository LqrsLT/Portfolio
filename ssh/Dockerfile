# The build context is the repo root, not this folder, because the command core
# lives in frontend/src and is shared with the browser terminal.

FROM node:22-alpine AS builder
WORKDIR /build/ssh
COPY ssh/package.json ssh/package-lock.json ./
RUN npm ci --omit=optional
COPY ssh/tsconfig.json ./
COPY ssh/src ./src
COPY frontend/src/terminal /build/frontend/src/terminal
# only the two chat files with no react in them, the provider stays in the browser
COPY frontend/src/chat/client.ts /build/frontend/src/chat/client.ts
COPY frontend/src/chat/protocol.ts /build/frontend/src/chat/protocol.ts
COPY frontend/src/api/types.ts /build/frontend/src/api/types.ts
COPY frontend/src/windows/years.ts /build/frontend/src/windows/years.ts
COPY frontend/src/wm/types.ts /build/frontend/src/wm/types.ts
RUN npm run build

FROM node:22-alpine
# ssh-keygen writes the host key on first boot
RUN apk add --no-cache openssh-keygen
WORKDIR /app
COPY ssh/package.json ssh/package-lock.json ./
RUN npm ci --omit=optional --omit=dev && npm cache clean --force
COPY --from=builder /build/ssh/dist ./dist
COPY ssh/docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh && mkdir -p /keys && chown node:node /keys

ENV HOST_KEY_PATH=/keys/host_ed25519
ENV SSH_PORT=2222

USER node
EXPOSE 2222
ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
CMD ["node", "dist/ssh/src/server.js"]
