FROM node:22-alpine AS build
WORKDIR /app
COPY package.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/admin/package.json apps/admin/
RUN npm install --workspace=@ijtema/shared --workspace=@ijtema/admin --include-workspace-root
COPY packages/shared packages/shared
COPY apps/admin apps/admin
RUN npm run build -w @ijtema/shared && npm run build -w @ijtema/admin

FROM nginx:alpine
COPY --from=build /app/apps/admin/dist /usr/share/nginx/html
EXPOSE 80
