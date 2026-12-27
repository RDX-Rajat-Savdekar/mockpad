FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY index.js telemetry.js accessCode.js endedRooms.js ./
COPY ai ./ai
COPY voice ./voice
RUN mkdir -p /app/storage
EXPOSE 1234
CMD ["node", "index.js"]
