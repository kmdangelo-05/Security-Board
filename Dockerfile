FROM node:26-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/core/package.json packages/core/
COPY packages/extension/package.json packages/extension/
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
RUN npm ci
COPY . .
# ID che il Chrome Web Store assegna all'estensione
ARG VITE_EXTENSION_ID
RUN VITE_EXTENSION_ID="$VITE_EXTENSION_ID" npm run build -w @sb/web && npm run build -w @sb/server

FROM node:26-slim
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000 DB_PATH=/dati/security-board.db WEB_DIR=/app/web
COPY package.json package-lock.json ./
COPY packages/core/package.json packages/core/
COPY packages/extension/package.json packages/extension/
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
RUN npm ci --omit=dev --workspace @sb/server && npm cache clean --force
COPY --from=build /app/apps/server/dist ./apps/server/dist
COPY --from=build /app/apps/web/dist ./web
RUN mkdir /dati && chown node /dati
USER node
VOLUME /dati
EXPOSE 3000
CMD ["node", "apps/server/dist/main.js"]
