# Bộ Thuyết Trình Backend Smart Farm (20 Slides)

> Mở file [SmartFarm_Backend_Presentation.html](SmartFarm_Backend_Presentation.html) bằng trình duyệt (Chrome/Edge) và nhấn **F11** để trình chiếu toàn màn hình 16:9 (dùng `←` / `→` để chuyển slide, `G` để xem mục lục, `Ctrl+P` để xuất PDF).

---

## Slide 1 — Trang bìa: Smart Farm API
- **Nội dung chính**:
  - **ASP.NET Core (.NET 10)** · **EF Core 10** · **SQL Server** · **SignalR** · **IoT Gateway**
  - Backend RESTful & Realtime điều phối cảm biến IoT, tưới tiêu thông minh theo thời tiết, quản trị vụ mùa, phân quyền đa nông dân và truy xuất nguồn gốc QR.
  - Con số tổng quan: **22 Controllers**, **21 DbSets (Entities)**, **3 Background Workers**, **5 sự kiện SignalR**.
- **Ghi chú thuyết trình**: Chào hội đồng/người nghe. Giới thiệu dự án Smart Farm với trọng tâm là tầng Backend (`SmartFarm.Api`) đóng vai trò bộ não xử lý dữ liệu IoT, tự động hóa tưới tiêu, bảo mật dữ liệu nông trại và xuất báo cáo.

---

## Slide 2 — Bối cảnh bài toán & Mục tiêu Backend
- **Thách thức thực tế**:
  - Dữ liệu cảm biến, lịch bơm, nhật ký canh tác và thu chi rời rạc.
  - Tưới thủ công gây lãng phí nước; rủi ro bơm kẹt khi mất mạng.
  - Chia sẻ nông trại cho nhiều người dễ lộ hoặc sai lệch số liệu tài chính.
  - Thiếu công cụ minh bạch nguồn gốc nông sản cho người mua.
- **Giải pháp Backend**:
  - Cổng IoT xác thực `X-Device-Code` + `X-Device-Key` (SHA-256).
  - Tưới tự động dựa trên độ ẩm đất thực tế + dự báo mưa Open-Meteo.
  - RBAC 2 lớp (`System Role` + `FarmMember`) & khóa sổ vụ mùa.
  - Audit Trail tự động, xuất Excel/PDF và trang QR công khai.
- **Ghi chú thuyết trình**: Nhấn mạnh 4 vấn đề cốt lõi và cách kiến trúc Backend giải quyết triệt để từng điểm.

---

## Slide 3 — Tech Stack & Các gói NuGet cốt lõi (`SmartFarm.Api.csproj`)
- **Core**: `.NET 10 (net10.0)`, `Nullable` enabled, `Microsoft.EntityFrameworkCore.SqlServer 10.0.15` (kèm `EnableRetryOnFailure(3)`), `InMemory 10.0.15` (demo/test).
- **Bảo mật & Realtime**: `Microsoft.AspNetCore.Authentication.JwtBearer 10.0.15`, `BCrypt.Net-Next 4.2.0`, `ASP.NET Core SignalR`, `RateLimiting`, `HealthChecks`.
- **Xuất tài liệu & Docs**: `ClosedXML 0.105.1` (Excel), `QuestPDF 2026.9.2` (PDF), `QRCoder 1.9.0` (QR PNG), `Swashbuckle.AspNetCore 6.9.0` (Swagger + XML Comments).
- **Ghi chú thuyết trình**: Giải thích lý do chọn .NET 10 (hiệu năng cao, tích hợp sẵn SignalR, RateLimiter, BackgroundService, ProblemDetails) giúp giảm phụ thuộc bên thứ ba.

---

## Slide 4 — Luồng xử lý HTTP Pipeline (`Program.cs`)
- **Thứ tự Middleware**:
  `UseForwardedHeaders()` ➔ `UseExceptionHandler()` (GlobalExceptionHandler + ProblemDetails) ➔ `UseStatusCodePages()` ➔ Security Headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`) ➔ `/uploads` Static Files (`ServeUnknownFileTypes = false`, CSP `default-src 'none'`) ➔ SPA `wwwroot/` ➔ `UseCors()` ➔ `UseRateLimiter()` ➔ `UseAuthentication()` ➔ `UseAuthorization()` ➔ `MapControllers()` & `MapHub<FarmHub>("/hubs/farm")`.
- **Rate Limiter 3 chính sách**: `auth` (10 req/phút theo IP), `public` (60 req/phút theo IP), `device` (120 req/phút theo `X-Device-Code`).
- **Ghi chú thuyết trình**: Chỉ rõ cách sắp xếp middleware bảo đảm mọi lỗi đều trả chuẩn RFC 7807 `ProblemDetails`, file tải lên không thực thi script (CSP + attachment), và thiết bị IoT được rate-limit riêng theo mã thiết bị chứ không chặn nhầm theo IP chung của nông trại.

---

## Slide 5 — Kiến trúc Phân lớp & DI (`ServiceRegistration.cs`)
- **4 tầng**:
  1. `Controllers/` (22 controllers): mỏng, nhận DTO, trả ActionResult.
  2. `Services/` (27+ services): nghiệp vụ, kiểm tra quyền qua `IAccessService`.
  3. `Repositories/`: `IRepository<T>`, repo đặc thù (`FarmRepository`, `SensorDataRepository`, `HarvestRecordRepository`, `UserRepository`) + `IUnitOfWork`.
  4. `Data/`: `AppDbContext`, `AuditTrail`, `DataSeeder`, `AdminBootstrapper`, `Migrations`.
- **Dependency Injection**: Gom vào `AddSmartFarmServices()` dùng chung cho cả Production lẫn Integration Test (`TestHost`).
- **Ghi chú thuyết trình**: Nhờ gom DI và tách Repository/UnitOfWork + Interface (`IWeatherService`, `IFileStorage`, `INotificationQueue`), việc test và thay thế hạ tầng (như đổi LocalFileStorage sang S3) cực kỳ dễ dàng.

---

## Slide 6 — Thiết kế Cơ sở dữ liệu (21 DbSets)
- **Nhóm Xác thực & Nhân sự**: `Users`, `RefreshTokens`, `PasswordResetTokens`.
- **Nhóm Nông trại & Chia sẻ**: `Farms`, `FarmMembers` (`Owner`/`Worker`/`Viewer`), `Zones`.
- **Nhóm IoT & Tự động hóa**: `IotDevices`, `SensorData` (index `RecordedAt`), `Actuators`, `ActuatorLogs`, `AutomationRules`, `IrrigationSchedules`, `IrrigationLogs`.
- **Nhóm Nông học & Kinh tế**: `Crops`, `PlantingSeasons`, `FarmActivities`, `HarvestRecords`.
- **Nhóm Hệ thống**: `Alerts`, `NotificationLogs`, `FileAttachments`, `AuditLogs`.
- **Ghi chú thuyết trình**: Trình bày mối quan hệ phân cấp từ Nông trại → Khu vực → Thiết bị/Vụ mùa, giải thích vai trò bảng trung gian `FarmMembers` cho mô hình hợp tác xã/nhiều nông dân.

---

## Slide 7 — Chuẩn hóa UTC & Quy đổi Múi giờ (`AppDbContext`)
- `ConfigureConventions` gắn `UtcDateTimeConverter` & `NullableUtcDateTimeConverter` cho mọi thuộc tính `DateTime` → toàn bộ dữ liệu lưu SQL Server ở UTC và xuất JSON chuẩn ISO-8601 `Z`.
- Khi xử lý nghiệp vụ theo giờ địa phương của nông trại (`SmartFarmOptions.GetTimeZone()`):
  - `IrrigationEngine`: đối chiếu `DayOfWeek` và `StartTime` theo giờ địa phương.
  - `ReportService`: tính biên đầu/cuối tháng/năm theo giờ địa phương rồi đổi sang UTC truy vấn SQL.
  - `TraceController`: hiển thị ngày thu hoạch/nhật ký theo giờ địa phương.
- **Ghi chú thuyết trình**: Đây là chi tiết kỹ thuật quan trọng tránh lỗi tưới lệch 7 giờ hoặc lệch doanh thu ngày đầu/cuối tháng.

---

## Slide 8 — Xác thực & Bảo mật Tài khoản (`AuthService`, `JwtService`)
- Hash mật khẩu bằng **BCrypt**; luôn chạy `BCrypt.Verify` với `DummyHash` khi email không tồn tại (timing-safe).
- Tự khóa tạm thời sau `MaxFailedLogins` lần nhập sai trong `LockoutMinutes` phút.
- Đăng ký công khai luôn gán `Roles.Farmer`.
- **JWT + Refresh Token Rotation**: lưu `TokenHash` trong DB; làm mới token sẽ thu hồi bản cũ và cấp cặp mới; đổi mật khẩu sẽ thu hồi mọi refresh token của các thiết bị khác.
- Quên/Đặt lại mật khẩu qua token SHA-256 gửi SMTP.
- **Ghi chú thuyết trình**: Nhấn mạnh tính an toàn ngay từ lớp đăng nhập: chống enumeration qua timing attack, chống brute-force và chống dùng lại refresh token bị đánh cắp.

---

## Slide 9 — Phân quyền Đa tầng: System Role + `FarmRole` (`AccessService`)
- **System Role**: `Admin` (toàn hệ thống + Users), `Manager` (toàn hệ thống trừ Users), `Farmer` (chỉ thấy nông trại sở hữu hoặc là thành viên).
- **FarmRole (`FarmMembers`)**:
  - `Owner` (Chủ gốc / Đồng chủ trại): toàn quyền thiết bị, thành viên, vụ mùa & tài chính.
  - `Worker` (Nhân công / Kỹ thuật): vận hành bơm/van, xử lý cảnh báo, ghi công việc & sản lượng (ẩn đơn giá/chi phí).
  - `Viewer` (Chỉ xem): chỉ đọc số liệu, chặn mọi thao tác ghi/điều khiển (`403`).
- **Chống IDOR**: `IAccessService` lọc ngay trên `IQueryable`; tài nguyên ngoài phạm vi trả về `404 Not Found`.
- **Ghi chú thuyết trình**: Giải thích lý do trả về `404` thay vì `403` cho nông trại không thuộc quyền: không để kẻ tấn công dò biết ID nông trại của người khác có tồn tại hay không.

---

## Slide 10 — Bảo vệ Dữ liệu Tài chính & Khóa sổ Vụ mùa
- `AccessService.FinanceFarms()` & `FinanceSeasons()` chỉ trả các nông trại mà user có quyền `Owner` (hoặc Admin/Manager).
- Trong `HarvestRecordService` & `FarmActivityService`, với `Worker`/`Viewer`: giữ nguyên sản lượng kg & nội dung công việc nhưng ẩn `UnitPrice = null` và `Cost = 0`.
- **Khóa sổ Vụ mùa**: Khi `PlantingSeason` chuyển `Completed` hoặc `Failed`, dữ liệu thu hoạch & chi phí bị khóa đối với Farmer (`canEditFinance = false`); chỉ Admin/Manager được sửa và mọi sửa đổi được ghi AuditLog.
- **Ghi chú thuyết trình**: Giải quyết trực tiếp bài toán nhiều nhân công làm chung một vườn nhưng vẫn bảo mật doanh thu và tránh sửa số liệu sau khi đã chốt sổ.

---

## Slide 11 — Cổng Giao tiếp IoT (`DeviceGatewayController`)
- Không dùng JWT (tránh nặng bộ nhớ & hết hạn token trên vi điều khiển), thay bằng `X-Device-Code` + `X-Device-Key`.
- Khóa API chỉ hiển thị **1 lần duy nhất** khi tạo hoặc `RegenerateKeyAsync`; CSDL chỉ lưu `SecurityHelper.Sha256(apiKey)`.
- 3 endpoint chính:
  - `POST /api/device-gateway/telemetry` (bị chặn nếu thiết bị ở trạng thái `Maintenance`).
  - `POST /api/device-gateway/heartbeat` (cập nhật IP, firmware, trạng thái Online).
  - `GET /api/device-gateway/commands` (đọc danh sách trạng thái `ChannelPin`).
- **Ghi chú thuyết trình**: Giải thích cơ chế piggyback: ngay trong phản hồi của `telemetry` và `heartbeat`, server trả kèm trạng thái relay mong muốn giúp ESP32 vừa gửi số đo vừa nhận lệnh.

---

## Slide 12 — Pipeline Xử lý Cảm biến (`SensorProcessingService`)
- 6 bước tuần tự trong `IngestAsync`:
  1. Lưu `SensorData` (kiểm tra `RecordedAt` không vượt quá hiện tại +5 phút).
  2. Cập nhật `LastPingAt`, chuyển `Online` và tự đóng cảnh báo mất kết nối cũ.
  3. Tìm `Crop` của vụ đang `Growing`/`Harvesting` tại `Zone`.
  4. `ThresholdEvaluator` đánh giá ngưỡng tối ưu & `AlertRaiser` sinh `Alert` chống trùng lặp.
  5. Chạy `AutomationRule` đang bật của khu vực (có kiểm tra `CooldownMinutes`); tự ghi `IrrigationLog` nếu bật bơm/van.
  6. Đẩy SignalR (`sensorData`, `alertCreated`, `actuatorChanged`) và đẩy ID cảnh báo vào `INotificationQueue`.
- **Ghi chú thuyết trình**: Đây là luồng xử lý lõi biến dữ liệu thô từ ESP32 thành cảnh báo và hành động điều khiển khép kín.

---

## Slide 13 — Bộ máy Tưới Thông minh & Thời tiết (`IrrigationEngine`, `WeatherService`)
- `RunDueSchedulesAsync` chạy theo múi giờ trại với `GraceWindow = 5 phút` (không chạy bù lịch đã lỡ quá 5 phút khi server tắt).
- **2 lớp kiểm tra trước khi bật bơm**:
  1. Cảm biến đất tươi trong `1 giờ` (`FreshReadingWindow`) ≥ `SkipIfSoilMoistureAbove` → Bỏ qua.
  2. Khu vực `OpenField`: gọi `OpenMeteoWeatherService.GetRainAroundAsync` (có cache `IMemoryCache`), tổng mưa quá khứ + dự báo ≥ `SkipIfRainMm` → Hoãn.
- **Tự ngắt an toàn**: Mọi lệnh bật lưu `AutoOffAt` / `PlannedEndAt`; `ProcessAutoOffAsync` tự động tắt khi hết giờ.
- **Ghi chú thuyết trình**: Cho thấy sự kết hợp giữa dữ liệu cảm biến tại chỗ và API thời tiết bên ngoài để tiết kiệm nước và bảo vệ cây trồng.

---

## Slide 14 — Background Workers (`BackgroundJobs/`)
- **3 Hosted Services**:
  - `IrrigationSchedulerWorker`: chạy theo `PeriodicTimer` (`SchedulerIntervalSeconds`), tắt bơm hết giờ và chạy lịch tưới đến hạn.
  - `DeviceMonitorWorker`: mỗi 1 phút kiểm tra thiết bị quá hạn heartbeat → `Offline` + `Critical Alert`; mỗi ngày dọn `SensorData`, `RefreshTokens`, `PasswordResetTokens`, `NotificationLogs` cũ.
  - `NotificationWorker`: đọc từ `INotificationQueue` và điều phối gửi thông báo.
- Mỗi vòng lặp tạo DI Scope riêng (`IServiceScopeFactory.CreateScope()`) và bọc `try/catch` an toàn.
- Có thể tắt qua `SmartFarm:EnableBackgroundJobs = false` khi chạy Integration Test.
- **Ghi chú thuyết trình**: Giải thích cách xử lý vòng đời `DbContext` (Scoped) bên trong `BackgroundService` (Singleton) đúng chuẩn ASP.NET Core.

---

## Slide 15 — Realtime SignalR (`FarmHub` & `SignalRNotifier`)
- Hub `/hubs/farm` gắn `[Authorize]`, hỗ trợ JWT qua `access_token`.
- Tự động phân nhóm theo quyền khi kết nối:
  - `Admin` / `Manager` → group `farms:all`.
  - `Farmer` → gọi `uow.Farms.GetIdsOwnedByAsync(uid)` (bao gồm nông trại sở hữu & `FarmMembers`) để join `farm:{farmId}`.
- Hỗ trợ client gọi `JoinFarm(farmId)` khi vừa tạo nông trại mới.
- 5 sự kiện chuẩn: `sensorData`, `alertCreated`, `actuatorChanged`, `deviceStatusChanged`, `irrigationStarted`.
- **Ghi chú thuyết trình**: Đảm bảo tính cô lập dữ liệu realtime — nông dân chỉ nhận sự kiện từ đúng nông trại mình có quyền tham gia.

---

## Slide 16 — Hàng đợi Thông báo Đa kênh (`NotificationQueue` & `Dispatcher`)
- `NotificationQueue` dùng `Channel.CreateBounded<int>(5000)` (`DropOldest`, `SingleReader = true`).
- `NotificationWorker` rút `alertId` ➔ `NotificationDispatcher` lọc danh sách người nhận thuộc nông trại (kèm Admin/Manager nếu mức `Critical`).
- Đối chiếu cấu hình từng user (`NotifyByEmail`, `TelegramChatId`, `NotifyMinSeverity`) ➔ gửi qua `SmtpEmailSender` / `TelegramSender` ➔ ghi `NotificationLog`.
- Có API gửi thử `POST /api/auth/me/notifications/test`.
- **Ghi chú thuyết trình**: Tách I/O gửi Email/Telegram bất đồng bộ giúp API telemetry không bị nghẽn cổ chai.

---

## Slide 17 — Vụ mùa, Báo cáo & Xuất Excel / PDF (`ReportService`)
- Vòng đời vụ mùa: `Planned → Growing → Harvesting → Completed / Failed`; tối đa 1 vụ hoạt động trên mỗi khu vực.
- Tự động tổng hợp: sản lượng thực tế, năng suất (`kg/m²`), % đạt dự kiến, doanh thu, chi phí theo công việc, lợi nhuận & tỷ suất lợi nhuận.
- **Xuất báo cáo chuyên sâu**:
  - `ExcelReportWriter` (ClosedXML): file `.xlsx`.
  - `PdfReportWriter` (QuestPDF): file `.pdf`.
  - `CsvExport`: xuất CSV bảng thu hoạch, cảm biến, audit logs.
- **Ghi chú thuyết trình**: Toàn bộ dữ liệu tính toán được bảo vệ bởi `FinanceSeasons()`, đảm bảo chỉ chủ nông trại/quản lý mới xem và xuất được báo cáo tài chính.

---

## Slide 18 — Truy xuất Nguồn gốc QR & Upload File An toàn
- **QR Truy xuất (`TraceabilityService` + `TraceController`)**:
  - Mã 10 ký tự từ tập ký tự an toàn (`Alphabet` bỏ `0/o, 1/l/i`).
  - `/api/harvest-records/{id}/qr` tạo ảnh PNG qua `QRCoder`.
  - Trang công khai `/trace/{code}` có rate limit `public`, header `Content-Security-Policy`, chỉ hiển thị nguồn gốc, hành trình canh tác & ảnh — **ẩn hoàn toàn giá bán, chi phí và thông tin nhân công**.
- **Quản lý File (`FileService`, `FileTypeDetector`, `LocalFileStorage`)**:
  - Kiểm tra **Magic Bytes** thực tế trong nội dung file thay vì tin phần mở rộng tên file.
  - Giới hạn dung lượng (5MB ảnh / 20MB tài liệu) và số file tối đa mỗi đối tượng.
  - Tạo đường dẫn ngẫu nhiên `yyyy/MM/Guid` + kiểm tra chống Path Traversal trong `ResolvePath`.
- **Ghi chú thuyết trình**: Nhấn mạnh 2 điểm cộng bảo mật rất dễ ghi điểm với hội đồng: Magic Bytes validation và ẩn dữ liệu nhạy cảm trên trang QR công khai.

---

## Slide 19 — Nhật ký Thao tác Tự động (`AuditTrail` trong `AppDbContext`)
- Ghi đè `SaveChanges` & `SaveChangesAsync` trong `AppDbContext` để tự động thu thập thay đổi từ `ChangeTracker`.
- Sinh JSON diff `{ old, new }` cho `Update`, snapshot cho `Create` (lấy đúng Id sau khi DB lưu) & `Delete`, kèm `UserId`, `UserName`, `IpAddress`.
- **Tối ưu hiệu năng & bảo mật**:
  - `IgnoredTypes`: bỏ qua `SensorData`, `ActuatorLog`, `IrrigationLog`, `AuditLog`...
  - `NoiseProperties`: bỏ qua các cập nhật kỹ thuật như `LastPingAt`, `LastLoginAt`, `AutoOffAt`.
  - `SecretProperties`: che không log `Password`, `ApiKeyHash`, `TokenHash`.
- **Ghi chú thuyết trình**: Cơ chế Audit ở tầng DbContext đảm bảo không một service nào có thể "quên" ghi log khi chỉnh sửa dữ liệu.

---

## Slide 20 — Kiểm thử Tự động, DevOps & Lộ trình Nâng cấp
- **Bộ Test (`tests/SmartFarm.Tests/`)**:
  - Gồm `ApiIntegrationTests`, `FarmMemberTests`, `FileServiceTests`, `NewFeatureTests`, `NotificationTests`, `PagingTests`, `RepositoryTests`, `SmartLogicTests` cùng `TestHost`.
- **Vận hành & Triển khai**:
  - HealthChecks (`/health/live`, `/health/ready` check DB), JSON console logging, Swagger UI kèm Bearer Auth.
  - Docker (`Dockerfile`, `docker-compose.prod.yml`) + Caddy HTTPS + `backup-db.sh` + GitHub Actions CI/CD (`.github/workflows/ci.yml`).
- **Định hướng nâng cấp tiếp theo**:
  1. Chuyển `NotificationQueue` sang **Outbox SQL Server / Redis** chống mất hàng đợi khi restart.
  2. Bổ sung **S3 / MinIO** cho interface `IFileStorage`.
  3. Bổ sung **MQTT Broker** & OTA cho ESP32 phản hồi điều khiển &lt; 1 giây.
  4. **Redis Backplane + Distributed Lock** khi scale nhiều node Backend.
- **Ghi chú thuyết trình**: Kết bài tự tin bằng việc chứng minh hệ thống đã sẵn sàng triển khai thực tế và có kiến trúc mở để nâng cấp lên quy mô lớn.
