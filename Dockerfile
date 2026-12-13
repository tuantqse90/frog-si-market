# One image: builds the site, then serves it and the API from the same Bun process.
FROM oven/bun:1.3 AS build
WORKDIR /app
COPY web/package.json web/bun.lock ./web/
RUN cd web && bun install --frozen-lockfile
COPY web ./web
RUN cd web && bun run build

FROM oven/bun:1.3-slim
WORKDIR /app
COPY server/package.json server/bun.lock ./server/
RUN cd server && bun install --frozen-lockfile --production
COPY server/src ./server/src
COPY skills ./skills
COPY --from=build /app/web/dist ./web/dist
ENV PORT=8787 DB_PATH=/data/frog.db
VOLUME /data
EXPOSE 8787
CMD ["bun", "server/src/index.ts"]
