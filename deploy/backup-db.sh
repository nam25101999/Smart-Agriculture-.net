#!/usr/bin/env sh
# Sao lưu CSDL (chạy trên máy chủ, cùng thư mục docker-compose.prod.yml).
# Gợi ý cron hằng ngày 2h sáng:  0 2 * * * cd /opt/smartfarm && ./deploy/backup-db.sh >> backups/backup.log 2>&1
set -eu
. ./.env
STAMP=$(date +%Y%m%d-%H%M%S)
docker compose -f docker-compose.prod.yml exec -T db /opt/mssql-tools18/bin/sqlcmd \
  -S localhost -U sa -P "$DB_PASSWORD" -C -b \
  -Q "BACKUP DATABASE [ProjectFarmDb] TO DISK = N'/backups/ProjectFarmDb-$STAMP.bak' WITH COMPRESSION, CHECKSUM, INIT"
# Giữ 14 bản gần nhất
ls -1t backups/ProjectFarmDb-*.bak 2>/dev/null | tail -n +15 | xargs -r rm -f
echo "Backup OK: ProjectFarmDb-$STAMP.bak"
