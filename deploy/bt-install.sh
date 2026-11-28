#!/usr/bin/env bash
# AiToEarn 服务器一键部署（宝塔 / 任意装了 Docker 的 Linux）
# 用法：curl -fsSL https://raw.githubusercontent.com/tst609370-create/AiToEarn/main/deploy/bt-install.sh | bash
# 可选环境变量：
#   PUBLIC_URL  站点对外地址，如 https://ate.example.com（默认 http://<公网IP>:8080）
#   S3_URL      浏览器上传文件用的地址（默认 http://<公网IP>:9000）
#   INSTALL_DIR 安装目录（默认 /www/wwwroot/aitoearn）
#   REPO        仓库地址（默认 https://github.com/tst609370-create/AiToEarn.git）
#   BIND        主站监听地址，域名+反代时设 127.0.0.1（默认 0.0.0.0）
set -euo pipefail

REPO=${REPO:-https://github.com/tst609370-create/AiToEarn.git}
INSTALL_DIR=${INSTALL_DIR:-/www/wwwroot/aitoearn}
BIND=${BIND:-0.0.0.0}

say() { printf '\033[32m[aitoearn]\033[0m %s\n' "$*"; }
die() { printf '\033[31m[aitoearn] %s\033[0m\n' "$*" >&2; exit 1; }

command -v docker >/dev/null || die "未检测到 Docker，请先在宝塔「Docker」里安装。"
docker compose version >/dev/null 2>&1 || die "未检测到 docker compose v2，请升级 Docker。"
CV=$(docker compose version --short | sed 's/^v//')
[ "$(printf '%s\n2.24.4\n' "$CV" | sort -V | head -1)" = 2.24.4 ] || die "docker compose 版本 $CV 过低，需 >= 2.24.4"
command -v git >/dev/null || { (apt-get install -y git || yum install -y git) >/dev/null 2>&1 || die "请先安装 git"; }
command -v openssl >/dev/null || die "缺少 openssl"

if [ -z "${PUBLIC_URL:-}" ] || [ -z "${S3_URL:-}" ]; then
  IP=$(curl -fsS4 --max-time 5 https://api.ipify.org 2>/dev/null || hostname -I | awk '{print $1}')
fi
PUBLIC_URL=${PUBLIC_URL:-http://$IP:8080}; PUBLIC_URL=${PUBLIC_URL%/}
S3_URL=${S3_URL:-http://$IP:9000}; S3_URL=${S3_URL%/}

if [ -d "$INSTALL_DIR/.git" ]; then
  say "更新代码：$INSTALL_DIR"; git -C "$INSTALL_DIR" pull --ff-only || say "git pull 失败，沿用现有代码"
else
  say "克隆 $REPO -> $INSTALL_DIR"; git clone --depth 1 "$REPO" "$INSTALL_DIR"
fi
cd "$INSTALL_DIR"

# 密钥只生成一次，重复执行脚本不会更换
if [ ! -f .env ]; then
  say "生成随机密钥 -> $INSTALL_DIR/.env"
  cat > .env <<ENV
JWT_SECRET=$(openssl rand -hex 32)
INTERNAL_TOKEN=$(openssl rand -hex 32)
S3_ACCESS_KEY=$(openssl rand -hex 10)
S3_SECRET_KEY=$(openssl rand -hex 24)
ENV
  chmod 600 .env
fi
set -a; . ./.env; set +a

say "写入后端配置（auth 密钥、内部 token、存储密钥、对外地址）"
export PUBLIC_URL S3_URL
for f in project/aitoearn-backend/apps/aitoearn-server/config/config.yaml project/aitoearn-backend/apps/aitoearn-ai/config/config.yaml; do
  python3 - "$f" <<'PY'
import os, re, sys
p = sys.argv[1]; s = open(p).read(); e = os.environ
pub, s3 = e['PUBLIC_URL'], e['S3_URL']
s = re.sub(r"(\nauth:\n  secret: )'[^'\n]*'", lambda m: f"{m.group(1)}'{e['JWT_SECRET']}'", s, 1)
s = re.sub(r"(\n  internalToken: )'[^'\n]*'", lambda m: f"{m.group(1)}'{e['INTERNAL_TOKEN']}'", s, 1)
s = re.sub(r"(\naiClient:\n  baseUrl: [^\n]*\n  token: )'[^'\n]*'", lambda m: f"{m.group(1)}'{e['INTERNAL_TOKEN']}'", s, 1)
s = s.replace('accessKeyId: rustfsadmin', 'accessKeyId: ' + e['S3_ACCESS_KEY'])
s = s.replace('secretAccessKey: rustfsadmin', 'secretAccessKey: ' + e['S3_SECRET_KEY'])
s = s.replace('http://localhost:8080', pub).replace('https://localhost', pub).replace('http://localhost:9000', s3)
host = re.sub(r'^https?://', '', pub).split('/')[0].split(':')[0]
s = re.sub(r"(\nappDomain: )[^\n]*", lambda m: m.group(1) + host, s, 1)
open(p, 'w').write(s)
PY
done

# 机器不支持 IPv6 时去掉 nginx 的 [::] 监听，否则 nginx 起不来
cp nginx/nginx.conf nginx/nginx.server.conf
[ -e /proc/net/if_inet6 ] || sed -i '/listen \[::\]/d' nginx/nginx.server.conf
# 允许自己的域名跨域
ORIGIN_HOST=$(printf '%s' "$PUBLIC_URL" | sed -E 's#^https?://##; s#[:/].*##; s#\.#\\\\.#g')
sed -i "s#\"~^https?://localhost(:\[0-9\]+)?\$\" \$http_origin;#&\n        \"~^https?://${ORIGIN_HOST}(:[0-9]+)?\$\" \$http_origin;#" nginx/nginx.server.conf

say "生成 docker-compose.override.yml（数据库/缓存不暴露公网，使用随机存储密钥）"
cat > docker-compose.override.yml <<YML
services:
  mongodb:
    ports: !reset []
  redis:
    ports: !reset []
  rustfs:
    ports: !reset []
    environment:
      RUSTFS_ACCESS_KEY: \${S3_ACCESS_KEY}
      RUSTFS_SECRET_KEY: \${S3_SECRET_KEY}
  rustfs-init:
    environment:
      AWS_ACCESS_KEY_ID: \${S3_ACCESS_KEY}
      AWS_SECRET_ACCESS_KEY: \${S3_SECRET_KEY}
  aitoearn-ai:
    pull_policy: missing
  aitoearn-server:
    pull_policy: missing
  aitoearn-web:
    pull_policy: missing
  nginx:
    ports: !override
      - "${BIND}:8080:80"
      - "0.0.0.0:9000:9000"
    volumes: !override
      - ./nginx/nginx.server.conf:/etc/nginx/nginx.conf:ro
YML

say "拉取镜像（首次约 5GB，视网络 3~20 分钟）"
for i in 1 2 3; do docker compose pull && break || { say "拉取失败，第 $i 次重试"; sleep 10; }; done
say "启动服务"
docker compose up -d --remove-orphans

say "等待健康检查（最多 5 分钟）"
for i in $(seq 1 60); do
  code=$(curl -s -o /dev/null -w '%{http_code}' --noproxy '*' http://127.0.0.1:8080/api/health || true)
  [ "$code" = 200 ] && break; sleep 5
done
docker compose ps --format 'table {{.Name}}\t{{.Status}}'
[ "${code:-}" = 200 ] || die "服务未就绪，查看日志：cd $INSTALL_DIR && docker compose logs --tail 50 aitoearn-server"
say "部署完成：$PUBLIC_URL"
say "⚠ 自托管版打开即为管理员（自动登录），务必在宝塔给站点加「访问限制/密码访问」或只允许你的 IP。"
