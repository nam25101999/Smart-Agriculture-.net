# Hướng dẫn triển khai Smart Farm API

Có 2 cách, chọn 1:

- **A. Docker trên máy chủ Linux** (khuyến nghị): HTTPS tự động, sao lưu bằng script.
- **B. Windows Server / IIS**: dùng khi hạ tầng sẵn có là Windows và SQL Server.

---

## A. Docker (Linux VPS)

**Yêu cầu:** VPS tối thiểu 2 vCPU / 4 GB RAM (SQL Server cần ≥ 2 GB), Docker + Docker Compose, tên miền trỏ về IP máy chủ, mở cổng 80 và 443.

```bash
git clone <repo> /opt/smartfarm && cd /opt/smartfarm
cp .env.example .env
nano .env                       # điền DOMAIN, DB_PASSWORD, JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD, SMTP..., TELEGRAM...
docker compose -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.prod.yml logs -f api    # theo dõi lần chạy đầu (migrate + tạo Admin)
```

Kiểm tra: `https://<DOMAIN>/health` trả về `Healthy`.

**Sao lưu hằng ngày** (CSDL + ảnh / tài liệu tải lên):
```bash
chmod +x deploy/*.sh
crontab -e
# 0 2 * * * cd /opt/smartfarm && ./deploy/backup-db.sh >> backups/backup.log 2>&1
```
Mỗi lần chạy tạo `backups/ProjectFarmDb-<thời gian>.bak` và `backups/uploads-<thời gian>.tar.gz`, giữ `BACKUP_KEEP` bản (mặc định 14).

**Chép bản sao lưu ra ngoài máy chủ** (rất nên làm – mất VPS là mất luôn bản sao lưu nằm trên đó):
```bash
sudo apt install rclone
rclone config                 # tạo remote, ví dụ "b2" (Backblaze), "gdrive" (Google Drive), "s3"...
# rồi trong .env:  BACKUP_REMOTE=b2:smartfarm-backup
```
Đặt `ALERT_TELEGRAM_CHAT_ID` (cùng `TELEGRAM_BOT_TOKEN`) để nhận tin nhắn khi sao lưu thất bại.

**Khôi phục:**
```bash
docker compose -f docker-compose.prod.yml stop api
# CSDL
docker compose -f docker-compose.prod.yml exec db /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P "$DB_PASSWORD" -C \
  -Q "RESTORE DATABASE [ProjectFarmDb] FROM DISK = N'/backups/<file>.bak' WITH REPLACE"
# Ảnh / tài liệu
docker compose -f docker-compose.prod.yml run --rm --no-deps -T --entrypoint sh api \
  -c "rm -rf /app/uploads/* && tar -xzf - -C /app/uploads" < backups/uploads-<thời gian>.tar.gz
docker compose -f docker-compose.prod.yml start api
```
Nên **thử khôi phục 1 lần** trên máy khác để chắc chắn bản sao lưu dùng được.

**Cập nhật phiên bản (thủ công):**
```bash
git pull && ./deploy/backup-db.sh && docker compose -f docker-compose.prod.yml up -d --build api
```
Migration CSDL tự chạy khi API khởi động và **không tự quay lui**, vì vậy luôn sao lưu trước khi cập nhật.

### Triển khai tự động (CI/CD qua GitHub Actions)

Mỗi lần gộp code vào `main`, workflow `.github/workflows/ci.yml` sẽ:

1. Build, chạy test, kiểm tra migration, kiểm tra package NuGet có lỗ hổng, kiểm tra script.
2. Build Docker image, quét lỗ hổng bằng Trivy, đẩy lên `ghcr.io/<owner>/<repo>:<commit>` (tên repo được chuẩn hóa, vd. `ghcr.io/nam25101999/smart-agriculture-net`).
3. SSH vào máy chủ chạy `deploy/deploy.sh`: **sao lưu → kéo image mới → khởi động lại → kiểm tra `/health/ready` → tự quay lại bản cũ nếu lỗi**.

Thiết lập một lần:

1. **Trên máy chủ** – làm xong phần cài đặt ở trên (có `/opt/smartfarm/.env`), rồi tạo user và khóa SSH riêng cho việc triển khai:
   ```bash
   sudo adduser --disabled-password deploy && sudo usermod -aG docker deploy
   sudo chown -R deploy /opt/smartfarm
   sudo -u deploy ssh-keygen -t ed25519 -N "" -f /home/deploy/.ssh/id_github
   sudo -u deploy sh -c 'cat ~/.ssh/id_github.pub >> ~/.ssh/authorized_keys'
   sudo cat /home/deploy/.ssh/id_github        # nội dung khóa riêng → secret DEPLOY_SSH_KEY
   ```
2. **Cho máy chủ kéo được image** (image GHCR mặc định là riêng tư): tạo GitHub Personal Access Token (classic) chỉ có quyền `read:packages`, rồi:
   ```bash
   sudo -u deploy docker login ghcr.io -u <github-username>     # dán token làm mật khẩu
   ```
3. **Trên GitHub** → Settings → Environments → tạo `production` (có thể bật *Required reviewers* để duyệt tay trước mỗi lần triển khai) → thêm secrets:

   | Secret | Giá trị |
   |---|---|
   | `DEPLOY_HOST` | IP hoặc tên miền máy chủ |
   | `DEPLOY_USER` | `deploy` |
   | `DEPLOY_SSH_KEY` | khóa riêng ở bước 1 |
   | `DEPLOY_KNOWN_HOSTS` | kết quả `ssh-keyscan -H <DEPLOY_HOST>` (chạy từ máy của bạn) |
   | `DEPLOY_PATH` | (tùy chọn) mặc định `/opt/smartfarm` |
   | `DEPLOY_PORT` | (tùy chọn) mặc định `22` |

Chưa khai báo `DEPLOY_HOST` thì bước triển khai tự bỏ qua (CI vẫn chạy). Có thể triển khai tay một bản bất kỳ: `./deploy/deploy.sh ghcr.io/<owner>/<repo>:<commit>`.

**Dependabot** (`.github/dependabot.yml`) mở pull request hằng tuần khi thư viện NuGet, Docker image hoặc GitHub Actions có bản mới / bản vá bảo mật.

**Kết nối mạng ra ngoài cần mở** từ máy chủ: `api.open-meteo.com` (dự báo thời tiết), `ghcr.io` (kéo image), máy chủ SMTP, `api.telegram.org`.

---

## B. Windows Server + IIS

1. Cài **ASP.NET Core 10 Hosting Bundle** và **SQL Server** (Express đủ dùng cho 1 nông trại vừa và nhỏ; giới hạn 10 GB dữ liệu).
2. Build bản phát hành trên máy phát triển:
   ```powershell
   cd frontend; npm ci; npm run build; cd ..
   dotnet publish src\SmartFarm.Api\SmartFarm.Api.csproj -c Release -o C:\publish\smartfarm
   ```
3. Chép thư mục sang máy chủ, tạo Website trong IIS trỏ tới thư mục đó.
4. Application Pool: **.NET CLR = No Managed Code**.
   - **Start Mode = AlwaysRunning** và **Idle Time-out = 0**: bắt buộc, nếu không lịch tưới và giám sát thiết bị sẽ dừng khi IIS cho pool "ngủ".
   - Bật **Preload Enabled** cho Website.
5. Bật tính năng **WebSocket Protocol** của IIS (cho SignalR).
6. Đặt biến môi trường. Có 2 cách:
   - Trong `web.config` (thẻ `<environmentVariables>` của `aspNetCore`).
   - Trên Application Pool qua `appcmd`.

   | Biến | Ví dụ |
   |---|---|
   | `ASPNETCORE_ENVIRONMENT` | `Production` |
   | `ConnectionStrings__DefaultConnection` | `Server=localhost\SQLEXPRESS;Database=ProjectFarmDb;Trusted_Connection=True;TrustServerCertificate=True;` |
   | `JwtSettings__Secret` | chuỗi ngẫu nhiên ≥ 32 ký tự |
   | `Bootstrap__AdminEmail` / `Bootstrap__AdminPassword` | tài khoản Admin đầu tiên |
   | `Smtp__Host`, `Smtp__UserName`, `Smtp__Password`, `Smtp__From` | máy chủ email |
   | `Google__ClientIds__0..2` | Google OAuth Client ID loại Web / Android / iOS |
   | `Telegram__BotToken` | token bot Telegram |
   | `Https__Redirect` | `true` |
   | `Uploads__RootPath` | `D:\SmartFarmData\uploads` – **đặt ngoài thư mục publish** để chép bản mới không làm mất ảnh / tài liệu; cấp quyền ghi cho `IIS APPPOOL\<tên pool>` |
   | `Traceability__PublicBaseUrl` | `https://nongtrai.vn` – tên miền trong mã QR |

   Với `Trusted_Connection=True`, cấp quyền `db_owner` trên CSDL cho tài khoản `IIS APPPOOL\<tên pool>`.
7. Gắn chứng chỉ HTTPS cho Website (win-acme để lấy Let's Encrypt miễn phí).
8. Sao lưu: tạo SQL Agent Job hoặc Task Scheduler chạy `BACKUP DATABASE` hằng ngày, **và** nén / chép thư mục `Uploads__RootPath` (ảnh, tài liệu) ra nơi khác.

---

## Danh sách kiểm tra trước khi đưa vào sử dụng

- [ ] `JWT_SECRET` ngẫu nhiên, không dùng giá trị mẫu.
- [ ] Đăng nhập Admin đầu tiên, **đổi mật khẩu**, rồi xóa `ADMIN_PASSWORD` khỏi `.env`.
- [ ] Tạo tài khoản Manager / Farmer qua `POST /api/users`, hoặc cho người dùng tự đăng ký.
- [ ] Cấu hình SMTP và/hoặc Telegram, rồi gọi `POST /api/auth/me/notifications/test` để kiểm tra.
- [ ] Nhập danh mục cây trồng và ngưỡng tối ưu (`/api/crops`).
- [ ] Tạo nông trại, khu vực, thiết bị. Lưu **API key** của từng thiết bị và nạp vào firmware ([firmware/](../firmware/esp32_smartfarm/esp32_smartfarm.ino)).
- [ ] Tạo vụ mùa ở trạng thái `Growing` để hệ thống so ngưỡng và sinh cảnh báo.
- [ ] Tạo luật tự động và lịch tưới. Thử `POST /api/zones/{id}/irrigate` với 1 phút để kiểm tra relay.
- [ ] Kiểm tra `SmartFarm:TimeZoneId` đúng múi giờ nông trại.
- [ ] Bật sao lưu hằng ngày và **thử khôi phục 1 lần**.
- [ ] Giám sát `/health/ready` bằng UptimeRobot hoặc công cụ tương đương.
- [ ] Khai báo tọa độ nông trại để dùng dự báo thời tiết; kiểm tra `GET /api/farms/{id}/weather`.
- [ ] Quét thử một mã QR truy xuất bằng điện thoại, đảm bảo mở đúng tên miền (`PUBLIC_BASE_URL`).
- [ ] Bật chép bản sao lưu ra ngoài (`BACKUP_REMOTE`) và cảnh báo sao lưu thất bại (`ALERT_TELEGRAM_CHAT_ID`).
- [ ] Swagger tắt ở production (`SWAGGER_ENABLED=false`), trừ khi cần cho đội phát triển.

## Giới hạn cần biết

- **Chạy 1 instance API.** Bộ lập lịch tưới và giám sát thiết bị chạy trong tiến trình API. Nếu chạy nhiều instance (cân bằng tải), chỉ để `SmartFarm__EnableBackgroundJobs=true` ở **một** instance, nếu không lịch tưới sẽ bị chạy trùng. SignalR nhiều instance cần thêm Redis backplane.
- **Báo cáo PDF dùng QuestPDF (giấy phép Community)**: miễn phí cho cá nhân và doanh nghiệp doanh thu < 1 triệu USD/năm; lớn hơn cần mua giấy phép.
- **Sao lưu là trách nhiệm của bạn.** Dữ liệu cảm biến cũ hơn `SensorDataRetentionDays` (mặc định 365 ngày) sẽ tự xóa.
- **Firmware mẫu tắt toàn bộ relay** khi mất kết nối server 5 phút. Nên có thêm phao/công tắc cơ khí bảo vệ máy bơm.
