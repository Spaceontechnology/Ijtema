FROM node:22-alpine
WORKDIR /app
COPY package.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/website/package.json apps/website/
RUN npm install --workspace=@ijtema/shared --workspace=@ijtema/website --include-workspace-root
COPY packages/shared packages/shared
COPY apps/website apps/website
ARG VITE_API_BASE_URL=/api/v1
ARG VITE_PUBLIC_SITE_URL=https://ijtema.in
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
ENV VITE_PUBLIC_SITE_URL=$VITE_PUBLIC_SITE_URL
RUN npm run build -w @ijtema/shared && npm run build -w @ijtema/website
EXPOSE 5173
CMD ["node", "apps/website/server.mjs"]
