FROM node:22-bookworm-slim AS ui
WORKDIR /app/UI
COPY UI/package.json UI/package-lock.json ./
RUN npm ci
COPY UI/ ./
COPY API/player/ /app/API/player/
RUN VITE_EDITOR_MODE=hosted-studio VITE_API_URL=/ npm run build

FROM node:22-bookworm-slim
ENV NODE_ENV=production APP_MODE=hosted-studio
WORKDIR /app/API
COPY API/package.json API/package-lock.json ./
RUN npm ci --omit=dev
COPY API/ ./
COPY --from=ui /app/UI/dist/ /app/UI/dist/
USER node
CMD ["node", "server.js"]
