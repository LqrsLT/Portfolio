# Build stage
FROM node:22-alpine AS builder
WORKDIR /app
COPY package*.json ./
# ci installs exactly what the lockfile says, so the Pi builds what CI tested
RUN npm ci
COPY . .
RUN npm run build

# Production stage
FROM nginx:1.27-alpine
COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 3305
CMD ["nginx", "-g", "daemon off;"]
