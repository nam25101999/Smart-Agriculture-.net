#!/usr/bin/env sh
# Sao lưu CSDL + file tải lên (ảnh, tài liệu). Chạy trên máy chủ, cùng thư mục docker-compose.prod.yml.
# Gợi ý cron hằng ngày 2h sáng:  0 2 * * * cd /opt/smartfarm && ./deploy/backup-db.sh >> backups/backup.log 2>&1
#
# Tùy chọn trong .env:
#   BACKUP_KEEP=14                 số bản giữ lại trên máy chủ
#   BACKUP_REMOTE=b2:smartfarm     đích rclone để chép bản sao lưu ra ngoài máy chủ (để trống = không chép)
#   ALERT_TELEGRAM_CHAT_ID=...     chat nhận cảnh báo khi sao lưu thất bại (dùng TELEGRAM_BOT_TOKEN)
set -eu
cd "$(dirname "$0")/.."
# shellcheck disable=SC1091
. ./.env

COMPOSE="docker compose -f docker-compose.prod.yml"
STAMP=$(date +%Y%m%d-%H%M%S)
KEEP=${BACKUP_KEEP:-14}
mkdir -p backups

notify_failure() {
  if [ -n "${TELEGRAM_BOT_TOKEN:-}" ] && [ -n "${ALERT_TELEGRAM_CHAT_ID:-}" ]; then
    curl -fsS -m 10 "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage" \
      --data-urlencode "chat_id=${ALERT_TELEGRAM_CHAT_ID}" \
      --data-urlencode "text=⚠️ Smart Farm: sao lưu ${STAMP} THẤT BẠI trên $(hostname)" >/dev/null || true
  fi
}
on_exit() {
  code=$?
  if [ "$code" -ne 0 ]; then notify_failure; fi
}
trap on_exit EXIT

# 1. CSDL (file .bak nằm trong ./backups nhờ volume của container db)
$COMPOSE exec -T db /opt/mssql-tools18/bin/sqlcmd \
  -S localhost -U sa -P "$DB_PASSWORD" -C -b \
  -Q "BACKUP DATABASE [ProjectFarmDb] TO DISK = N'/backups/ProjectFarmDb-$STAMP.bak' WITH COMPRESSION, CHECKSUM, INIT"

# 2. File tải lên (volume uploads-data trong container api)
$COMPOSE exec -T api tar -czf - -C /app/uploads . > "backups/uploads-$STAMP.tar.gz"
gzip -t "backups/uploads-$STAMP.tar.gz"

# 3. Chỉ giữ KEEP bản gần nhất mỗi loại
for pattern in 'ProjectFarmDb-*.bak' 'uploads-*.tar.gz'; do
  # shellcheck disable=SC2012,SC2086
  ls -1t backups/$pattern 2>/dev/null | tail -n +"$((KEEP + 1))" | xargs -r rm -f
done

# 4. Chép ra ngoài máy chủ (khuyến nghị: mất VPS thì vẫn còn bản sao lưu)
if [ -n "${BACKUP_REMOTE:-}" ]; then
  rclone copy backups "$BACKUP_REMOTE" --include "*-$STAMP.*"
  echo "Đã chép lên $BACKUP_REMOTE"
fi

echo "Backup OK: ProjectFarmDb-$STAMP.bak, uploads-$STAMP.tar.gz"
