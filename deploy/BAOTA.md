# 宝塔面板部署 AiToEarn

## 前提
- 宝塔「Docker」已安装（docker compose ≥ 2.24.4），内存建议 ≥ 4GB，磁盘 ≥ 15GB。
- 国内服务器拉 Docker Hub 慢/失败时，先在宝塔 Docker →「设置」里配置镜像加速。

## 一条命令（宝塔「终端」粘贴）
有域名（推荐，配合宝塔反代 + HTTPS）：
```bash
curl -fsSL https://raw.githubusercontent.com/tst609370-create/AiToEarn/main/deploy/bt-install.sh | PUBLIC_URL=https://你的域名 BIND=127.0.0.1 bash
```
没有域名（直接 IP:8080 访问）：
```bash
curl -fsSL https://raw.githubusercontent.com/tst609370-create/AiToEarn/main/deploy/bt-install.sh | bash
```
安装目录 `/www/wwwroot/aitoearn`，密钥保存在其中 `.env`（重复执行脚本不会更换密钥，可用来更新）。

## 端口放行（宝塔「安全」+ 云厂商安全组）
| 端口 | 用途 | 是否放行 |
| --- | --- | --- |
| 80 / 443 | 域名访问（宝塔反代） | 有域名时放行 |
| 8080 | 无域名时直接访问 | 仅无域名时放行；有域名时脚本只绑 127.0.0.1 |
| 9000 | 浏览器直传素材到对象存储 | 放行 |
| 27017 / 6379 / 9001 | 数据库/缓存/存储控制台 | **不要放行**（脚本已不对外暴露） |

## 宝塔反向代理（有域名时）
1. 「网站」→ 添加站点（纯静态），域名填你的域名 → 申请 SSL。
2. 站点设置 →「反向代理」→ 添加：目标 URL `http://127.0.0.1:8080`，发送域名 `$host`。
3. 站点设置 → 配置文件里 `location /` 增加 `client_max_body_size 500m;`（上传视频需要）。

## ⚠ 必做：访问保护
自托管版是单用户系统，**任何打开网址的人都会被自动登录为管理员**。部署后务必：
- 宝塔站点设置 →「访问限制」→ 加密访问（用户名+密码），或
- 宝塔「安全」只允许你自己的 IP 访问 8080/443。

## 授权社交平台账号
编辑 `project/aitoearn-backend/apps/aitoearn-server/config/config.yaml`：
- 最省事：在 aitoearn.ai 获取 Relay API Key 填到 `relay.apiKey`（中国版 key 需同时把 `relay.serverUrl` 改为 `https://aitoearn.cn/api`）。
- 或各平台自行申请开发者应用填 `clientId/clientSecret`。
- AI 生成功能需在 `apps/aitoearn-ai/config/config.yaml` 的 `ai:` 段填模型服务商 apiKey。

改完执行：`cd /www/wwwroot/aitoearn && docker compose restart aitoearn-server aitoearn-ai`

## 常用
- 看状态：`cd /www/wwwroot/aitoearn && docker compose ps`
- 看日志：`docker compose logs --tail 100 aitoearn-server`
- 更新：重新执行上面的一条命令
