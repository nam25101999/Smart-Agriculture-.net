#!/usr/bin/env sh
# Triển khai một phiên bản API đã build sẵn (do GitHub Actions gọi qua SSH, hoặc chạy tay).
#   ./deploy/deploy.sh ghcr.io/<owner>/<repo>:<commit-sha>
# Các bước: sao lưu → kéo image → khởi động lại API → kiểm tra /health/ready → tự quay lại bản cũ nếu lỗi.
set -eu
cd "$(dirname "$0")/.."

NEW_IMAGE=${1:?Cách dùng: deploy.sh <image>}
COMPOSE="docker compose -f docker-compose.prod.yml"
# shellcheck disable=SC1091
. ./.env
OLD_IMAGE=${API_IMAGE:-}

set_image() {
  if grep -q '^API_IMAGE=' .env; then
    sed -i "s|^API_IMAGE=.*|API_IMAGE=$1|" .env
  else
    printf '\nAPI_IMAGE=%s\n' "$1" >> .env
  fi
}

wait_healthy() {
  i=0
  while [ "$i" -lt 30 ]; do
    if curl -fsS -m 5 "https://${DOMAIN}/health/ready" >/dev/null 2>&1; then return 0; fi
    i=$((i + 1)); sleep 4
  done
  return 1
}

echo "==> Sao lưu trước khi cập nhật (migration CSDL không tự quay lui được)"
if $COMPOSE ps --status running --services 2>/dev/null | grep -qx db; then
  ./deploy/backup-db.sh
else
  echo "    Bỏ qua: CSDL chưa chạy (lần triển khai đầu tiên)"
fi

echo "==> Kéo image $NEW_IMAGE"
set_image "$NEW_IMAGE"
$COMPOSE pull api

echo "==> Khởi động lại"
$COMPOSE up -d --no-build --remove-orphans

echo "==> Kiểm tra https://${DOMAIN}/health/ready"
if wait_healthy; then
  docker image prune -f >/dev/null
  echo "Triển khai thành công: $NEW_IMAGE"
  exit 0
fi

echo "!! API không khỏe sau khi cập nhật" >&2
$COMPOSE logs --tail 80 api >&2 || true
if [ -n "$OLD_IMAGE" ]; then
  echo "==> Quay lại bản cũ $OLD_IMAGE" >&2
  set_image "$OLD_IMAGE"
  $COMPOSE up -d --no-build api
  if wait_healthy; then
    echo "Đã quay lại bản cũ. Nếu lỗi do migration CSDL, khôi phục từ bản sao lưu vừa tạo (xem docs/DEPLOYMENT.md)." >&2
  else
    echo "Bản cũ cũng không khỏe – cần xử lý tay." >&2
  fi
fi
exit 1
