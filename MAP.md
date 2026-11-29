# MAP.md — AiToEarn（tst609370-create fork）

上游：yikart/AiToEarn（MIT）。多平台内容创作/发布/互动/变现，自托管版为单用户（自动登录为 admin）。

## 目录结构
| 路径 | 职责 |
| --- | --- |
| `docker-compose.yml` | 上游官方编排：mongodb(副本集) / redis / rustfs(S3) / aitoearn-ai / aitoearn-server / aitoearn-web / nginx + 3 个一次性 init |
| `deploy/bt-install.sh` | **本 fork 新增**：宝塔/通用 Linux 一键部署脚本（生成密钥、改配置、生成 override、启动、健康检查） |
| `deploy/BAOTA.md` | **本 fork 新增**：宝塔端口放行、反向代理、访问保护说明 |
| `nginx/nginx.conf` | 网关：`:80` 路由 `/api/ai/`、`/api/agent/`→ai:3010，`/api/`→server:3002，`/oss/`→rustfs，`/`→web:3000；`:9000` 给浏览器直传 S3 |
| `scripts/init.mjs` | 创建默认用户 `admin@aitoearn.local` 并签发 100 年自动登录 token 写入 `init-data` 卷 |
| `scripts/build.sh` | 本地构建三个镜像并打成 compose 期望的 tag |
| `project/aitoearn-backend` | Nx + pnpm + NestJS 后端单仓 |
| `project/aitoearn-web` | Next.js 前端（pnpm） |
| `skills/` | 各 AI 客户端（Claude Code/Codex/Trae…）的插件包，连官方云端 MCP |

## 后端（project/aitoearn-backend）
- `apps/aitoearn-server`（端口 3002，入口 `src/main.ts`，配置 `config/config.yaml`）：用户、API Key、素材、内容、发布记录、短链、统一 MCP；`src/core/channels/` 是多平台账号核心（accounts 账号/授权、platforms 各平台适配、publish 发布、relay 借用官方 OAuth、engagement 互动、analytics 数据）。
- `apps/aitoearn-ai`（端口 3010，入口 `src/main.ts`，配置 `config/config.yaml`）：AI 模型调用、agent、草稿生成。各模型服务商 apiKey 在其 config.yaml `ai:` 段。
- `libs/`：common、mongodb、redis、redlock、queue、aws-s3/ali-oss、assets、aitoearn-auth（JWT + internalToken）、channel-db、nest-mcp 等共享模块。

## 前端（project/aitoearn-web）
- `src/app/[lng]/`：页面（accounts 账号、ai-social、draft-box、chat、tasks-history…）；`layout.tsx` 读取 `AUTO_LOGIN_TOKEN` 实现自动登录。
- `src/api/` 接口封装，`src/store/` 状态，`src/components/` 组件。

## 关键配置（必须一致）
- server 与 ai 的 `auth.secret` = compose 中 `JWT_SECRET`（≥32 字符）。
- 两边 `auth.internalToken` 与 server 的 `aiClient.token` 相同（≥32 字符）。
- `assets.accessKeyId/secretAccessKey` 与 rustfs 的 `RUSTFS_ACCESS_KEY/SECRET_KEY` 相同。
- 对外地址：`cdnEndpoint`、`publicEndpoint`、各平台 `redirectUri`、`relay.callbackUrl`、`appDomain`。
- 社交平台授权：填 `relay.apiKey`（官方 Relay，最省事）或各平台 `clientId/clientSecret`。

## 构建 / 运行
- 服务器部署：`curl -fsSL https://raw.githubusercontent.com/tst609370-create/AiToEarn/main/deploy/bt-install.sh | bash`（详见 `deploy/BAOTA.md`）
- 官方方式：设置 `JWT_SECRET` 与 config 后 `docker compose up -d`，访问 `:8080`。
- 后端开发：`cd project/aitoearn-backend && pnpm i && pnpm server:serve` / `pnpm ai:serve`；校验 `pnpm nx ...`。
- 前端开发：`cd project/aitoearn-web && pnpm i && pnpm dev`（6061）；校验 `pnpm run type-check && pnpm build`。
- 文档改动：`git diff --check`。

## 常见改动去哪
- 改部署/端口/密钥生成 → `deploy/bt-install.sh`
- 改路由/上传大小 → `nginx/nginx.conf`
- 加/改平台对接 → `project/aitoearn-backend/apps/aitoearn-server/src/core/channels/platforms`（每个平台一个目录：`*-auth/publish/engagement/work.provider.ts` + `*.module.ts` 注册到 registry；前端在 `aitoearn-web/src/app/config/platConfig.ts` 的 `PlatType` 及各 `Record<PlatType,…>` 映射、`PlatParamsSetting/plats/*Params.tsx`、`PublishDialog.util.ts#buildChannelPublishOption` 接入）
- Google 商家（Google 地图）渠道 → 后端 `platforms/google-business/`（动态=localPosts，评论=顾客评价 reviews，回复=review reply），前端 `plats/GoogleBusinessParams.tsx`；Google Cloud 申请与配置见 `docs/GOOGLE_BUSINESS_CN.md`
- 改 AI 模型 → `apps/aitoearn-ai/config/config.yaml` 的 `ai:` 段与 `src/core/ai`
