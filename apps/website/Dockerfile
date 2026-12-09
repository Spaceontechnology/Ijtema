FROM node:22-alpine
WORKDIR /app
COPY package.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/website/package.json apps/website/
RUN npm install --workspace=@ijtema/shared --workspace=@ijtema/website --include-workspace-root
COPY packages/shared packages/shared
COPY apps/website apps/website
RUN npm run build -w @ijtema/shared && npm run build -w @ijtema/website
EXPOSE 5173
CMD ["node", "apps/website/server.mjs"]
