FROM node:24-slim

WORKDIR /app

# Install dependencies first for layer caching.
COPY package.json package-lock.json ./
RUN npm ci

# Copy source + data, then compile src/ -> dist/.
COPY tsconfig.json ./
COPY src ./src
COPY data ./data
RUN npm run build

EXPOSE 3000
CMD ["node", "dist/server.js"]
