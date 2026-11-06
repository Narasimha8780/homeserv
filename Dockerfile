FROM node:20-alpine AS build

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

# Baked into the static build at build time (Vite env vars are compile-time).
# Pass the backend's public URL here when building the image, e.g.:
#   --build-arg VITE_API_URL=https://homeserv-api-xxxxx.run.app/api
ARG VITE_API_URL
ENV VITE_API_URL=$VITE_API_URL

# Set to "admin" to build the admin-only console instead of the full customer/captain
# app — same codebase, same backend/DB, just a different entry point (see src/main.tsx).
ARG VITE_APP_MODE
ENV VITE_APP_MODE=$VITE_APP_MODE

ARG VITE_GOOGLE_ADMIN_CLIENT_ID
ENV VITE_GOOGLE_ADMIN_CLIENT_ID=$VITE_GOOGLE_ADMIN_CLIENT_ID

RUN npm run build

FROM node:20-alpine

WORKDIR /app
RUN npm install -g serve

COPY --from=build /app/dist ./dist

ENV PORT=8080
EXPOSE 8080

# Serve policy pages before falling back to the React app for application routes.
CMD ["sh", "-c", "serve dist --config serve.json -l ${PORT}"]
