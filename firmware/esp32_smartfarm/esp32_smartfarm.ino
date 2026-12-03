/*
 * Smart Farm - Firmware mẫu cho ESP32
 * ------------------------------------
 * - Đọc DHT22 (nhiệt độ, độ ẩm không khí) + cảm biến độ ẩm đất điện dung (analog)
 * - Gửi số đo lên /api/device-gateway/telemetry mỗi TELEMETRY_INTERVAL_MS
 * - Nhận trạng thái mong muốn của relay trong phản hồi và bật/tắt theo channelPin
 * - Heartbeat định kỳ để server biết thiết bị còn sống
 * - AN TOÀN: mất kết nối server quá FAILSAFE_MS => tắt toàn bộ relay (tránh bơm chạy mãi)
 *
 * Thư viện (Arduino Library Manager): "DHT sensor library" (Adafruit), "ArduinoJson" v7
 * Một thiết bị có thể vừa là trạm cảm biến vừa là bộ điều khiển: đăng ký loại Gateway trên server.
 */
#include <WiFi.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>
#include <ArduinoJson.h>
#include <DHT.h>

// ======== CẤU HÌNH ========
// Giá trị thật (Wi-Fi, khóa API) đặt trong config.h – file này KHÔNG commit (xem config.example.h).
#if __has_include("config.h")
#include "config.h"
#endif
#ifndef WIFI_SSID
#define WIFI_SSID      "YOUR_WIFI"
#endif
#ifndef WIFI_PASSWORD
#define WIFI_PASSWORD  "YOUR_WIFI_PASSWORD"
#endif
#ifndef SERVER_URL
#define SERVER_URL     "https://farm.example.com"   // không có dấu / ở cuối
#endif
#ifndef DEVICE_CODE
#define DEVICE_CODE    "DEV-A1-001"                 // mã đã đăng ký trên server
#endif
#ifndef DEVICE_KEY
#define DEVICE_KEY     "PASTE_API_KEY_HERE"         // khóa API nhận khi đăng ký thiết bị
#endif
#ifndef TELEMETRY_SECONDS
#define TELEMETRY_SECONDS 60
#endif
const char* FIRMWARE = "esp32-1.0.0";

#define DHT_PIN        4
#define DHT_TYPE       DHT22
#define SOIL_PIN       34          // ADC
#define SOIL_DRY_RAW   3200        // giá trị ADC khi đất khô hoàn toàn (hiệu chỉnh thực tế)
#define SOIL_WET_RAW   1300        // giá trị ADC khi cảm biến ngâm nước

// channelPin trên server  ->  chân GPIO điều khiển relay
const int RELAY_CHANNELS[] = { 1, 2, 3, 4 };
const int RELAY_GPIOS[]    = { 26, 27, 25, 33 };
const int RELAY_COUNT      = 4;
const bool RELAY_ACTIVE_LOW = true; // đa số module relay kích mức thấp

const unsigned long TELEMETRY_INTERVAL_MS = TELEMETRY_SECONDS * 1000UL;
const unsigned long COMMAND_POLL_MS       = 10UL * 1000;  // hỏi lệnh nhanh hơn để bật/tắt tay phản hồi sớm
const unsigned long FAILSAFE_MS           = 5UL * 60 * 1000;
// ==========================

DHT dht(DHT_PIN, DHT_TYPE);
unsigned long lastTelemetry = 0, lastPoll = 0, lastServerOk = 0;
bool firstTelemetry = true;

void setRelay(int index, bool on) {
  digitalWrite(RELAY_GPIOS[index], (on ^ RELAY_ACTIVE_LOW) ? HIGH : LOW);
}

void allRelaysOff() {
  for (int i = 0; i < RELAY_COUNT; i++) setRelay(i, false);
}

void applyCommands(JsonArrayConst commands) {
  for (JsonObjectConst c : commands) {
    int channel = c["channelPin"] | -1;
    bool active = c["isActive"] | false;
    for (int i = 0; i < RELAY_COUNT; i++)
      if (RELAY_CHANNELS[i] == channel) setRelay(i, active);
  }
}

// Giữ một kết nối TLS dùng lại cho mọi request (keep-alive): bắt tay TLS rất nặng với ESP32,
// tạo mới mỗi lần dễ lỗi/timeout (nhất là khi mô phỏng trên Wokwi).
WiFiClientSecure secureClient;
WiFiClient plainClient;
HTTPClient http;

int requestOnce(const char* method, const char* path, const String& body, JsonDocument& response) {
  String url = String(SERVER_URL) + path;
  bool ok = url.startsWith("https") ? http.begin(secureClient, url) : http.begin(plainClient, url);
  if (!ok) return -1;
  http.setReuse(true);
  http.setTimeout(15000);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("X-Device-Code", DEVICE_CODE);
  http.addHeader("X-Device-Key", DEVICE_KEY);
  int code = strcmp(method, "GET") == 0 ? http.GET() : http.POST(body);
  if (code == 200) {
    deserializeJson(response, http.getString());
    lastServerOk = millis();
  }
  http.end();               // với setReuse(true) kết nối vẫn được giữ cho lần sau
  return code;
}

int request(const char* method, const char* path, const String& body, JsonDocument& response) {
  if (WiFi.status() != WL_CONNECTED) return -1;
  int code = requestOnce(method, path, body, response);
  if (code < 0) {               // lỗi kết nối (thường do kết nối cũ đã bị đóng): đóng hẳn rồi thử lại 1 lần
    secureClient.stop();
    plainClient.stop();
    code = requestOnce(method, path, body, response);
  }
  if (code != 200) Serial.printf("[HTTP] %s %s -> %d\n", method, path, code);
  return code;
}

float readSoilMoisturePercent() {
  long sum = 0;
  for (int i = 0; i < 10; i++) { sum += analogRead(SOIL_PIN); delay(5); }
  float raw = sum / 10.0;
  float pct = (SOIL_DRY_RAW - raw) * 100.0 / (SOIL_DRY_RAW - SOIL_WET_RAW);
  return constrain(pct, 0, 100);
}

void sendTelemetry() {
  float t = dht.readTemperature();
  float h = dht.readHumidity();
  if (isnan(t) || isnan(h)) { Serial.println("DHT read failed"); return; }

  JsonDocument doc;
  doc["temperature"] = round(t * 10) / 10.0;
  doc["humidity"] = round(h * 10) / 10.0;
  doc["soilMoisture"] = round(readSoilMoisturePercent() * 10) / 10.0;
  String body; serializeJson(doc, body);

  JsonDocument res;
  if (request("POST", "/api/device-gateway/telemetry", body, res) == 200) {
    Serial.printf("Telemetry OK, alerts=%d rules=%d\n", (int)res["alertsCreated"], (int)res["rulesTriggered"]);
    applyCommands(res["commands"].as<JsonArrayConst>());
  }
}

void pollCommands() {
  JsonDocument doc; doc["firmwareVersion"] = FIRMWARE; doc["ipAddress"] = WiFi.localIP().toString();
  String body; serializeJson(doc, body);
  JsonDocument res;
  if (request("POST", "/api/device-gateway/heartbeat", body, res) == 200)
    applyCommands(res.as<JsonArrayConst>());
}

void ensureWifi() {
  if (WiFi.status() == WL_CONNECTED) return;
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  for (int i = 0; i < 40 && WiFi.status() != WL_CONNECTED; i++) delay(250);
  if (WiFi.status() == WL_CONNECTED) Serial.println("WiFi: " + WiFi.localIP().toString());
  else Serial.println("WiFi: chưa kết nối được, thử lại...");
}

void setup() {
  Serial.begin(115200);
  for (int i = 0; i < RELAY_COUNT; i++) pinMode(RELAY_GPIOS[i], OUTPUT);
  allRelaysOff();
  dht.begin();
  secureClient.setInsecure();          // TODO production: secureClient.setCACert(rootCA)
  secureClient.setHandshakeTimeout(30); // giây
  WiFi.mode(WIFI_STA);
  ensureWifi();
  lastServerOk = millis();
}

void loop() {
  ensureWifi();
  unsigned long now = millis();

  if (now - lastPoll >= COMMAND_POLL_MS) { lastPoll = now; pollCommands(); }
  if (firstTelemetry || now - lastTelemetry >= TELEMETRY_INTERVAL_MS) { firstTelemetry = false; lastTelemetry = now; sendTelemetry(); }

  // Đọc lại millis(): lastServerOk có thể vừa được cập nhật sau `now` ở trên (phép trừ unsigned sẽ tràn).
  if (millis() - lastServerOk > FAILSAFE_MS) {
    allRelaysOff();
    Serial.println("FAILSAFE: mất kết nối server, đã tắt toàn bộ relay");
    lastServerOk = millis(); // in lại thông báo sau mỗi chu kỳ failsafe
  }
  delay(200);
}
