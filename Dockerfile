FROM node:26-alpine

ENV NODE_ENV=production
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund && npm cache clean --force

COPY monitor-witness.js ./
COPY src ./src

# Mount your configuration at /app/config.json. This user (uid 1000) must be able to read it.
USER node

ENTRYPOINT ["node", "monitor-witness.js"]
