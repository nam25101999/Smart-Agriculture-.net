"""
Nguồn của mọi sơ đồ trong docs/diagrams.

Sửa sơ đồ ở đây rồi chạy lại:
    python3 docs/diagrams/diagrams.py            # sinh src/*.mmd và README.md
    npx -p @mermaid-js/mermaid-cli mmdc ...      # (tuỳ chọn) xuất SVG, xem build.sh

GitHub hiển thị trực tiếp các khối ```mermaid trong README.md, nên không bắt buộc phải xuất SVG.
"""
from pathlib import Path

HERE = Path(__file__).parent

# (mã, nhóm, tiêu đề, mô tả, mã mermaid)
DIAGRAMS: list[tuple[str, str, str, str, str]] = []


def d(slug: str, group: str, title: str, desc: str, code: str) -> None:
    DIAGRAMS.append((slug, group, title, desc.strip(), code.strip("\n")))


# =====================================================================
# 1. KIẾN TRÚC
# =====================================================================
d("01-tong-quan-he-thong", "Kiến trúc", "Tổng quan hệ thống",
  """
Các thành phần chính và cách chúng nói chuyện với nhau. Web và API chạy chung một máy chủ:
bản build React nằm trong `wwwroot` của API. Thiết bị IoT không dùng JWT mà dùng mã thiết bị + khoá API.
""", r"""
flowchart LR
    subgraph Users["Người dùng"]
        direction TB
        Web["Web React<br/>(trình duyệt)"]
        Mobile["App React Native<br/>(Expo)"]
    end
    Guest["Khách hàng<br/>quét mã QR"]

    subgraph Field["Thiết bị hiện trường"]
        direction TB
        ESP["ESP32 / Raspberry Pi<br/>cảm biến + relay"]
        Wokwi["ESP32 ảo (Wokwi)"]
        Sim["Trang Mô phỏng IoT"]
    end

    subgraph Server["Máy chủ Smart Farm · ASP.NET Core .NET 10"]
        direction TB
        API["REST API /api/*<br/>+ web tĩnh wwwroot"]
        Hub["SignalR /hubs/farm<br/>sự kiện realtime"]
        GW["Cổng thiết bị<br/>/api/device-gateway"]
        Trace["Trang truy xuất<br/>/trace/{code}"]
        Jobs["Tác vụ nền<br/>lịch tưới · giám sát · thông báo"]
    end

    subgraph Store["Lưu trữ"]
        direction TB
        DB[("SQL Server")]
        Files[("uploads<br/>ảnh, tài liệu")]
    end

    subgraph Ext["Dịch vụ ngoài"]
        direction TB
        Meteo["Open-Meteo<br/>dự báo mưa"]
        Tele["Telegram Bot"]
        Smtp["SMTP email"]
    end

    Users -- "HTTPS + JWT" --> API
    Users <-. "WebSocket" .-> Hub
    Field -- "HTTPS<br/>mã thiết bị + khoá API" --> GW
    Guest -- "HTTPS" --> Trace
    Server --> Store
    Jobs --> Ext
""")

d("02-kien-truc-phan-lop", "Kiến trúc", "Kiến trúc phân lớp của backend",
  """
Mỗi yêu cầu đi qua chuỗi middleware rồi tới Controller → Service → Unit of Work / Repository → EF Core.
Service không được dùng `DbContext` trực tiếp (có test kiến trúc kiểm tra). `AccessService` lọc dữ liệu theo quyền
của người dùng trước khi truy vấn.
""", r"""
flowchart TB
    Req(["Yêu cầu HTTP"]) --> MW

    subgraph MW["Middleware (Program.cs)"]
        direction LR
        M1["Xử lý lỗi<br/>ProblemDetails"] --> M2["Header bảo mật"] --> M3["Static files<br/>wwwroot, uploads"] --> M4["CORS"] --> M5["Rate limit<br/>auth · public · device"] --> M6["JWT<br/>Authentication"] --> M7["Authorization"]
    end

    MW --> C

    subgraph C["Controllers (22)"]
        direction LR
        C1["Auth, Users"]
        C2["Farms, Members,<br/>Zones, Crops"]
        C3["IotDevices, Actuators,<br/>SensorData, DeviceGateway"]
        C4["Seasons, Activities,<br/>Harvests, Trace"]
        C5["Rules, Schedules,<br/>Alerts, Reports, Files,<br/>Dashboard, AuditLogs"]
    end

    C --> S

    subgraph S["Services (nghiệp vụ)"]
        direction LR
        A["AccessService<br/>lọc theo quyền"]
        P["SensorProcessing<br/>ThresholdEvaluator<br/>AlertRaiser"]
        I["IrrigationEngine<br/>ActuatorControl"]
        O["Report, Traceability,<br/>File, Auth, ..."]
    end

    S --> U

    subgraph U["Truy cập dữ liệu"]
        UOW["IUnitOfWork<br/>SaveChangesAsync = 1 giao dịch"]
        R["Repository&lt;T&gt;<br/>User, Farm, SensorData,<br/>HarvestRecord riêng"]
        UOW --- R
    end

    U --> EF["EF Core<br/>AppDbContext"] --> DB[("SQL Server<br/>hoặc InMemory khi test")]

    S --> N["RealtimeNotifier<br/>→ SignalR"]
    S --> Q["NotificationQueue<br/>→ NotificationWorker"]
""")

d("03-trien-khai", "Kiến trúc", "Sơ đồ triển khai (production)",
  """
Triển khai bằng `docker-compose.prod.yml`: Caddy nhận HTTPS và cấp chứng chỉ tự động,
API chỉ mở trong mạng nội bộ Docker, SQL Server lưu trong volume và được sao lưu bằng `deploy/backup-db.sh`.
""", r"""
flowchart LR
    Internet(["Internet<br/>trình duyệt, app, ESP32"]) -- "443 HTTPS<br/>80 → chuyển HTTPS" --> Caddy

    subgraph Host["Máy chủ VPS (Docker Compose)"]
        Caddy["caddy:2.8<br/>TLS tự động, gzip, HSTS"]
        API["api<br/>smartfarm-api<br/>cổng 8080 nội bộ"]
        DB[("db<br/>SQL Server 2022 Express")]
        V1[["volume mssql-data"]]
        V2[["volume uploads-data"]]
        V3[["volume caddy-data"]]
        BK[["./backups<br/>backup-db.sh"]]

        Caddy -- "reverse_proxy" --> API
        API -- "TCP 1433" --> DB
        DB --- V1
        DB --- BK
        API --- V2
        Caddy --- V3
    end

    API -- "HTTPS" --> Ext["Open-Meteo · Telegram · SMTP"]
""")

d("04-module-frontend", "Kiến trúc", "Bản đồ trang web và app mobile",
  """
Các trang của web React (Mantine) và màn hình của app React Native. Trang Người dùng chỉ dành cho Admin;
Nhật ký thao tác dành cho Admin và Manager.
""", r"""
flowchart LR
    subgraph Public["Không cần đăng nhập"]
        L["/ hoặc /gioi-thieu<br/>Trang giới thiệu"]
        Login["/login"]
        Reg["/register"]
        FP["/forgot-password<br/>/reset-password"]
        TR["/trace/{code}<br/>Truy xuất QR"]
    end

    subgraph App["Web sau khi đăng nhập"]
        Dash["/ Tổng quan"]
        Farms["/farms"] --> FarmD["/farms/:id<br/>khu vực, thiết bị,<br/>thành viên, file"]
        FarmD --> ZoneD["/zones/:id<br/>biểu đồ, bơm/quạt,<br/>luật, lịch tưới"]
        Seasons["/seasons"] --> SeasonD["/seasons/:id<br/>công việc, thu hoạch, QR"]
        Harv["/harvests"]
        Alerts["/alerts"]
        Rep["/reports<br/>Excel, PDF"]
        Crops["/crops"]
        Simu["/simulator<br/>web · Wokwi"]
        Prof["/profile"]
        Audit["/audit<br/>Admin, Manager"]
        UsersP["/users<br/>Admin"]
    end

    subgraph Mob["App mobile"]
        MLogin["Login"] --> MDash["Dashboard"]
        MDash --> MFarms["Farms"] --> MZone["Zone"]
        MFarms --> MMembers["FarmMembers"]
        MDash --> MSeasons["Seasons"] --> MSeasonD["SeasonDetail"]
        MDash --> MAlerts["Alerts"]
        MDash --> MAcc["Account"]
    end

    Login --> Dash
    Reg --> Dash
""")

# =====================================================================
# 2. CHỨC NĂNG & PHÂN QUYỀN
# =====================================================================
d("05-use-case", "Chức năng", "Sơ đồ use case",
  """
Tác nhân và chức năng chính. Vai trò hệ thống (Admin, Manager, User) quyết định phạm vi toàn cục;
vai trò trong từng nông trại (Owner, Worker, Viewer) quyết định quyền trên nông trại đó.
""", r"""
flowchart TB
    Viewer(["👤 Người xem<br/>Viewer"])
    Worker(["👤 Nhân công<br/>Worker"])
    Owner(["👤 Chủ trại<br/>Owner"])
    Manager(["👤 Manager"])
    Admin(["👤 Admin"])
    Device(["📟 Thiết bị IoT"])
    Guest(["👤 Khách hàng"])
    Clock(["⏱ Bộ hẹn giờ"])

    Worker -. "kế thừa" .-> Viewer
    Owner -. "kế thừa" .-> Worker
    Manager -. "là Owner của<br/>mọi nông trại" .-> Owner
    Admin -. "kế thừa" .-> Manager

    subgraph V["Xem"]
        direction LR
        UV1(["Xem số đo, biểu đồ realtime"])
        UV2(["Xem cảnh báo, vụ mùa, thu hoạch"])
    end
    subgraph W["Vận hành"]
        direction LR
        UW1(["Bật/tắt bơm, quạt, đèn, tưới thủ công"])
        UW2(["Ghi công việc, sản lượng thu hoạch"])
        UW3(["Xử lý cảnh báo"])
        UW4(["Tạo mã QR truy xuất"])
    end
    subgraph O["Quản lý nông trại"]
        direction LR
        UO1(["Quản lý khu vực, thành viên"])
        UO2(["Đăng ký thiết bị, cấp khoá API"])
        UO3(["Luật tự động, lịch tưới"])
        UO4(["Thu nhập, chi phí, báo cáo Excel/PDF"])
    end
    subgraph M["Toàn hệ thống"]
        direction LR
        UM1(["Danh mục cây trồng"])
        UM2(["Nhật ký thao tác"])
        UA1(["Quản lý người dùng<br/>(chỉ Admin)"])
    end
    subgraph A["Tự động"]
        direction LR
        UD1(["Gửi số đo, nhận lệnh"])
        UT1(["Chạy lịch tưới, tắt hết giờ,<br/>phát hiện mất kết nối"])
        UG1(["Tra cứu nguồn gốc"])
    end

    Viewer --> V
    Worker --> W
    Owner --> O
    Manager --> M
    Device --> UD1
    Clock --> UT1
    Guest --> UG1
""")

d("06-phan-quyen", "Chức năng", "Quyết định phân quyền theo nông trại",
  """
Logic của `AccessService`: Admin/Manager thấy mọi nông trại; người khác chỉ thấy nông trại mình sở hữu
hoặc là thành viên. Thao tác được phép tuỳ theo vai trò trong nông trại.
""", r"""
flowchart TD
    Start(["Yêu cầu tới dữ liệu<br/>của nông trại F"]) --> Auth{"Đã đăng nhập<br/>(JWT hợp lệ)?"}
    Auth -- "Không" --> E401["401 Chưa xác thực"]
    Auth -- "Có" --> Global{"Vai trò hệ thống<br/>Admin hoặc Manager?"}
    Global -- "Có" --> OwnerR["Coi như Owner<br/>trên mọi nông trại"]
    Global -- "Không" --> Own{"Là người tạo F?"}
    Own -- "Có" --> OwnerR
    Own -- "Không" --> Mem{"Là thành viên F?"}
    Mem -- "Không" --> E404["404 Không tìm thấy<br/>(không lộ sự tồn tại)"]
    Mem -- "Có" --> Role{"Vai trò trong F"}
    Role -- "Owner" --> OwnerR
    Role -- "Worker" --> WorkerR["Worker"]
    Role -- "Viewer" --> ViewerR["Viewer"]

    OwnerR --> P1["✔ Quản lý khu vực, thiết bị, thành viên<br/>✔ Luật tự động, lịch tưới<br/>✔ Thu nhập, chi phí, báo cáo"]
    OwnerR --> P2
    WorkerR --> P2["✔ Bật/tắt thiết bị, tưới thủ công<br/>✔ Ghi công việc, sản lượng<br/>✔ Xử lý cảnh báo<br/>✘ Giá bán, chi phí"]
    WorkerR --> P3
    ViewerR --> P3["✔ Xem số đo, biểu đồ, cảnh báo<br/>✘ Điều khiển, sửa dữ liệu"]
    OwnerR --> P3
""")

# =====================================================================
# 3. DỮ LIỆU
# =====================================================================
d("07-erd", "Dữ liệu", "Sơ đồ quan hệ thực thể (ERD)",
  """
Toàn bộ bảng trong `AppDbContext`. `FileAttachment` gắn với nhiều loại đối tượng qua cặp `OwnerType` + `OwnerId`
(không có khoá ngoại). `AuditLog` và `NotificationLog` chỉ lưu mã tham chiếu.
""", r"""
erDiagram
    USER ||--o{ FARM : "tạo"
    USER ||--o{ FARM_MEMBER : "tham gia"
    FARM ||--o{ FARM_MEMBER : "có"
    USER ||--o{ REFRESH_TOKEN : "có"
    USER ||--o{ PASSWORD_RESET_TOKEN : "có"
    FARM ||--o{ ZONE : "gồm"
    ZONE ||--o{ IOT_DEVICE : "lắp"
    IOT_DEVICE ||--o{ ACTUATOR : "điều khiển"
    ACTUATOR ||--o{ ACTUATOR_LOG : "ghi"
    IOT_DEVICE |o--o{ SENSOR_DATA : "gửi"
    ZONE |o--o{ SENSOR_DATA : "thuộc"
    ZONE ||--o{ ALERT : "phát sinh"
    IOT_DEVICE |o--o{ ALERT : "liên quan"
    ZONE ||--o{ AUTOMATION_RULE : "có"
    ACTUATOR ||--o{ AUTOMATION_RULE : "được điều khiển bởi"
    ZONE ||--o{ IRRIGATION_SCHEDULE : "có"
    ZONE ||--o{ IRRIGATION_LOG : "ghi"
    IRRIGATION_SCHEDULE |o--o{ IRRIGATION_LOG : "sinh"
    ZONE ||--o{ PLANTING_SEASON : "canh tác"
    CROP ||--o{ PLANTING_SEASON : "giống"
    PLANTING_SEASON ||--o{ FARM_ACTIVITY : "công việc"
    PLANTING_SEASON ||--o{ HARVEST_RECORD : "thu hoạch"
    ALERT |o--o{ NOTIFICATION_LOG : "đã gửi"

    USER {
        int Id PK
        string FullName
        string Email UK
        string Password "BCrypt"
        string Role "Admin, Manager, User"
        bool IsActive
        int FailedLoginCount
        datetime LockoutEndAt
        bool NotifyByEmail
        string TelegramChatId
        enum NotifyMinSeverity
    }
    FARM {
        int Id PK
        int UserId FK
        string Name
        string Location
        decimal Latitude
        decimal Longitude
    }
    FARM_MEMBER {
        int Id PK
        int FarmId FK
        int UserId FK
        enum Role "Owner, Worker, Viewer"
        int AddedByUserId
    }
    ZONE {
        int Id PK
        int FarmId FK
        string Name
        enum ZoneType
        string SoilType
        bool IsActive
    }
    IOT_DEVICE {
        int Id PK
        int ZoneId FK
        string DeviceCode UK
        string Name
        enum DeviceType "SensorStation, ActuatorController, Gateway"
        enum Status "Offline, Online, Maintenance, Error"
        string FirmwareVersion
        datetime LastPingAt
        string ApiKeyHash "SHA-256"
    }
    ACTUATOR {
        int Id PK
        int IotDeviceId FK
        string Name
        enum ActuatorType
        int ChannelPin "kênh relay"
        bool IsActive
        datetime AutoOffAt
    }
    ACTUATOR_LOG {
        int Id PK
        int ActuatorId FK
        bool TurnedOn
        enum Source "Manual, Schedule, Automation, AutoOff, Device"
        string TriggeredBy
        string Reason
    }
    SENSOR_DATA {
        int Id PK
        int IotDeviceId FK
        int ZoneId FK
        string DeviceCode
        decimal Temperature
        decimal Humidity
        decimal SoilMoisture
        decimal SoilPh
        decimal LightLux
        decimal Co2Ppm
        datetime RecordedAt
    }
    ALERT {
        int Id PK
        int ZoneId FK
        int IotDeviceId FK
        enum AlertType
        enum Severity "Info, Warning, Critical"
        string Title
        bool IsResolved
        string ResolvedBy
    }
    AUTOMATION_RULE {
        int Id PK
        int ZoneId FK
        int ActuatorId FK
        enum Metric
        enum Operator
        decimal Threshold
        bool TurnOn
        int DurationMinutes
        int CooldownMinutes
        datetime LastTriggeredAt
    }
    IRRIGATION_SCHEDULE {
        int Id PK
        int ZoneId FK
        string Title
        time StartTime
        int DurationMinutes
        string DaysOfWeek
        decimal SkipIfSoilMoistureAbove
        decimal SkipIfRainMm
        datetime LastRunAt
    }
    IRRIGATION_LOG {
        int Id PK
        int ZoneId FK
        int IrrigationScheduleId FK
        enum Source
        datetime StartedAt
        int DurationMinutes
        decimal WaterVolumeLiters
        string Notes
    }
    CROP {
        int Id PK
        string Name
        decimal OptimalTempMin
        decimal OptimalTempMax
        decimal OptimalHumidityMin
        decimal OptimalHumidityMax
        decimal OptimalSoilMoistureMin
        decimal OptimalPhMin
        int GrowthDurationDays
    }
    PLANTING_SEASON {
        int Id PK
        int ZoneId FK
        int CropId FK
        string SeasonCode UK
        datetime StartDate
        datetime ExpectedHarvestDate
        enum Status
        decimal EstimatedYieldKg
        decimal ActualYieldKg
    }
    FARM_ACTIVITY {
        int Id PK
        int PlantingSeasonId FK
        enum ActivityType
        datetime PerformedAt
        string Material
        decimal Quantity
        decimal Cost
    }
    HARVEST_RECORD {
        int Id PK
        int PlantingSeasonId FK
        datetime HarvestDate
        decimal QuantityKg
        string QualityGrade
        decimal UnitPrice
        string TraceCode UK
    }
    REFRESH_TOKEN {
        int Id PK
        int UserId FK
        string TokenHash
        datetime ExpiresAt
        datetime RevokedAt
    }
    PASSWORD_RESET_TOKEN {
        int Id PK
        int UserId FK
        string TokenHash
        datetime ExpiresAt
        datetime UsedAt
    }
    NOTIFICATION_LOG {
        int Id PK
        int AlertId FK
        int UserId
        enum Channel "Email, Telegram"
        bool Success
    }
    FILE_ATTACHMENT {
        int Id PK
        enum OwnerType "Farm, Zone, Crop, Season, Activity, Harvest, User"
        int OwnerId
        enum Kind "Image, Document"
        string StorageKey
        string ContentType
        long SizeBytes
    }
    AUDIT_LOG {
        long Id PK
        int UserId
        string Action
        string EntityType
        string EntityId
        string Changes "JSON"
        string IpAddress
    }
""")

# =====================================================================
# 4. LUỒNG XỬ LÝ (SEQUENCE)
# =====================================================================
d("08-dang-nhap-refresh", "Luồng xử lý", "Đăng nhập, làm mới token và khoá tài khoản",
  """
Access token (JWT) sống ngắn; refresh token được lưu dạng băm và **xoay vòng** mỗi lần dùng.
Nếu một refresh token đã thu hồi bị dùng lại (dấu hiệu bị đánh cắp), mọi phiên của người dùng bị thu hồi.
""", r"""
sequenceDiagram
    autonumber
    actor U as Người dùng
    participant C as Web / App
    participant A as AuthController
    participant S as AuthService
    participant DB as CSDL

    U->>C: Nhập email, mật khẩu
    C->>A: POST /api/auth/login (rate limit "auth")
    A->>S: LoginAsync
    S->>DB: Tìm User theo email
    alt Đang bị khoá (LockoutEndAt > now)
        S-->>C: 401 "Tài khoản tạm khoá ... phút"
    else Sai mật khẩu
        S->>DB: FailedLoginCount++ (đủ ngưỡng → đặt LockoutEndAt)
        S-->>C: 401
    else Đúng
        S->>DB: Reset bộ đếm, LastLoginAt, lưu RefreshToken (băm SHA-256)
        S-->>C: accessToken (JWT) + refreshToken
    end

    Note over C: Gọi API kèm Authorization: Bearer JWT

    C->>A: POST /api/auth/refresh khi JWT hết hạn
    A->>S: RefreshAsync(token)
    S->>DB: Tìm token theo băm
    alt Token đã bị thu hồi (dùng lại)
        S->>DB: Thu hồi TẤT CẢ refresh token của user
        S-->>C: 401 → đăng nhập lại
    else Hợp lệ
        S->>DB: Thu hồi token cũ, tạo token mới
        S-->>C: JWT mới + refresh token mới
    end
""")

d("09-telemetry-pipeline", "Luồng xử lý", "Thiết bị gửi số đo (pipeline xử lý cảm biến)",
  """
Luồng chính của hệ thống, trong `SensorProcessingService.IngestAsync`. Mọi thay đổi được lưu trong một lần
`SaveChangesAsync`; sau đó mới đẩy realtime và đưa cảnh báo vào hàng đợi gửi thông báo.
Phản hồi trả về luôn kèm trạng thái mong muốn của các relay thuộc chính thiết bị đó.
""", r"""
sequenceDiagram
    autonumber
    participant E as ESP32 / Wokwi
    participant G as DeviceGatewayController
    participant D as IotDeviceService
    participant P as SensorProcessingService
    participant T as ThresholdEvaluator<br/>+ AlertRaiser
    participant AC as ActuatorControlService
    participant DB as CSDL
    participant H as SignalR FarmHub
    participant Q as NotificationQueue

    E->>G: POST /api/device-gateway/telemetry<br/>X-Device-Code, X-Device-Key, {temp, hum, soil, ...}
    G->>D: AuthenticateAsync(code, key)
    D->>DB: So SHA-256(key) với ApiKeyHash
    alt Sai mã hoặc khoá
        G-->>E: 401
    end
    G->>P: IngestAsync(device, telemetry)
    P->>DB: 1. Thêm SensorData
    P->>P: 2. LastPingAt = now<br/>Offline → Online, đóng cảnh báo mất kết nối
    P->>DB: Lấy cây trồng của vụ đang Growing/Harvesting
    P->>T: 3. So với ngưỡng tối ưu của cây
    T->>DB: Bỏ qua nếu đã có cảnh báo cùng loại chưa xử lý (chống spam)
    T-->>P: Cảnh báo mới
    P->>DB: 4. Lấy luật tự động đang bật của khu vực
    loop Mỗi luật thoả điều kiện, hết thời gian chờ, relay chưa ở trạng thái đích
        P->>AC: Apply(actuator, bật/tắt, Automation, thời lượng)
        AC->>DB: IsActive, AutoOffAt, ActuatorLog
        P->>DB: IrrigationLog (nếu là bơm/van)
    end
    P->>DB: SaveChangesAsync (1 giao dịch)
    P-)H: sensorData, alertCreated, deviceStatusChanged, actuatorChanged
    P-)Q: Enqueue(alertId)
    P->>DB: Lệnh cho các relay của thiết bị
    G-->>E: 200 {sensorDataId, alertsCreated, rulesTriggered, commands[]}
    E->>E: Bật/tắt relay theo commands[].channelPin
""")

d("10-dieu-khien-thu-cong", "Luồng xử lý", "Bật/tắt thiết bị từ web và ESP32 nhận lệnh",
  """
Máy chủ không đẩy lệnh tới thiết bị. Thiết bị tự hỏi lệnh mỗi vài giây qua heartbeat
(firmware Wokwi: 3 giây), nên hoạt động được sau NAT và không cần mở cổng ở hiện trường.
""", r"""
sequenceDiagram
    autonumber
    actor W as Worker / Owner
    participant UI as Web / App
    participant API as ActuatorsController
    participant AC as ActuatorControlService
    participant DB as CSDL
    participant H as SignalR
    participant E as ESP32

    W->>UI: Bấm "Bật bơm 15 phút"
    UI->>API: POST /api/actuators/{id}/control {turnOn, durationMinutes}
    API->>API: Kiểm tra quyền vận hành (Worker trở lên)
    API->>AC: Apply(..., Manual, user, 15 phút)
    AC->>DB: IsActive = true, AutoOffAt = now + 15', ActuatorLog
    AC-)H: actuatorChanged
    H-)UI: Mọi người đang xem khu vực thấy cập nhật ngay
    API-->>UI: 200

    loop Mỗi 3 giây
        E->>API: POST /api/device-gateway/heartbeat
        API->>DB: LastPingAt, Online
        API-->>E: commands[] (kênh 1: bật, AutoOffAt)
        E->>E: Đóng relay kênh 1
    end

    Note over DB: 15 phút sau, IrrigationSchedulerWorker<br/>thấy AutoOffAt đã qua → tắt (Source = AutoOff)
    E->>API: heartbeat
    API-->>E: commands[] (kênh 1: tắt)
    E->>E: Mở relay kênh 1

    Note over E: Mất kết nối máy chủ quá 60 giây<br/>→ firmware tự tắt mọi relay (failsafe)
""")

d("11-thong-bao-canh-bao", "Luồng xử lý", "Gửi cảnh báo qua email và Telegram",
  """
Gửi thông báo chạy ở nền để không làm chậm phản hồi cho thiết bị. Người nhận là chủ và thành viên
nông trại có mức cảnh báo tối thiểu phù hợp; cảnh báo Critical gửi thêm cho Admin và Manager.
""", r"""
sequenceDiagram
    autonumber
    participant P as SensorProcessing /<br/>DeviceHealthService
    participant Q as NotificationQueue<br/>(Channel trong bộ nhớ)
    participant W as NotificationWorker
    participant N as NotificationDispatcher
    participant DB as CSDL
    participant M as SMTP
    participant T as Telegram

    P-)Q: Enqueue(alertId)
    W->>Q: ReadAllAsync (chờ liên tục)
    Q-->>W: alertId
    W->>N: DispatchAlertAsync(alertId)
    N->>DB: Lấy cảnh báo + người nhận<br/>(IsActive, NotifyMinSeverity ≤ mức cảnh báo)
    loop Mỗi người nhận
        opt NotifyByEmail và đã cấu hình SMTP
            N->>M: Gửi email HTML
            N->>DB: NotificationLog (Email, thành công/lỗi)
        end
        opt Có TelegramChatId và đã cấu hình bot
            N->>T: sendMessage
            N->>DB: NotificationLog (Telegram, thành công/lỗi)
        end
    end
""")

d("12-truy-xuat-qr", "Luồng xử lý", "Truy xuất nguồn gốc bằng mã QR",
  """
Mỗi lần thu hoạch có thể sinh một mã truy xuất ngẫu nhiên. Khách quét QR trên bao bì để mở trang công khai
(không cần đăng nhập, có rate limit), trang chỉ hiện thông tin canh tác, không hiện giá và chi phí.
""", r"""
sequenceDiagram
    autonumber
    actor O as Owner / Worker
    participant UI as Web
    participant API as HarvestTraceController
    participant TS as TraceabilityService
    participant DB as CSDL
    actor K as Khách hàng
    participant TR as TraceController

    O->>UI: Mở lần thu hoạch → "Tạo mã QR"
    UI->>API: GET /api/harvest-records/{id}/trace
    API->>TS: EnsureCodeAsync(id)
    TS->>DB: Sinh TraceCode ngẫu nhiên nếu chưa có
    API-->>UI: code, publicUrl, qrImageUrl
    UI->>API: GET /api/harvest-records/{id}/qr
    API-->>UI: Ảnh QR (PNG)
    O->>O: In tem dán bao bì

    K->>TR: Quét QR → GET /trace/{code} (rate limit "public")
    TR->>TS: Kiểm tra định dạng mã, tra cứu
    TS->>DB: Thu hoạch → vụ mùa → cây trồng → khu vực → nông trại,<br/>nhật ký công việc, ảnh đính kèm
    TR-->>K: Trang HTML: giống cây, ngày gieo/thu, phân bón,<br/>thuốc BVTV, ảnh (không có giá, chi phí)
""")

# =====================================================================
# 5. HOẠT ĐỘNG (ACTIVITY)
# =====================================================================
d("13-lich-tuoi", "Hoạt động", "Chạy lịch tưới thông minh",
  """
`IrrigationSchedulerWorker` chạy mỗi `SchedulerIntervalSeconds` (mặc định 30 giây): trước hết tắt thiết bị
hết giờ, sau đó xét từng lịch tưới đến hạn. Lượt bị lỡ quá lâu (máy chủ tắt) không chạy bù.
""", r"""
flowchart TD
    Tick(["Mỗi 30 giây"]) --> Off["ProcessAutoOffAsync:<br/>tắt relay có AutoOffAt ≤ now<br/>(ActuatorLog Source = AutoOff)"]
    Off --> Loop{"Còn lịch tưới<br/>đang bật?"}
    Loop -- "Hết" --> Done(["Chờ lượt sau"])
    Loop -- "Còn" --> Day{"Hôm nay thuộc<br/>DaysOfWeek?"}
    Day -- "Không" --> Loop
    Day -- "Có" --> Due{"Đã tới StartTime<br/>và chưa quá hạn chót?"}
    Due -- "Không" --> Loop
    Due -- "Có" --> Ran{"Lượt này đã chạy?<br/>(LastRunAt)"}
    Ran -- "Rồi" --> Loop
    Ran -- "Chưa" --> Soil{"Có SkipIfSoilMoistureAbove<br/>và số đo đất gần đây ≥ ngưỡng?"}
    Soil -- "Có" --> Skip1["Ghi nhật ký: bỏ qua vì đất đủ ẩm"] --> Mark
    Soil -- "Không" --> Rain{"Có SkipIfRainMm,<br/>khu vực ngoài trời có toạ độ?"}
    Rain -- "Có" --> Meteo["Open-Meteo: mưa gần đây + dự báo"]
    Meteo --> RainQ{"Lượng mưa ≥ ngưỡng?"}
    RainQ -- "Có" --> Skip2["Ghi nhật ký: hoãn vì mưa"] --> Mark
    RainQ -- "Không / lỗi mạng" --> Start
    Rain -- "Không" --> Start["IrrigationEngine.StartAsync:<br/>bật mọi bơm/van của khu vực N phút,<br/>IrrigationLog, sự kiện irrigationStarted"]
    Start --> Mark["LastRunAt = lượt này"] --> Loop
""")

d("14-luat-tu-dong", "Hoạt động", "Đánh giá luật tự động khi có số đo mới",
  """
Ví dụ luật mẫu: *Độ ẩm đất < 50% → bật bơm 10 phút, chờ 60 phút giữa hai lần*.
Thời gian chờ (cooldown) tránh bật/tắt liên tục khi số đo dao động quanh ngưỡng.
""", r"""
flowchart TD
    In(["Số đo mới của khu vực Z"]) --> Rules["Lấy luật IsEnabled của Z"]
    Rules --> Each{"Còn luật?"}
    Each -- "Hết" --> Save(["SaveChanges, đẩy realtime,<br/>trả commands cho thiết bị"])
    Each -- "Còn" --> Val{"Số đo có chỉ số<br/>mà luật dùng?"}
    Val -- "Không" --> Each
    Val -- "Có" --> Cmp{"giá trị (>, ≥, <, ≤) ngưỡng?"}
    Cmp -- "Không" --> Each
    Cmp -- "Có" --> Cool{"Còn trong thời gian chờ?<br/>LastTriggeredAt + Cooldown > now"}
    Cool -- "Có" --> Each
    Cool -- "Không" --> Same{"Relay đã ở trạng thái đích?"}
    Same -- "Có" --> Each
    Same -- "Không" --> Act["Bật/tắt relay<br/>AutoOffAt = now + DurationMinutes<br/>ActuatorLog (Automation, lý do)"]
    Act --> Irr{"Bật bơm hoặc van?"}
    Irr -- "Có" --> Log["Thêm IrrigationLog"] --> Upd
    Irr -- "Không" --> Upd["LastTriggeredAt = now"] --> Each
""")

d("15-tac-vu-nen", "Hoạt động", "Các tác vụ nền",
  """
Ba `BackgroundService` chạy cùng API (bật/tắt bằng `SmartFarm:EnableBackgroundJobs`).
""", r"""
flowchart LR
    subgraph W1["IrrigationSchedulerWorker · mỗi 30 giây"]
        A1["Tắt relay hết giờ"] --> A2["Chạy lịch tưới đến hạn"]
    end
    subgraph W2["DeviceMonitorWorker · mỗi 1 phút"]
        B1["Thiết bị Online quá<br/>DeviceOfflineAfterMinutes không ping<br/>→ Offline + cảnh báo Critical"]
        B2["Mỗi ngày: xoá SensorData quá<br/>SensorDataRetentionDays, token hết hạn,<br/>nhật ký thông báo cũ"]
    end
    subgraph W3["NotificationWorker · liên tục"]
        C1["Đọc hàng đợi alertId<br/>→ email, Telegram"]
    end
    W1 --> DB[("CSDL")]
    W2 --> DB
    W3 --> DB
    W1 -. "irrigationStarted,<br/>actuatorChanged" .-> H["SignalR"]
    W2 -. "deviceStatusChanged,<br/>alertCreated" .-> H
    W2 -- "Enqueue" --> C1
""")

# =====================================================================
# 6. TRẠNG THÁI
# =====================================================================
d("16-trang-thai-thiet-bi", "Trạng thái", "Trạng thái thiết bị IoT",
  """
Thiết bị mới đăng ký ở trạng thái Offline cho tới khi gửi heartbeat hoặc số đo đầu tiên.

- **Online → Offline:** `DeviceMonitorWorker` thấy không có tín hiệu quá `DeviceOfflineAfterMinutes` (mặc định 10 phút) và tạo cảnh báo Critical. Cảnh báo này tự đóng khi thiết bị gửi dữ liệu lại.
- **Maintenance:** không bật được relay, lịch tưới bỏ qua thiết bị.
- Nút **Xoá dữ liệu cảm biến** cũng đưa thiết bị về Offline.
""", r"""
stateDiagram-v2
    direction LR
    [*] --> Offline: Đăng ký
    Offline --> Online: Heartbeat / số đo
    Error --> Online: Gửi dữ liệu lại
    Online --> Offline: Mất tín hiệu quá 10 phút
    Offline --> Maintenance: Bật bảo trì
    Online --> Maintenance: Bật bảo trì
    Maintenance --> Offline: Tắt bảo trì
    Offline --> [*]: Xoá thiết bị
""")

d("17-trang-thai-vu-mua", "Trạng thái", "Vòng đời vụ mùa",
  """
Chuyển trạng thái được kiểm tra trong `PlantingSeasonService`; trạng thái Completed và Failed là cuối.
Ghi nhận thu hoạch đầu tiên tự chuyển vụ từ Growing sang Harvesting.
""", r"""
stateDiagram-v2
    [*] --> Planned: Tạo vụ
    Planned --> Growing: Bắt đầu gieo trồng
    Planned --> Failed: Huỷ
    Growing --> Harvesting: Ghi lần thu hoạch đầu tiên<br/>hoặc chuyển tay
    Growing --> Completed: Kết thúc
    Growing --> Failed: Mất mùa
    Harvesting --> Completed: Kết thúc<br/>(ActualHarvestDate, ActualYieldKg)
    Harvesting --> Failed: Mất mùa
    Completed --> [*]
    Failed --> [*]

    note right of Growing
        Chỉ vụ Growing/Harvesting
        được dùng để so ngưỡng
        cây trồng khi có số đo
    end note
""")

d("18-trang-thai-canh-bao", "Trạng thái", "Vòng đời cảnh báo",
  """
- Ngay khi tạo: đẩy SignalR `alertCreated` và đưa vào hàng đợi gửi email/Telegram.
- `AlertRaiser` bỏ qua vi phạm lặp lại (cùng loại, cùng khu vực/thiết bị, chưa xử lý) trong `AlertDeduplicationMinutes` (mặc định 60 phút) để không spam.
- **Người dùng xử lý:** lưu `ResolvedBy`, `ResolvedAt`. **Thiết bị kết nối lại:** chỉ áp dụng cho cảnh báo `DeviceOffline`, tự đóng.
""", r"""
stateDiagram-v2
    direction LR
    state "Chưa xử lý" as Moi
    state "Đã xử lý" as Xong
    [*] --> Moi: Vượt ngưỡng cây trồng<br/>hoặc mất kết nối
    Moi --> Xong: Người dùng xử lý
    Moi --> Xong: Thiết bị kết nối lại
    Xong --> [*]
    Moi --> [*]: Xoá dữ liệu cảm biến
""")

d("19-trang-thai-relay", "Trạng thái", "Trạng thái một relay (bơm, quạt, đèn)",
  """
Trạng thái mong muốn lưu ở máy chủ (`Actuator.IsActive`, `AutoOffAt`); thiết bị chỉ làm theo khi hỏi lệnh.

- **Bật có thời lượng:** thủ công kèm số phút, luật tự động có `DurationMinutes`, hoặc lịch tưới.
- **Hết giờ:** `IrrigationSchedulerWorker` tắt khi qua `AutoOffAt` (ghi `ActuatorLog` nguồn `AutoOff`).
- **Tắt:** thủ công, luật có hành động tắt, hoặc nút Xoá dữ liệu cảm biến.
""", r"""
stateDiagram-v2
    direction LR
    state "Tắt" as Tat
    state "Bật có hẹn giờ" as BatHen
    state "Bật liên tục" as Bat
    [*] --> Tat
    Tat --> BatHen: Bật có thời lượng
    Tat --> Bat: Bật không thời lượng
    BatHen --> Tat: Hết giờ / tắt
    Bat --> Tat: Tắt
""")

# =====================================================================
# 7. PHẦN CỨNG
# =====================================================================
d("20-mach-esp32", "Phần cứng", "Sơ đồ mạch ESP32 (bản Wokwi)",
  """
Khớp với `firmware/wokwi_smartfarm/diagram.json`. Trên mạch thật, 4 LED thay bằng module relay 4 kênh
và biến trở thay bằng cảm biến độ ẩm đất điện dung.
""", r"""
flowchart LR
    subgraph S["Cảm biến · nguồn 3V3, GND chung"]
        direction TB
        DHT["DHT22<br/>nhiệt độ, độ ẩm KK"]
        POT["Biến trở<br/>độ ẩm đất 0–100%"]
        LDR["Cảm biến quang<br/>ánh sáng (lux)"]
    end

    subgraph ESP["ESP32 DevKit C v4"]
        direction TB
        G15["GPIO 15"]
        G34["GPIO 34 · ADC"]
        G35["GPIO 35 · ADC"]
        G26["GPIO 26"]
        G27["GPIO 27"]
        G25["GPIO 25"]
        G33["GPIO 33"]
        WIFI["Wi-Fi"]
    end

    subgraph R["Đầu ra · điện trở 220Ω, cực âm về GND"]
        direction TB
        L1["LED 1 · Bơm · kênh 1"]
        L2["LED 2 · Van nhỏ giọt · kênh 2"]
        L3["LED 3 · Quạt · kênh 3"]
        L4["LED 4 · Đèn · kênh 4"]
    end

    DHT -- "SDA" --> G15
    POT -- "SIG" --> G34
    LDR -- "AO" --> G35
    G26 --> L1
    G27 --> L2
    G25 --> L3
    G33 --> L4
    WIFI -- "HTTPS · số đo 10s, hỏi lệnh 3s" --> API["Smart Farm API<br/>/api/device-gateway"]
""")

d("21-vong-lap-firmware", "Phần cứng", "Vòng lặp firmware ESP32",
  """
Logic của `firmware/wokwi_smartfarm/sketch.ino` (bản thật trong `firmware/esp32_smartfarm` tương tự, chu kỳ dài hơn).
""", r"""
flowchart TD
    Boot(["Khởi động"]) --> Setup["Tắt mọi relay<br/>khởi tạo DHT22, ADC 12 bit<br/>kết nối Wi-Fi"]
    Setup --> Loop{"loop() mỗi 100 ms"}
    Loop --> Wifi{"Mất Wi-Fi?"}
    Wifi -- "Có" --> Reconnect["Kết nối lại"] --> Loop
    Wifi -- "Không" --> Poll{"Đủ 3 giây<br/>từ lần hỏi lệnh trước?"}
    Poll -- "Có" --> HB["POST heartbeat<br/>(firmware, IP)"] --> Apply1["Áp lệnh commands[]<br/>theo channelPin"] --> Tel
    Poll -- "Không" --> Tel{"Đủ 10 giây<br/>từ lần gửi số đo trước?"}
    Tel -- "Có" --> Read["Đọc DHT22, biến trở, cảm biến quang"] --> Ok{"Đọc DHT22 được?"}
    Ok -- "Không" --> Fail
    Ok -- "Có" --> Send["POST telemetry"] --> Apply2["Áp lệnh commands[]"] --> Fail
    Tel -- "Không" --> Fail{"Quá 60 giây không có<br/>phản hồi 200 từ máy chủ?"}
    Fail -- "Có" --> Safe["FAILSAFE: tắt mọi relay"] --> Loop
    Fail -- "Không" --> Loop
""")


# =====================================================================
GROUPS = ["Kiến trúc", "Chức năng", "Dữ liệu", "Luồng xử lý", "Hoạt động", "Trạng thái", "Phần cứng"]


def main() -> None:
    src = HERE / "src"
    src.mkdir(exist_ok=True)
    for old in src.glob("*.mmd"):
        old.unlink()
    for slug, *_rest, code in DIAGRAMS:
        (src / f"{slug}.mmd").write_text(code + "\n", encoding="utf-8")

    out = [
        "# Sơ đồ hệ thống Smart Farm",
        "",
        f"{len(DIAGRAMS)} sơ đồ vẽ bằng [Mermaid](https://mermaid.js.org), GitHub hiển thị trực tiếp trong trang này.",
        "Ảnh để chèn vào báo cáo, slide: [`svg/`](svg/) (vector) và [`png/`](png/) (ảnh độ phân giải cao, hợp với Word).",
        "",
        "> File này được sinh tự động. Sửa sơ đồ trong [`diagrams.py`](diagrams.py), chạy",
        "> `python3 docs/diagrams/diagrams.py` rồi `docs/diagrams/build.sh` để cập nhật SVG.",
        "",
        "## Mục lục",
        "",
    ]
    n = 0
    for g in GROUPS:
        out.append(f"**{g}**")
        out.append("")
        for slug, group, title, *_ in DIAGRAMS:
            if group == g:
                n += 1
                out.append(f"{n}. [{title}](#{slug})")
        out.append("")
    n = 0
    for g in GROUPS:
        out += ["---", "", f"## {g}", ""]
        for slug, group, title, desc, code in DIAGRAMS:
            if group != g:
                continue
            n += 1
            out += [
                f'<a id="{slug}"></a>',
                "",
                f"### {n}. {title}",
                "",
                desc,
                "",
                "```mermaid",
                code,
                "```",
                "",
                f"<sub>Nguồn: [`src/{slug}.mmd`](src/{slug}.mmd) · Ảnh: [SVG](svg/{slug}.svg), [PNG](png/{slug}.png)</sub>",
                "",
            ]
    (HERE / "README.md").write_text("\n".join(out), encoding="utf-8")
    print(f"Wrote {len(DIAGRAMS)} diagrams")


if __name__ == "__main__":
    main()
