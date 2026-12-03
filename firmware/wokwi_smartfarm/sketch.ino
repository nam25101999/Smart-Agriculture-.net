/*
 * Smart Farm - Firmware ESP32 chạy trên trình giả lập Wokwi (https://wokwi.com)
 * ---------------------------------------------------------------------------
 * Giống firmware thật (../esp32_smartfarm), khác ở chỗ:
 * - Wi-Fi ảo "Wokwi-GUEST" (không mật khẩu)
 * - Độ ẩm đất lấy từ biến trở (vặn phải = đất ướt), ánh sáng từ cảm biến quang
 * - Relay thay bằng 4 đèn LED (mức cao = bật) để dễ nhìn
 * - Gửi số đo mỗi 10 giây, hỏi lệnh mỗi 3 giây cho demo nhanh
 *
 * Trong lúc chạy: bấm vào DHT22 để chỉnh nhiệt độ/độ ẩm, vặn biến trở để đổi độ ẩm đất.
 */
#include <WiFi.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>
#include <ArduinoJson.h>
#include <DHT.h>

// ======== CẤU HÌNH: SỬA 3 DÒNG NÀY ========
const char* SERVER_URL  = "https://your-server.trycloudflare.com"; // địa chỉ API công khai, không có dấu / ở cuối
const char* DEVICE_CODE = "DEV-A1-002";                            // mã thiết bị trên Smart Farm
const char* DEVICE_KEY  = "PASTE_API_KEY_HERE";                    // khoá API (trang Mô phỏng IoT > Cấp khoá mới)
// ==========================================

const char* FIRMWARE = "wokwi-1.0.0";

#define DHT_PIN   15
#define DHT_TYPE  DHT22
#define SOIL_PIN  34   // biến trở
#define LDR_PIN   35   // cảm biến quang (chân AO)

// channelPin trên server -> chân GPIO nối LED
const int RELAY_CHANNELS[] = { 1, 2, 3, 4 };
const int RELAY_GPIOS[]    = { 26, 27, 25, 33 };
const char* RELAY_NAMES[]  = { "Bom", "Van nho giot", "Quat", "Den" };
const int RELAY_COUNT      = 4;

const unsigned long TELEMETRY_INTERVAL_MS = 10UL * 1000;
const unsigned long COMMAND_POLL_MS       = 3UL * 1000;
const unsigned long FAILSAFE_MS           = 60UL * 1000;

DHT dht(DHT_PIN, DHT_TYPE);
unsigned long lastTelemetry = 0, lastPoll = 0, lastServerOk = 0;
bool relayState[RELAY_COUNT] = { false, false, false, false };

void setRelay(int i, bool on) {
  digitalWrite(RELAY_GPIOS[i], on ? HIGH : LOW);
  if (relayState[i] != on) Serial.printf("  -> %s: %s\n", RELAY_NAMES[i], on ? "BAT" : "TAT");
  relayState[i] = on;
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

int request(const char* method, const char* path, const String& body, JsonDocument& response) {
  if (WiFi.status() != WL_CONNECTED) return -1;
  WiFiClientSecure secure;
  secure.setInsecure(); // chỉ dùng cho demo
  HTTPClient http;
  String url = String(SERVER_URL) + path;
  if (url.startsWith("https")) http.begin(secure, url); else http.begin(url);
  http.setTimeout(15000);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("X-Device-Code", DEVICE_CODE);
  http.addHeader("X-Device-Key", DEVICE_KEY);
  int code = strcmp(method, "GET") == 0 ? http.GET() : http.POST(body);
  if (code == 200) {
    deserializeJson(response, http.getString());
    lastServerOk = millis();
  } else {
    Serial.printf("[HTTP] %s %s -> %d %s\n", method, path, code, code == 401 ? "(sai ma thiet bi hoac khoa API)" : "");
  }
  http.end();
  return code;
}

float readSoilMoisturePercent() {
  // Biến trở 0..4095: vặn hết sang phải = 100% (đất ngập nước)
  return analogRead(SOIL_PIN) * 100.0 / 4095.0;
}

float readLightLux() {
  // Cảm biến quang của Wokwi: càng sáng điện áp AO càng thấp; quy đổi gần đúng ra lux
  int raw = analogRead(LDR_PIN);
  float voltage = raw / 4095.0 * 3.3;
  float resistance = 2000.0 * voltage / (1 - voltage / 5.0);
  float lux = pow(50.0 * 1e3 * pow(10, 0.7) / resistance, 1.0 / 0.7);
  return constrain(lux, 0, 100000);
}

void sendTelemetry() {
  float t = dht.readTemperature();
  float h = dht.readHumidity();
  if (isnan(t) || isnan(h)) { Serial.println("Doc DHT22 that bai"); return; }

  JsonDocument doc;
  doc["temperature"] = round(t * 10) / 10.0;
  doc["humidity"] = round(h * 10) / 10.0;
  doc["soilMoisture"] = round(readSoilMoisturePercent() * 10) / 10.0;
  doc["lightLux"] = round(readLightLux());
  String body; serializeJson(doc, body);
  Serial.println("Gui so do: " + body);

  JsonDocument res;
  if (request("POST", "/api/device-gateway/telemetry", body, res) == 200) {
    Serial.printf("  OK: %d canh bao moi, %d luat kich hoat\n", (int)res["alertsCreated"], (int)res["rulesTriggered"]);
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
  Serial.print("Ket noi Wi-Fi");
  WiFi.begin("Wokwi-GUEST", "", 6);
  for (int i = 0; i < 40 && WiFi.status() != WL_CONNECTED; i++) { delay(250); Serial.print("."); }
  Serial.println(WiFi.status() == WL_CONNECTED ? " OK: " + WiFi.localIP().toString() : " that bai");
}

void setup() {
  Serial.begin(115200);
  for (int i = 0; i < RELAY_COUNT; i++) pinMode(RELAY_GPIOS[i], OUTPUT);
  allRelaysOff();
  analogReadResolution(12);
  dht.begin();
  WiFi.mode(WIFI_STA);
  ensureWifi();
  lastServerOk = millis();
  lastTelemetry = millis() - TELEMETRY_INTERVAL_MS; // gửi ngay lần đầu
}

void loop() {
  ensureWifi();
  unsigned long now = millis();

  if (now - lastPoll >= COMMAND_POLL_MS) { lastPoll = now; pollCommands(); }
  if (now - lastTelemetry >= TELEMETRY_INTERVAL_MS) { lastTelemetry = now; sendTelemetry(); }

  if (now - lastServerOk > FAILSAFE_MS) {
    allRelaysOff();
    Serial.println("FAILSAFE: mat ket noi server, da tat toan bo relay");
    lastServerOk = now;
  }
  delay(100);
}
