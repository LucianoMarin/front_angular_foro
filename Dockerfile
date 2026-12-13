FROM node:24-alpine AS build
WORKDIR /app
ARG API_URL
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY . .
RUN node scripts/configure-amplify-environment.js && npm run build

FROM nginx:1.29-alpine

COPY --from=build /app/dist/foro/browser /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]