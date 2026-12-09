FROM node:22-alpine
WORKDIR /app
COPY package.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/server/package.json apps/server/
RUN npm install --workspace=@ijtema/shared --workspace=@ijtema/server --include-workspace-root
COPY packages/shared packages/shared
COPY apps/server apps/server
RUN npm run build -w @ijtema/shared && npm run build -w @ijtema/server
EXPOSE 5000
CMD ["node", "apps/server/dist/index.js"]
