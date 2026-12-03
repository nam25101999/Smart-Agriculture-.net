# Smart Farm – app mobile (React Native / Expo)

App cho nông dân theo dõi và điều khiển nông trại trên điện thoại:

- **Tổng quan**: thiết bị online, cảnh báo, tưới hôm nay, sắp thu hoạch.
- **Nông trại → Khu vực**: số liệu cảm biến so với ngưỡng tối ưu, **bật/tắt bơm, van, quạt** (tự tắt sau 30 phút), **tưới ngay** 10/15/30 phút, bật/tắt lịch tưới, **chụp ảnh** khu vực bằng camera và tải lên.
- **Cảnh báo**: xem và đánh dấu đã xử lý; cảnh báo khẩn cấp hiện popup ngay (realtime qua SignalR).
- Dự báo thời tiết của nông trại, kéo xuống để làm mới, giao diện sáng / tối theo máy.

Báo cáo Excel/PDF, mã QR, nhật ký thao tác và phần cài đặt nằm trên giao diện web.

## Chạy thử trên điện thoại (không cần Android Studio / Xcode)

1. Cài app **Expo Go** trên điện thoại (Google Play / App Store).
2. Chạy API để điện thoại trong **cùng mạng Wi-Fi** truy cập được (lắng nghe mọi địa chỉ, không chỉ localhost):
   ```bash
   ASPNETCORE_URLS=http://0.0.0.0:5153 Database__Provider=InMemory SmartFarm__SeedDemoData=true dotnet run --project src/SmartFarm.Api
   ```
   (Bỏ 2 biến `Database__...`, `SmartFarm__...` nếu dùng SQL Server thật. Có thể phải mở cổng 5153 trên tường lửa Windows.)
3. Chạy app:
   ```bash
   cd mobile
   npm install
   npx expo start
   ```
   Quét mã QR hiện ra bằng camera (iPhone) hoặc bằng Expo Go (Android).

Đăng nhập Google trên mobile cần các OAuth client ID Android/iOS và development build có scheme `vn.smartfarm.app`; Expo Go chỉ dùng được đăng nhập email/mật khẩu và OTP. Sau khi cấu hình OAuth IDs, tạo development build bằng Expo rồi chạy Expo CLI ở chế độ dev client.

Trên Android, các bước lần đầu là: `npx expo install expo-dev-client`, `npx expo run:android`, sau đó `npx expo start --dev-client --lan`. Google Cloud Console cần Android package name và SHA-1 của khóa build.
4. Màn hình đăng nhập: **Địa chỉ máy chủ** = `http://<IP-máy-tính>:5153` (ví dụ `http://192.168.1.10:5153`; xem IP bằng `ipconfig` / `ip addr`), rồi đăng nhập bằng tài khoản mẫu, ví dụ `binh.farmer@farmproject.vn` / `Farmer@123`.

Khi đã triển khai lên máy chủ thật, nhập `https://<tên-miền>` thay cho địa chỉ trên.

## Build file cài đặt (APK / App Store)

Dùng [EAS Build](https://docs.expo.dev/build/introduction/) của Expo (cần tài khoản Expo miễn phí):
```bash
npm install -g eas-cli
eas login
eas build:configure
eas build -p android --profile preview      # ra file .apk cài thẳng lên Android
```
Bản phát hành chính thức nên dùng `https` (Android chặn `http` ở bản build release).

## Thông báo trên thanh thông báo điện thoại

Khi số đo vượt ngưỡng (máy chủ tạo cảnh báo), điện thoại hiện thông báo. Bấm vào thông báo thì mở tab **Cảnh báo**. Trạng thái xem ở tab **Tài khoản → Thông báo**.

| Cách chạy app | Khi app đang mở / chạy nền | Khi app đã đóng hẳn |
|---|---|---|
| Expo Go, hoặc chưa có `projectId` EAS | Có (thông báo cục bộ) | Không (Expo Go Android không còn nhận thông báo đẩy từ SDK 53) |
| Bản build có `projectId` EAS (Android / iPhone) | Có | Có (thông báo đẩy qua Expo Push) |

Muốn nhận cả khi đã đóng app trên Android, build bản cài đặt bằng EAS:
1. `eas init` để thêm `extra.eas.projectId` vào `app.json`.
2. Cấu hình khoá Firebase Cloud Messaging (FCM V1) cho Android bằng `eas credentials` (iOS: EAS tự tạo khoá APNs khi build).
3. `eas build -p android --profile preview`, cài file `.apk`, đăng nhập và cho phép thông báo.

Máy chủ gửi tới `https://exp.host` nên cần ra được Internet. Mỗi người chỉ nhận cảnh báo từ mức đã chọn trong hồ sơ (Cảnh báo / Khẩn cấp). Kiểm tra nhanh: trang **Hồ sơ** trên web → **Gửi thử thông báo**. Kết quả có dòng "Điện thoại (n máy): đã gửi".

Cấu hình máy chủ (`appsettings.json`, mục `ExpoPush`): `Enabled` để bật/tắt; `AccessToken` chỉ cần khi bật "Enhanced push security" trên tài khoản Expo.

## Ghi chú cho lập trình viên

- `src/api/types.ts` và `src/utils/format.ts` là bản sao từ `frontend/src/` – khi API thay đổi, sửa ở cả hai nơi.
- Token đăng nhập lưu trong `expo-secure-store` (Keychain / Keystore).
- Kiểm tra kiểu: `npm run typecheck`. Thêm thư viện: `npx expo install <tên>` để lấy phiên bản tương thích SDK.
