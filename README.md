# Smart Farm API – Backend nông nghiệp thông minh

ASP.NET Core (.NET 10) + EF Core + SQL Server. Quản lý nông trại, thiết bị IoT, cảnh báo môi trường, tự động hóa tưới tiêu, vụ mùa, thu hoạch và báo cáo; có realtime qua SignalR.

> **Sơ đồ hệ thống:** 21 sơ đồ (kiến trúc, use case, ERD, luồng xử lý, trạng thái, mạch ESP32) trong [`docs/diagrams`](docs/diagrams/README.md).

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

### Khởi động backend, web và mobile cùng lúc (Windows)

```powershell
.\start-dev.ps1
```

Lệnh mở ba cửa sổ riêng. Backend dùng SQL Server Express theo cấu hình hiện có; thêm `-Demo` để chạy không cần SQL Server (dữ liệu demo trong bộ nhớ sẽ mất khi tắt). Cài dependency trước nếu đây là lần chạy đầu: `npm install` trong `frontend/` và `mobile/`. Nhập địa chỉ API được in trong cửa sổ PowerShell vào màn hình đăng nhập mobile.

Ở môi trường Development, backend bổ sung một cụm dữ liệu vận hành gồm 8 nông trại lớn, mỗi nông trại có 10 khu vực, thiết bị IoT, 24 giờ số đo cảm biến, vụ mùa, lịch tưới, cảnh báo và nhật ký. Cụm này chỉ được tạo một lần; các lần khởi động sau không nhân bản dữ liệu.

Để gửi OTP qua Gmail khi chạy local, điền `SMTP_HOST`, `SMTP_PORT=587`, `SMTP_USER` và `SMTP_FROM` trong file `.env` ở thư mục gốc, rồi chạy `.configure-gmail.ps1` để nhập App Password bằng ô nhập ẩn. `start-dev.ps1` nạp cấu hình đó cho backend; khởi động lại backend sau khi cấu hình. Không gửi hoặc commit App Password.

### Local (SQL Server Express)
```powershell
dotnet run --project src/SmartFarm.Api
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
dotnet test SmartFarm.slnx
```

## Giao diện web (React)

Mã nguồn ở [frontend/](frontend/) – React + TypeScript + Vite + [Mantine](https://mantine.dev) (giao diện sáng / tối, dùng tốt trên điện thoại).

| Màn hình | Chức năng |
|---|---|
| Đăng nhập | Đăng nhập, quên mật khẩu, đặt lại mật khẩu qua email |
| Tổng quan | Thiết bị online, cảnh báo, tưới hôm nay, doanh thu / lợi nhuận tháng, biểu đồ 12 tháng, sắp thu hoạch |
| Nông trại | Thêm / sửa / xóa nông trại (tọa độ GPS), dự báo thời tiết, khu vực, thiết bị IoT (cấp / cấp lại API key), ảnh & tài liệu |
| Khu vực | Số đo so với ngưỡng tối ưu, biểu đồ 24h–30 ngày, bật/tắt bơm – van – quạt realtime, tưới ngay, lịch tưới (hoãn khi mưa), luật tự động |
| Vụ mùa | Tạo vụ, chuyển trạng thái, nhật ký canh tác (chi phí), thu hoạch, mã QR truy xuất, lợi nhuận & cơ cấu chi phí |
| Thu hoạch & QR | Toàn bộ lô thu hoạch, in mã QR, ảnh lô hàng, xuất CSV |
| Cảnh báo | Lọc theo mức độ / nông trại, xử lý từng cái hoặc tất cả; cảnh báo mới hiện ngay (SignalR) |
| Báo cáo | Theo tháng / năm / nông trại, tải Excel & PDF |
| Danh mục cây trồng | Ngưỡng nhiệt độ, độ ẩm, độ ẩm đất, pH, thời gian sinh trưởng (Admin / Manager sửa) |
| Nhật ký thao tác | Ai làm gì, lúc nào, thay đổi trường nào (Admin / Manager) |
| Người dùng | Tạo tài khoản, phân quyền, khóa / mở khóa, đặt lại mật khẩu (Admin) |
| Hồ sơ | Thông tin cá nhân, đổi mật khẩu, nhận cảnh báo qua email / Telegram |

**Chạy thử nhanh không cần SQL Server** (chế độ demo, dữ liệu mất khi tắt):
```bash
cd frontend && npm install && npm run build && cd ..
Database__Provider=InMemory SmartFarm__SeedDemoData=true dotnet run --project src/SmartFarm.Api
```
Mở http://localhost:5153 và đăng nhập bằng tài khoản mẫu bên dưới. Trên Windows PowerShell, đặt biến bằng `$env:Database__Provider="InMemory"; $env:SmartFarm__SeedDemoData="true"` trước `dotnet run --project src/SmartFarm.Api`.

**Phát triển giao diện** (tự tải lại khi sửa code): chạy API (`dotnet run --project src/SmartFarm.Api`) rồi `cd frontend && npm run dev`, mở http://localhost:5173.

**Google và mã OTP:** màn hình đăng nhập web có nút Google khi đặt `VITE_GOOGLE_CLIENT_ID` trong `frontend/.env.local`. Mobile đọc `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID` / `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` / `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` từ `mobile/.env.local`; đăng nhập native cần development build có callback scheme, không chạy trong Expo Go. API cần chấp nhận tất cả client ID tương ứng qua `Google__ClientIds__0..2` (Docker Compose: `GOOGLE_CLIENT_ID`, `GOOGLE_ANDROID_CLIENT_ID`, `GOOGLE_IOS_CLIENT_ID`). Tạo các OAuth client phù hợp trong Google Cloud Console; với Android khai báo package name và SHA-1, với web khai báo Authorized JavaScript origins. Google ID token được kiểm tra tại backend; email đã xác minh từ Gmail/Google Workspace có thể liên kết với tài khoản trùng email.

Quên mật khẩu trên web và mobile sẽ gửi mã OTP 6 chữ số tới email tài khoản, hết hạn sau 10 phút và tối đa 5 lần nhập sai. Để gửi qua Gmail, bật xác minh 2 bước cho tài khoản gửi rồi tạo **App Password**; cấu hình `Smtp__Host=smtp.gmail.com`, `Smtp__Port=587`, `Smtp__UserName`, `Smtp__Password` (App Password) và `Smtp__From`. Không đưa mật khẩu vào Git. Cấu hình qua biến môi trường hoặc file cấu hình cục bộ.

Khi build (`npm run build` hoặc Docker), giao diện được đặt vào `wwwroot/` và API phục vụ luôn: chỉ cần một máy chủ, một tên miền.

## App mobile (React Native)

Mã nguồn ở [mobile/](mobile/) (Expo). Theo dõi cảm biến, bật/tắt bơm, tưới ngay, xử lý cảnh báo, chụp ảnh khu vực. Chạy thử bằng app **Expo Go** trên điện thoại – xem [mobile/README.md](mobile/README.md).

## Tài khoản & thiết bị mẫu (chỉ Development)

| Email | Mật khẩu | Vai trò |
|---|---|---|
| admin@farmproject.vn | Admin@123 | Admin |
| manager@farmproject.vn | Manager@123 | Manager |
| binh.farmer@farmproject.vn | Farmer@123 | Farmer (Nông trại Xanh Bình) |
| khoa.farmer@farmproject.vn | Farmer@123 | Farmer (Nông trại Minh Khoa) |

Khóa API thiết bị mẫu: `devkey-{DeviceCode}`, ví dụ `DEV-A1-001` / `devkey-DEV-A1-001`. Xem thêm [SmartFarm.Api.http](src/SmartFarm.Api/SmartFarm.Api.http).

## Tích hợp phần cứng (ESP32 / Raspberry Pi)

Firmware mẫu: [firmware/esp32_smartfarm/esp32_smartfarm.ino](firmware/esp32_smartfarm/esp32_smartfarm.ino).
Chạy firmware trên ESP32 ảo (trình giả lập Wokwi, không cần phần cứng): xem [firmware/wokwi_smartfarm](firmware/wokwi_smartfarm/README.md).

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

### Demo không cần phần cứng: trang Mô phỏng IoT

Menu **Mô phỏng IoT** (`/simulator`) biến trình duyệt thành một trạm ESP32 ảo. Trang gọi đúng các API `device-gateway` ở trên bằng mã thiết bị và khoá API, nên máy chủ xử lý như thiết bị thật: lưu số đo, chạy luật tự động, sinh cảnh báo.

1. Chọn thiết bị, bấm **Cấp khoá mới** (khoá cũ của thiết bị sẽ hết hiệu lực) hoặc dán khoá đang có.
2. Chọn chu kỳ gửi và chế độ: **Tự động** (số đo tự biến đổi, bơm bật thì đất ẩm lên, quạt bật thì mát đi) hoặc **Thủ công** (gửi đúng giá trị thanh trượt).
3. Bấm **Bắt đầu gửi dữ liệu**, rồi dùng nút tình huống *Đất khô*, *Nắng nóng*, *Mưa lớn* để kích hoạt luật.

Với dữ liệu mẫu: chọn `DEV-A1-001`, bấm *Đất khô*, luật “Đất khô thì bật bơm 10 phút” bật *Máy bơm tưới A1* và độ ẩm đất ảo tăng dần. Mở trang khu vực ở tab khác để thấy biểu đồ và cảnh báo cập nhật realtime.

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

## Phân trang

Mọi danh sách dùng `?page=1&pageSize=20` (tối đa 500, `page` ≤ 100000; ngoài khoảng trả `400`). Kết quả:

```json
{ "items": [...], "page": 1, "pageSize": 20, "totalCount": 135, "totalPages": 7, "hasPreviousPage": false, "hasNextPage": true }
```

Thứ tự luôn có khóa phụ `Id`, nên các bản ghi trùng thời điểm không bị lặp hay sót khi chuyển trang.

Dữ liệu cảm biến (bảng lớn nhất) có thêm **phân trang theo con trỏ** – nhanh như nhau ở mọi trang, không đếm tổng:

```
GET /api/sensor-data/feed?zoneId=1&limit=200          → { "items": [...], "nextCursor": "NjM5...", "hasMore": true }
GET /api/sensor-data/feed?zoneId=1&limit=200&cursor=NjM5...
```

## Tưới thông minh theo thời tiết

1. Khai báo tọa độ nông trại: `latitude`, `longitude` khi tạo / sửa nông trại (ví dụ Đà Lạt: `11.9404`, `108.4583`).
2. Đặt `skipIfRainMm` cho lịch tưới, ví dụ `5`: nếu lượng mưa **3 giờ qua + dự báo 6 giờ tới** ≥ 5 mm thì hoãn lượt tưới và ghi nhật ký tưới "Hoãn tưới: mưa ...".
3. Chỉ áp dụng cho khu vực **ngoài trời** (`OpenField`); nhà kính / thủy canh không bị ảnh hưởng bởi mưa.
4. Nếu không lấy được dự báo (mất mạng...), hệ thống vẫn tưới theo lịch để không làm khô cây.

Xem dự báo: `GET /api/farms/{id}/weather` (hiện tại, 48 giờ, 7 ngày). Dữ liệu từ [Open-Meteo](https://open-meteo.com) – miễn phí, không cần API key; máy chủ cần truy cập được `api.open-meteo.com`. Cấu hình ở mục `Weather`.

## Báo cáo sản xuất (Excel / PDF)

```
GET /api/reports/production?year=2026&month=12&farmId=1         (JSON)
GET /api/reports/production/excel?year=2026                     (.xlsx)
GET /api/reports/production/pdf?year=2026&month=12              (.pdf)
```

Bỏ `month` = báo cáo cả năm; bỏ `farmId` = tất cả nông trại trong phạm vi được xem. Gồm: tổng sản lượng, doanh thu, chi phí, lợi nhuận, tỷ suất; chi tiết theo tháng, theo cây trồng, theo vụ mùa và chi phí theo loại công việc. Kỳ báo cáo tính theo múi giờ `SmartFarm:TimeZoneId`.

> PDF dùng thư viện QuestPDF – miễn phí (giấy phép Community) cho cá nhân và doanh nghiệp có doanh thu dưới 1 triệu USD/năm.

## Nhật ký thao tác (Audit log)

Mọi thao tác tạo / sửa / xóa dữ liệu được ghi tự động: ai làm, lúc nào, từ IP nào, trường nào đổi từ giá trị gì sang giá trị gì (ví dụ bật bơm, sửa ngưỡng cây trồng, xóa lịch tưới). Thao tác của bộ lập lịch / luật tự động ghi là "Hệ thống".

```
GET /api/audit-logs?entityType=Actuator&action=Update&from=2026-12-01   (Admin / Manager)
GET /api/audit-logs/export                                              (CSV)
```

Không ghi dữ liệu cảm biến, heartbeat và nhật ký thiết bị (tránh phình CSDL); mật khẩu, API key luôn hiển thị `***`.

## Truy xuất nguồn gốc (QR)

Mỗi lô thu hoạch có mã truy xuất ngẫu nhiên (`traceCode`). In mã QR dán lên sản phẩm, người mua quét là xem được trang công khai: sản phẩm, nông trại, khu vực, vụ mùa, ngày thu hoạch, nhật ký canh tác và hình ảnh – **không** hiển thị giá, chi phí, người thực hiện hay ghi chú nội bộ.

```
GET /api/harvest-records/{id}/trace     → mã, đường dẫn công khai, đường dẫn ảnh QR
GET /api/harvest-records/{id}/qr?size=10 → ảnh QR (PNG) để in tem
GET /trace/{code}                        → trang HTML công khai (không cần đăng nhập)
GET /api/trace/{code}                    → cùng dữ liệu dạng JSON
```

Đặt `Traceability:PublicBaseUrl` (ví dụ `https://nongtrai.vn`) để QR luôn trỏ đúng tên miền công khai. Trang công khai giới hạn `RateLimit:PublicPerMinute` lượt/phút mỗi IP.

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

## Kiến trúc truy cập dữ liệu (Repository + Unit of Work)

```
Controller ──► Service (nghiệp vụ) ──► IUnitOfWork ──► IRepository<T> / IUserRepository ... ──► AppDbContext (EF Core) ──► SQL Server
```

- **`IRepository<T>`** (`Repositories/IRepository.cs`): thao tác chung cho mọi thực thể – `GetByIdAsync`, `Query` / `QueryNoTracking`, `AnyAsync`, `CountAsync`, `Add`, `Update`, `Remove`, `DeleteWhereAsync`.
- **Repository riêng** kế thừa `IRepository<T>` và thêm truy vấn đặc thù: `IUserRepository.GetByEmailAsync`, `IFarmRepository.GetIdsOwnedByAsync`, `ISensorDataRepository.GetLatestForZoneAsync` / `DeleteOlderThanAsync`, `IHarvestRecordRepository.GetByTraceCodeAsync`.
- **`IUnitOfWork`** gom tất cả repository dùng chung một phiên CSDL; mọi thay đổi được ghi cùng lúc bằng `SaveChangesAsync()` (một giao dịch). Đăng ký DI `Scoped` – mỗi request một Unit of Work.
- Service, controller, hub, job nền **không phụ thuộc `AppDbContext`** – có test kiến trúc `RepositoryTests.Services_controllers_hubs_and_jobs_do_not_depend_on_DbContext` kiểm tra tự động.
- Phân quyền dữ liệu: `AccessService` trả về truy vấn đã lọc theo người dùng (Farmer chỉ thấy nông trại của mình), dựng trên các repository.

## Cấu trúc

```
SmartFarm.slnx                 Solution (mở bằng Visual Studio / Rider)
src/SmartFarm.Api/             Backend ASP.NET Core
  Controllers/                 Mỗi file một controller REST (Farms, Zones, Crops, PlantingSeasons, HarvestRecords,
                               FarmActivities, IotDevices, Actuators, AutomationRules, IrrigationSchedules,
                               SensorData, Alerts, Dashboard, Reports, Files, AuditLogs, Trace, DeviceGateway...)
  Repositories/                Truy cập dữ liệu: IRepository<T>, repository riêng (User, Farm, SensorData, HarvestRecord), Unit of Work
  Services/                    Nghiệp vụ, mỗi file một service (kèm interface): IrrigationEngine, SensorProcessingService,
                               ThresholdEvaluator, WeatherService, ReportService, TraceabilityService, FileService...
  BackgroundJobs/              Bộ lập lịch tưới, giám sát thiết bị, gửi thông báo
  Data/                        AppDbContext, nhật ký thao tác tự động, dữ liệu mẫu
  Entities/ DTOs/ Common/ Jwt/ Hubs/ Migrations/
  wwwroot/                     (tự sinh) bản build giao diện web
tests/SmartFarm.Tests/         xUnit: unit + tích hợp HTTP (WebApplicationFactory)
frontend/                      Giao diện web React + TypeScript (Vite)
mobile/                        App mobile React Native (Expo)
deploy/  docs/                 Caddy, script sao lưu / triển khai, hướng dẫn triển khai
firmware/                      Firmware ESP32 mẫu
```
