# Google 商家（Google 地图）渠道接入

基于 Google Business Profile 官方 API：绑定自己管理的商家地点（一个 Google 账号下多个商家/地点会分别成为独立账号），发布商家动态（最新动态/活动/优惠，支持 1 张图片和行动按钮），拉取顾客评价并以商家身份回复。

## 一、Google Cloud 准备（只需做一次）

1. 在 [Google Cloud Console](https://console.cloud.google.com/) 新建项目。
2. **申请 Business Profile API 访问权限**：填写 [GBP API 访问申请表](https://developers.google.com/my-business/content/prereqs#request-access)（需要已验证且运营 60 天以上的商家资料）。未获批前这些 API 配额为 0，调用会返回 403/429。
3. 获批后在「API 和服务 → 库」启用：
   - My Business Account Management API
   - My Business Business Information API
   - Google My Business API（v4，动态与评价接口）
4. 「OAuth 同意屏幕」：用户类型选外部，添加自己的 Google 账号为测试用户，范围添加 `https://www.googleapis.com/auth/business.manage`。
5. 「凭据 → 创建 OAuth 客户端 ID → Web 应用」，已获授权的重定向 URI 填：
   - 本机：`http://localhost:8080/api/v2/channels/accounts/auth/google_business/callback`
   - 服务器：`https://你的域名/api/v2/channels/accounts/auth/google_business/callback`

## 二、配置

编辑 `project/aitoearn-backend/apps/aitoearn-server/config/config.yaml` 的 `channels.googleBusiness`：

```yaml
googleBusiness:
  status: available
  clientId: '<OAuth 客户端 ID>'
  clientSecret: '<OAuth 客户端密钥>'
  redirectUri: http://localhost:8080/api/v2/channels/accounts/auth/google_business/callback
```

Docker 默认拉官方镜像，不包含本渠道代码，需要本地构建后重启：

```bash
./scripts/build.sh && docker compose up -d
```

## 三、使用

- **绑定**：账号页添加「Google Business」，用管理商家的 Google 账号登录后勾选要绑定的地点。
- **发布动态**：发布弹窗选该账号，可选动态类型（最新动态/活动/优惠）、行动按钮、活动起止日期、优惠码。正文最多 1500 字，只使用第一张图片，不支持视频。
- **评价与回复**：通过互动接口 / AI 对话（MCP 工具 `listChannelEngagementComments`、`submitChannelEngagementComment`）：
  - 拉取评价：`platformWorkId` 传地点资源名（账号的 platformUid，形如 `accounts/xxx/locations/yyy`），结果中内容以 `[N★]` 开头标注星级，已有回复以子评论形式返回。
  - 回复评价：`parentCommentId` 传评价 ID（`accounts/.../reviews/...`），重复提交会覆盖原回复；可先让 AI 起草再确认提交。
  - 删除：只能删除商家自己的回复（ID 以 `/reply` 结尾），顾客评价不能删除。

只支持操作你自己管理的地点：发布、删除、回复都会校验资源是否属于当前绑定地点。
