FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY . .
RUN npm run build

FROM nginxinc/nginx-unprivileged:1.31-alpine
COPY --from=build /app/dist /usr/share/nginx/html
# A imagem unprivileged já roda como nginx (uid 101); explícito para o trivy (DS-0002).
USER 101
EXPOSE 8080
