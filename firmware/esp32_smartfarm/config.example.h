// Sao chép thành config.h (đã nằm trong .gitignore) rồi điền giá trị thật.
#pragma once

// Wokwi: dùng Wi-Fi ảo "Wokwi-GUEST", không mật khẩu.
#define WIFI_SSID      "Wokwi-GUEST"
#define WIFI_PASSWORD  ""

// Wokwi (VS Code + private gateway): host.wokwi.internal trỏ về máy tính đang chạy API.
// Mạch thật: dùng IP LAN của máy chạy API, ví dụ http://192.168.1.10:5153
#define SERVER_URL     "http://host.wokwi.internal:5153"

#define DEVICE_CODE    "WOKWI-ESP32-01"
#define DEVICE_KEY     "PASTE_API_KEY_HERE"

// Gửi số đo mỗi bao nhiêu giây (mạch thật nên để 60)
#define TELEMETRY_SECONDS 15
