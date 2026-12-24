FROM node:24-bookworm-slim@sha256:57701ab7c5e907b8a28c043c4ae5dad66156fc2016bc05602f07d688cf2c0202 AS system
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*

FROM system AS base
COPY package*.json ./
RUN npm ci
COPY prisma ./prisma
RUN npx prisma generate

FROM base AS dev
COPY tsconfig.json eslint.config.js ./
COPY src ./src
COPY test ./test
RUN install -d -o node -g node /app/dist
USER node
CMD ["npm", "run", "dev"]

FROM dev AS build
USER root
RUN npm run build && npm prune --omit=dev

FROM system AS runtime
COPY --from=build /app/node_modules ./node_modules
COPY package.json ./
COPY prisma ./prisma
ENV NODE_ENV=production
COPY --from=build /app/dist ./dist
USER node
EXPOSE 4000
CMD ["node", "dist/src/server.js"]
