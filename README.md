# Photo Map

Ứng dụng di động hiển thị ảnh trong thiết bị lên bản đồ dựa trên tọa độ GPS lưu trong ảnh, giúp xem lại các địa điểm đã đi qua. Toàn bộ dữ liệu được xử lý và lưu cục bộ trên thiết bị.

![Expo SDK](https://img.shields.io/badge/Expo-SDK%2058-000020)
![React Native](https://img.shields.io/badge/React%20Native-0.88-61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6)
![License](https://img.shields.io/badge/license-MIT-green)

<!-- Thêm ảnh chụp màn hình vào thư mục docs/ rồi bỏ comment dòng dưới
<p align="center"><img src="docs/screenshot.png" width="280" alt="Photo Map" /></p>
-->

## Tổng quan

Photo Map đọc dữ liệu vị trí (EXIF GPS) từ ảnh và đặt mỗi ảnh lên bản đồ tại nơi nó được chụp. Các ảnh ở gần nhau được gom thành một ghim; chọn ghim để xem toàn bộ ảnh tại địa điểm đó. Ứng dụng không yêu cầu tài khoản, không có máy chủ và không tải ảnh lên bất kỳ dịch vụ nào.

## Tính năng

- Ghim hiển thị ảnh thu nhỏ hình tròn, kèm số lượng ảnh khi một địa điểm có nhiều ảnh.
- Quét toàn bộ thư viện ảnh và chỉ nhập những ảnh có tọa độ GPS. Hiển thị tiến độ, cho phép dừng, và không nhập trùng khi quét lại.
- Chọn thủ công nhiều ảnh cùng lúc.
- Ảnh không có tọa độ có thể được đặt vị trí bằng cách chạm lên bản đồ.
- Gom ảnh trong bán kính khoảng 100 m vào cùng một ghim.
- Ba chế độ xem bản đồ: thường, lai, vệ tinh (iOS).
- Định vị về vị trí hiện tại.
- Chế độ toàn màn hình ẩn toàn bộ thành phần giao diện.
- Dữ liệu được lưu cục bộ và giữ nguyên giữa các lần mở ứng dụng.
- Không cần API key hay thông tin thanh toán.

## Yêu cầu

- Node.js 20 trở lên
- Ứng dụng Expo Go trên thiết bị (App Store hoặc Google Play)
- Máy tính và thiết bị cùng mạng, hoặc sử dụng chế độ tunnel

## Cài đặt và chạy

```bash
git clone <repository-url>
cd PhotosMap
npm install
npx expo start
```

Quét mã QR hiển thị trong terminal:

- iOS: dùng ứng dụng Camera, sau đó mở liên kết bằng Expo Go.
- Android: mở Expo Go và chọn Scan QR code.

Nếu thiết bị không kết nối được qua mạng nội bộ, khởi động với tunnel:

```bash
npx expo start --tunnel
```

Lần đầu thêm ảnh, hệ điều hành sẽ yêu cầu quyền truy cập thư viện ảnh. Cấp quyền truy cập toàn bộ thư viện để chức năng quét hoạt động đầy đủ.

## Hướng dẫn sử dụng

| Thao tác | Kết quả |
| --- | --- |
| Nút thêm ảnh, chọn "Quét toàn bộ thư viện" | Tìm mọi ảnh có GPS trong thiết bị và đặt lên bản đồ |
| Nút thêm ảnh, chọn "Chọn từng ảnh" | Chọn ảnh thủ công; ảnh thiếu GPS được xếp hàng chờ đặt vị trí |
| Chạm bản đồ khi có ảnh chờ | Gán vị trí cho ảnh đầu hàng đợi |
| Chạm một ghim | Mở danh sách ảnh tại địa điểm |
| Nhấn giữ một ảnh trong danh sách | Xóa ảnh khỏi bản đồ |
| Nút chế độ bản đồ | Chuyển lần lượt: thường, lai, vệ tinh |
| Nút vị trí | Di chuyển bản đồ tới vị trí hiện tại |
| Nút toàn màn hình | Ẩn giao diện; nhấn giữ góc dưới bên phải khoảng 1 giây để hiện lại |

## Kiến trúc

| Thành phần | Công nghệ |
| --- | --- |
| Framework | Expo, React Native, TypeScript |
| Bản đồ iOS | `react-native-maps` (Apple Maps) |
| Bản đồ Android và web | Leaflet và OpenStreetMap trong `react-native-webview`; Google Maps khi có API key |
| Truy cập ảnh | `expo-image-picker`, `expo-media-library` |
| Định vị | `expo-location` |
| Lưu trữ | `@react-native-async-storage/async-storage`, `expo-file-system` |
| Biểu tượng | `react-native-svg` |

Cấu trúc mã nguồn:

```
App.tsx             Màn hình chính: trạng thái, nhập ảnh, quét thư viện, giao diện
PhotoMap.ios.tsx    Bản đồ iOS: Apple Maps với ghim ảnh tròn
PhotoMap.tsx        Bản đồ Android và web: WebView (OpenStreetMap hoặc Google Maps)
mapHtml.ts          Mã HTML Leaflet và Google Maps cho WebView
mapTypes.ts         Kiểu dữ liệu dùng chung giữa các bản đồ
icons.tsx           Bộ biểu tượng SVG
format.ts           Định dạng số (ví dụ 1.234)
config.ts           Cấu hình tùy chọn (Google Maps API key)
```

Metro chọn `PhotoMap.ios.tsx` trên iOS và `PhotoMap.tsx` trên các nền tảng còn lại. Hai tệp cùng triển khai một giao diện (`PhotoMapProps`, `PhotoMapHandle`), vì vậy `App.tsx` không phụ thuộc nền tảng.

## Cấu hình

Ứng dụng chạy được mà không cần cấu hình. Để bản Android và web dùng Google Maps thay cho OpenStreetMap, đặt API key trong [`config.ts`](config.ts):

```ts
export const GOOGLE_MAPS_API_KEY = '<your-api-key>';
```

Google yêu cầu bật thanh toán cho dự án để sử dụng Maps JavaScript API. Nên giới hạn key theo HTTP referrer (`https://localhost/*`) và chỉ cho phép Maps JavaScript API. Không commit API key lên kho mã công khai.

## Quyền riêng tư

- Ảnh, tọa độ và danh sách ghim chỉ được lưu trên thiết bị. Ứng dụng không có backend và không gửi dữ liệu người dùng ra ngoài.
- Ảnh nhập bằng chức năng quét thư viện không được sao chép; ứng dụng chỉ lưu đường dẫn tới ảnh gốc. Ảnh chọn thủ công được sao chép vào bộ nhớ riêng của ứng dụng.
- Kết nối mạng chỉ dùng để tải ô bản đồ (Apple Maps trên iOS, OpenStreetMap trên nền tảng khác) và thư viện Leaflet từ `unpkg.com` ở bản WebView.

## Hạn chế

- Android 10 trở lên có thể loại bỏ dữ liệu GPS khỏi ảnh khi chọn qua bộ chọn ảnh hệ thống. Trong trường hợp này, đặt vị trí thủ công bằng cách chạm bản đồ.
- Ảnh tải từ mạng xã hội hoặc ứng dụng nhắn tin thường không còn dữ liệu GPS.
- Bản Android và web hiển thị ghim dạng số thay cho ảnh thu nhỏ; chế độ vệ tinh và lai chỉ có trên iOS.
- Ứng dụng cần kết nối mạng để hiển thị bản đồ; chưa hỗ trợ ngoại tuyến.
- Dự án chủ yếu được kiểm thử trên iOS thông qua Expo Go.

## Lộ trình

- [ ] Gom ghim theo mức thu phóng
- [ ] Bản đồ ngoại tuyến
- [ ] Lọc theo thời gian và album
- [ ] Hiển thị ảnh thu nhỏ trên Android
- [ ] Xuất và sao lưu dữ liệu

## Đóng góp

Issue và pull request đều được hoan nghênh. Trước khi gửi thay đổi, kiểm tra kiểu dữ liệu:

```bash
npx tsc --noEmit
```

## Giấy phép

Phát hành theo giấy phép [MIT](LICENSE).

Bản đồ iOS sử dụng dữ liệu của Apple Maps. Bản đồ nền trên các nền tảng khác sử dụng dữ liệu của [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).
