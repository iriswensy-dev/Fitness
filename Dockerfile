# 通用镜像：Zeabur / Railway / Fly.io / 自己的服务器都能直接用。
# 启动时先执行数据库迁移，再启动 Next.js。
FROM node:22-alpine AS build
WORKDIR /repo
RUN corepack enable
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/web/package.json apps/web/
COPY packages/core/package.json packages/core/
COPY packages/ai/package.json packages/ai/
RUN pnpm install --frozen-lockfile
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN pnpm --filter web build
# 迁移脚本单独放一份完整依赖（drizzle-orm、postgres 都没有运行时依赖）。
RUN mkdir -p /out/migrate/node_modules \
 && cp -rL apps/web/node_modules/drizzle-orm apps/web/node_modules/postgres /out/migrate/node_modules/ \
 && cp apps/web/scripts/migrate.mjs /out/migrate/ \
 && cp -r apps/web/drizzle /out/migrate/drizzle

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=8080 HOSTNAME=0.0.0.0
COPY --from=build /repo/apps/web/.next/standalone ./
COPY --from=build /repo/apps/web/.next/static ./apps/web/.next/static
COPY --from=build /repo/apps/web/public ./apps/web/public
COPY --from=build /out/migrate ./migrate
EXPOSE 8080
CMD ["sh", "-c", "node migrate/migrate.mjs migrate/drizzle && exec node apps/web/server.js"]
