# Smart Farm API – Backend nông nghiệp thông minh

ASP.NET Core (.NET 10) + EF Core + SQL Server. Quản lý nông trại, thiết bị IoT, cảnh báo môi trường, tự động hóa tưới tiêu, vụ mùa, thu hoạch và báo cáo; có realtime qua SignalR.

## Tính năng

| Nhóm | Mô tả |
|---|---|
| Xác thực | JWT + refresh token xoay vòng (phát hiện token bị dùng lại), mật khẩu mạnh, tạm khóa khi sai 5 lần, quên/đặt lại mật khẩu qua email, Admin đầu tiên tạo từ biến môi trường |
| Phân quyền | `Admin`, `Manager` thấy toàn bộ; `Farmer` chỉ thấy nông trại của mình (dữ liệu ngoài phạm vi trả 404). Mọi endpoint mặc định yêu cầu đăng nhập |
| Nông trại | Farm → Zone (kiểm tra tổng diện tích) → Device → Actuator |
| Cây trồng / vụ mùa | Ngưỡng tối ưu nhiệt độ, độ ẩm, độ ẩm đất, pH; vòng đời vụ `Planned → Growing → Harvesting → Completed/Failed`; tối đa 1 vụ đang hoạt động mỗi khu vực; tự sinh mã vụ & ngày thu hoạch dự kiến |
| Thu hoạch & canh tác | Ghi nhận thu hoạch (tự cộng sản lượng), nhật ký bón phân/phun thuốc kèm chi phí → báo cáo doanh thu, chi phí, lợi nhuận |
| Cổng IoT | Thiết bị gửi dữ liệu bằng `X-Device-Code` + `X-Device-Key` (khóa băm SHA-256, chỉ hiện 1 lần khi tạo) |
| Pipeline cảm biến | Lưu số đo → thiết bị Online → so ngưỡng cây đang trồng → cảnh báo Warning/Critical (chống trùng lặp) → chạy luật tự động → đẩy realtime |
| Tự động hóa | Luật `NẾU chỉ số <op> ngưỡng THÌ bật/tắt thiết bị [N phút]`, có thời gian chờ (cooldown) |
| Tưới tiêu | Lịch tưới theo ngày trong tuần (giờ Việt Nam), bỏ qua nếu đất đủ ẩm, tưới tay theo khu vực, tự tắt khi hết giờ, nhật ký tưới |
| Giám sát | Thiết bị mất heartbeat → Offline + cảnh báo Critical; tự đóng cảnh báo khi kết nối lại; dọn dữ liệu cảm biến cũ |
| Thông báo | Cảnh báo gửi qua **email** và **Telegram** theo tùy chọn từng người (mức độ tối thiểu); Critical gửi thêm Admin/Manager; có API gửi thử |
| Báo cáo | Dashboard tổng quan, điều kiện từng khu vực so với ngưỡng, thống kê cảm biến theo giờ/ngày, báo cáo thu hoạch theo cây/tháng, **xuất CSV** (Excel) |
| Vận hành | Swagger, ProblemDetails, `/health/live` + `/health/ready`, log JSON, chạy sau reverse proxy, security headers, Docker + Caddy HTTPS, script sao lưu, CI GitHub Actions |
| Phần cứng | Firmware ESP32 mẫu (DHT22 + độ ẩm đất + 4 relay, tự tắt relay khi mất kết nối) |

## Triển khai thực tế

Xem **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)**: Docker + HTTPS hoặc Windows/IIS, sao lưu, danh sách kiểm tra trước khi đưa vào sử dụng.

## Chạy nhanh (phát triển)

### Local (SQL Server Express)
```powershell
dotnet run --project Project.Farm.net.csproj
```
- Swagger: http://localhost:5153/swagger
- Lần chạy đầu tự `Migrate` và (môi trường Development) tạo dữ liệu mẫu.

### Docker
```powershell
docker compose up --build
```
API: http://localhost:8080/swagger

### Test
```powershell
dotnet test Projectdotnet.slnx
```

## Tài khoản & thiết bị mẫu (chỉ Development)

| Email | Mật khẩu | Vai trò |
|---|---|---|
| admin@farmproject.vn | Admin@123 | Admin |
| manager@farmproject.vn | Manager@123 | Manager |
| binh.farmer@farmproject.vn | Farmer@123 | Farmer (Nông trại Xanh Bình) |
| khoa.farmer@farmproject.vn | Farmer@123 | Farmer (Nông trại Minh Khoa) |

Khóa API thiết bị mẫu: `devkey-{DeviceCode}`, ví dụ `DEV-A1-001` / `devkey-DEV-A1-001`. Xem thêm [Projectdotnet.http](Projectdotnet.http).

## Tích hợp phần cứng (ESP32 / Raspberry Pi)

Firmware mẫu: [firmware/esp32_smartfarm/esp32_smartfarm.ino](firmware/esp32_smartfarm/esp32_smartfarm.ino).

```http
POST /api/device-gateway/telemetry
X-Device-Code: DEV-A1-001
X-Device-Key: <api key>
Content-Type: application/json

{ "temperature": 28.4, "humidity": 71, "soilMoisture": 48, "soilPh": 6.4, "lightLux": 32000, "co2Ppm": 450 }
```
Phản hồi trả về số cảnh báo đã tạo, số luật đã kích hoạt và `commands` (trạng thái mong muốn của từng relay theo `channelPin`).

- `POST /api/device-gateway/heartbeat` – báo còn sống (nên gọi mỗi 1–5 phút)
- `GET /api/device-gateway/commands` – bộ điều khiển hỏi trạng thái bật/tắt các relay

## Realtime (SignalR)

Kết nối `/hubs/farm?access_token=<JWT>`. Sự kiện: `sensorData`, `alertCreated`, `actuatorChanged`, `deviceStatusChanged`, `irrigationStarted`. Farmer chỉ nhận sự kiện của nông trại mình.

## Cấu hình (`appsettings.json` → mục `SmartFarm`)

| Khóa | Mặc định | Ý nghĩa |
|---|---|---|
| `TimeZoneId` | Asia/Ho_Chi_Minh | Múi giờ chạy lịch tưới |
| `DeviceOfflineAfterMinutes` | 10 | Mất heartbeat bao lâu thì Offline |
| `AlertDeduplicationMinutes` | 60 | Không lặp lại cùng loại cảnh báo trong khoảng này |
| `SensorDataRetentionDays` | 365 | Xóa số đo cũ (0 = giữ mãi) |
| `SchedulerIntervalSeconds` | 30 | Chu kỳ quét lịch tưới / tự tắt |
| `RefreshTokenDays` | 14 | Hạn refresh token |
| `EnableBackgroundJobs` | true | Bật bộ lập lịch & giám sát thiết bị |
| `SeedDemoData` | false (true ở Development) | Tạo dữ liệu mẫu |

Các mục khác: `Bootstrap` (Admin đầu tiên), `Security` (khóa tài khoản, link đặt lại mật khẩu), `Smtp`, `Telegram`, `RateLimit`, `ReverseProxy`, `Cors`, `Logging:Json`.

## Nhận cảnh báo qua Telegram

1. Admin tạo bot qua @BotFather và đặt `Telegram__BotToken`.
2. Người dùng nhắn `/start` cho bot, lấy Chat ID (ví dụ qua @userinfobot).
3. Gọi `PUT /api/auth/me/notifications` với `{ "telegramChatId": "123456", "notifyMinSeverity": "Warning" }`.
4. Gọi `POST /api/auth/me/notifications/test` để kiểm tra.

Production: bắt buộc đặt biến môi trường `JwtSettings__Secret` (≥ 32 byte) và `ConnectionStrings__DefaultConnection`.

## Tải file lên (ảnh + tài liệu)

Một API dùng chung cho ảnh và tài liệu, gắn vào nông trại, khu vực, giống cây, vụ mùa, nhật ký canh tác, thu hoạch hoặc người dùng (`ownerType`: `Farm`, `Zone`, `Crop`, `PlantingSeason`, `FarmActivity`, `HarvestRecord`, `User`).

```
POST   /api/files                 (multipart/form-data: ownerType, ownerId, file, caption)
GET    /api/files?ownerType=Farm&ownerId=1&kind=Image   (kind: Image | Document, bỏ trống = tất cả)
GET    /api/files/{id}
GET    /api/files/{id}/download   (tải về với tên file gốc, cần đăng nhập)
PATCH  /api/files/{id}            { "caption": "..." }
DELETE /api/files/{id}
```

| Nhóm (`kind`) | Định dạng | Dung lượng tối đa |
|---|---|---|
| `Image` | JPEG, PNG, GIF, WEBP | 5 MB |
| `Document` | PDF, DOCX, XLSX, CSV, TXT, ZIP | 20 MB |

- Loại file được kiểm tra theo **nội dung** (không tin đuôi file hay Content-Type). HTML, SVG, file thực thi, `.doc`/`.xls` cũ đều bị từ chối.
- Giới hạn chỉnh ở mục `Uploads` trong `appsettings.json` (`MaxImageSizeMB`, `MaxDocumentSizeMB`, `MaxFilesPerOwner` = 50).
- Quyền với file giống quyền với đối tượng chứa file (Farmer chỉ thao tác trên nông trại của mình; file của giống cây chỉ Admin/Manager được sửa).
- `url` dạng `/uploads/2026/12/<ngẫu-nhiên>.jpg` mở được không cần token: ảnh hiển thị trực tiếp trong `<img>`, tài liệu luôn được tải về. Tên ngẫu nhiên nên không đoán được, nhưng ai có link đều mở được. `downloadUrl` thì bắt buộc đăng nhập và giữ tên file gốc.
- File lưu ở thư mục `uploads/` (Docker: volume `uploads-data`). Xóa đối tượng sẽ tự xóa file kèm theo.

## Cấu trúc

```
Controllers/     REST API (Auth, Users, Farms, Zones, Crops, PlantingSeasons, HarvestRecords,
                 FarmActivities, IotDevices, Actuators, AutomationRules, IrrigationSchedules,
                 SensorData, Alerts, Dashboard, DeviceGateway)
Services/        Nghiệp vụ + engine: SensorProcessingService, ThresholdEvaluator, IrrigationEngine,
                 ActuatorControlService, DeviceHealthService, AccessService (phân quyền dữ liệu)
BackgroundJobs/  IrrigationSchedulerWorker, DeviceMonitorWorker, NotificationWorker
Hubs/            FarmHub (SignalR)
Entities/ Data/ Migrations/ DTOs/ Common/ Jwt/
tests/           xUnit: unit + tích hợp HTTP (WebApplicationFactory)
deploy/ docs/    Caddyfile, script sao lưu, hướng dẫn triển khai
firmware/        Firmware ESP32 mẫu
```
