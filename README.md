# Fitness 健康管理

记录饮食、训练、作息和身体数据，自动评估训练量。当前阶段：网页版 MVP（手机优先 PWA）。

需求文档：项目内 Claude Doc《健康管理应用需求文档（网页版 MVP）》。

## 结构

| 目录 | 说明 |
| --- | --- |
| `apps/web` | 网页版（Next.js 16 + React 19 + Tailwind 4 + Drizzle + PostgreSQL） |
| `packages/core` | 与平台无关的核心计算：基础代谢、热量目标、训练负荷、力量训练量等。以后的 React Native App 直接复用。 |

## 本地开发

需要 Node 22+、pnpm 10、PostgreSQL 16。

```bash
pnpm install
cp apps/web/.env.example apps/web/.env.local   # 填写 DATABASE_URL 和 SESSION_SECRET
cd apps/web && set -a && . ./.env.local && set +a && pnpm db:migrate && cd -
pnpm dev                                         # http://localhost:3000
```

## 检查

```bash
pnpm test        # 核心算法单元测试
pnpm typecheck
pnpm lint
pnpm build
```

修改 `apps/web/src/db/schema.ts` 后运行 `pnpm --filter web db:generate` 生成迁移。

## 部署

仓库根目录的 `Dockerfile` 可以直接用于 Zeabur、Railway、Fly.io 或自己的服务器。容器启动时会先执行数据库迁移（`apps/web/scripts/migrate.mjs`），再启动 Next.js，默认监听 8080 端口。

需要的环境变量：

| 变量 | 说明 |
| --- | --- |
| `DATABASE_URL` | PostgreSQL 连接串 |
| `SESSION_SECRET` | 可选。至少 32 个字符的随机串（`openssl rand -hex 32`）；不填时从 `DATABASE_URL` 派生 |
| `ANTHROPIC_API_KEY` | 可选。不填时 AI 识别会提示“尚未配置”，手动录入照常可用 |

只能填在部署平台的环境变量里，不要提交到仓库。

用 Vercel 部署时：Root Directory 选 `apps/web`，其余配置在 `apps/web/vercel.json`（构建前自动迁移数据库，函数跑在香港节点）。数据库可在 Vercel 的 Storage 里一键创建 Neon，`DATABASE_URL` 会自动注入。
