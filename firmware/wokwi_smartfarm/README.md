# Giả lập ESP32 trên Wokwi

Chạy firmware Smart Farm trên ESP32 ảo trong trình duyệt ([wokwi.com](https://wokwi.com)), không cần phần cứng.

> **Cách nhanh nhất:** trên web Smart Farm, mở **Mô phỏng IoT → tab ESP32 ảo (Wokwi)** (`/simulator?tab=wokwi`). Trang đó điền sẵn địa chỉ máy chủ, mã thiết bị và khoá vào `sketch.ino`, có nút sao chép từng file và báo ngay khi ESP32 ảo kết nối được. Phần dưới đây là hướng dẫn làm tay.

Mạch gồm:

| Linh kiện ảo | Chân | Vai trò |
|---|---|---|
| DHT22 | GPIO 15 | Nhiệt độ, độ ẩm không khí (bấm vào cảm biến khi đang chạy để chỉnh) |
| Biến trở | GPIO 34 | Độ ẩm đất: vặn trái = khô, vặn phải = ướt |
| Cảm biến quang | GPIO 35 | Ánh sáng (lux) |
| 4 LED | GPIO 26, 27, 25, 33 | Relay kênh 1–4: bơm, van nhỏ giọt, quạt, đèn |

## 1. Máy chủ phải truy cập được từ Internet

ESP32 ảo chạy trên máy chủ của Wokwi, nên **không gọi được `localhost`** của bạn. Chọn một trong hai cách:

- Dùng máy chủ đã deploy (ví dụ `https://farm.ten-mien.vn`).
- Hoặc mở đường hầm tạm từ máy đang chạy API (miễn phí, không cần tài khoản):

  ```bash
  cloudflared tunnel --url http://localhost:5153
  ```

  Lệnh in ra một địa chỉ dạng `https://xxxx.trycloudflare.com`. Địa chỉ này đổi mỗi lần chạy lại.

## 2. Lấy mã thiết bị và khoá API

Với dữ liệu mẫu, dùng **`DEV-A1-002`** (bộ điều khiển nhà kính A1). Thiết bị này đang giữ 4 thiết bị chấp hành ở kênh 1–4, khớp với 4 LED, và khu vực A1 có sẵn luật “Đất khô thì bật bơm”.

Lấy khoá: đăng nhập web → **Mô phỏng IoT** → chọn `DEV-A1-002` → **Cấp khoá mới** → bấm biểu tượng con mắt để xem và chép khoá. Hoặc dùng nút cấp lại khoá ở danh sách thiết bị trong trang nông trại.

Thiết bị của riêng bạn: tạo thiết bị loại **Gateway** (vừa đo vừa điều khiển), rồi thêm bơm/van/quạt/đèn vào thiết bị đó với kênh 1–4.

### Xoá dữ liệu giả trước khi demo

Từ bản này, dữ liệu mẫu **không còn** số đo và cảnh báo giả: thiết bị bắt đầu ở trạng thái Offline và chỉ có dữ liệu khi ESP32 (thật hoặc Wokwi) gửi lên. Muốn có lại dữ liệu giả để xem giao diện, đặt `SmartFarm:SeedDemoTelemetry=true`.

CSDL đã có dữ liệu giả từ trước: vào trang nông trại → tab **Thiết bị** → **Xoá dữ liệu cảm biến**. Thao tác này xoá mọi số đo, cảnh báo, nhật ký bật/tắt và nhật ký tưới của nông trại, tắt thiết bị chấp hành, đưa thiết bị về Offline và đặt lại thời gian chờ của luật tự động. Hoặc gọi API:

```bash
curl -X POST "https://<máy-chủ>/api/iot-devices/reset-data?farmId=1" -H "Authorization: Bearer <token>"
```

## 3. Tạo dự án trên Wokwi

1. Vào [wokwi.com](https://wokwi.com) → **New Project** → **ESP32**.
2. Dán nội dung `sketch.ino` vào tab `sketch.ino`.
3. Dán nội dung `diagram.json` vào tab `diagram.json`.
4. Bấm mũi tên cạnh tab → **New file…** → đặt tên `libraries.txt` → dán nội dung file cùng tên.
5. Sửa 3 dòng cấu hình đầu `sketch.ino`: `SERVER_URL`, `DEVICE_CODE`, `DEVICE_KEY`.
6. Bấm ▶ để chạy. Cửa sổ Serial hiện số đo gửi đi và phản hồi của máy chủ.

## 4. Kịch bản demo

| Thao tác trên Wokwi | Kết quả |
|---|---|
| Vặn biến trở sang trái (đất < 50%) | Lần gửi kế tiếp, luật “Đất khô” kích hoạt, **LED Bơm sáng**, tự tắt sau 10 phút |
| Bấm DHT22, kéo nhiệt độ lên 35°C | Luật “Nóng thì bật quạt” bật **LED Quạt**, web hiện cảnh báo |
| Bật/tắt bơm trên trang khu vực của web | LED đổi trong vòng ~3 giây (ESP32 hỏi lệnh mỗi 3 giây) |
| Dừng máy chủ hoặc đường hầm | Sau 60 giây ESP32 tự tắt mọi relay (failsafe) |

Mở trang khu vực **Khu nhà kính A1** trên web ở cửa sổ bên cạnh để thấy biểu đồ và cảnh báo cập nhật realtime.

> Luật bơm mẫu có thời gian chờ 60 phút giữa hai lần kích hoạt. Muốn demo lại ngay, giảm thời gian chờ của luật trong tab **Tự động hoá** của khu vực.
