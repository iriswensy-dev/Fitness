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
