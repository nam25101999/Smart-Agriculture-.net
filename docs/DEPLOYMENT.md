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

**Sao lưu hằng ngày:**
```bash
chmod +x deploy/backup-db.sh
crontab -e
# 0 2 * * * cd /opt/smartfarm && ./deploy/backup-db.sh >> backups/backup.log 2>&1
```
Hãy chép thư mục `backups/` sang nơi khác (S3, Google Drive, NAS...) định kỳ.

**Khôi phục:**
```bash
docker compose -f docker-compose.prod.yml stop api
docker compose -f docker-compose.prod.yml exec db /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P "$DB_PASSWORD" -C \
  -Q "RESTORE DATABASE [ProjectFarmDb] FROM DISK = N'/backups/<file>.bak' WITH REPLACE"
docker compose -f docker-compose.prod.yml start api
```

**Cập nhật phiên bản:**
```bash
git pull && docker compose -f docker-compose.prod.yml up -d --build api
```
Migration CSDL tự chạy khi API khởi động. Nên sao lưu trước khi cập nhật.

---

## B. Windows Server + IIS

1. Cài **ASP.NET Core 10 Hosting Bundle** và **SQL Server** (Express đủ dùng cho 1 nông trại vừa và nhỏ; giới hạn 10 GB dữ liệu).
2. Build bản phát hành trên máy phát triển:
   ```powershell
   dotnet publish Project.Farm.net.csproj -c Release -o C:\publish\smartfarm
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
   | `Telegram__BotToken` | token bot Telegram |
   | `Https__Redirect` | `true` |

   Với `Trusted_Connection=True`, cấp quyền `db_owner` trên CSDL cho tài khoản `IIS APPPOOL\<tên pool>`.
7. Gắn chứng chỉ HTTPS cho Website (win-acme để lấy Let's Encrypt miễn phí).
8. Sao lưu: tạo SQL Agent Job hoặc Task Scheduler chạy `BACKUP DATABASE` hằng ngày.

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
- [ ] Swagger tắt ở production (`SWAGGER_ENABLED=false`), trừ khi cần cho đội phát triển.

## Giới hạn cần biết

- **Chạy 1 instance API.** Bộ lập lịch tưới và giám sát thiết bị chạy trong tiến trình API. Nếu chạy nhiều instance (cân bằng tải), chỉ để `SmartFarm__EnableBackgroundJobs=true` ở **một** instance, nếu không lịch tưới sẽ bị chạy trùng. SignalR nhiều instance cần thêm Redis backplane.
- **Sao lưu là trách nhiệm của bạn.** Dữ liệu cảm biến cũ hơn `SensorDataRetentionDays` (mặc định 365 ngày) sẽ tự xóa.
- **Firmware mẫu tắt toàn bộ relay** khi mất kết nối server 5 phút. Nên có thêm phao/công tắc cơ khí bảo vệ máy bơm.
