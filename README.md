# HPro - Config Tools 1.3 RC2 • Bản thử nghiệm Aruba Instant

![HPro Desktop](docs/desktop.png)

[Giao diện điện thoại](docs/android.png) · [Kiểm thử](HPro-TEST.md)

[Ảnh 14 model và nguồn tham khảo](docs/AP-photos.md) · [Bản phát hành](https://github.com/andyhiep192/HPro-Config-Tools/releases)



Windows 10/11 x64 — chạy EXE, giao diện mở bằng trình duyệt mặc định. Tiến trình chỉ lắng nghe 127.0.0.1, tự thoát sau khoảng 15 phút không có tín hiệu từ trang. Đóng trang khi xong. Không chia sẻ URL phiên. EXE chưa ký Authenticode.
Android 8 trở lên — cài APK thử nghiệm, dùng Android System WebView cập nhật. Chữ ký thử nghiệm, không đảm bảo nâng cấp tại chỗ trong tương lai. Chỉ cấp quyền cài đặt cho nguồn tin cậy. Không cần root. Không cài nếu không xác minh được nguồn.
Cả hai dùng cùng giao diện. Nếu chỉ mở HTML thì chỉ soạn ngoại tuyến.

## Thử lần đầu
1. Dùng AP độc lập dự phòng, lưu cấu hình và chuẩn bị đường truy cập thay thế trước khi thử. Không thử lần đầu trên cụm đang phục vụ khách. Trong cụm, thay đổi trên AP chính có thể tác động nhiều AP.
2. Dùng LAN bạn quản lý. Mở Tìm AP và nhập mạng trực tiếp dạng 192.168.50.0/24, hoặc nhập thẳng IP riêng của AP chính / standalone có REST trên HTTPS 4343. Tìm kiếm dựa trên tên Aruba trong chứng chỉ TLS, không xác minh danh tính và có thể bỏ sót. Không dò SSH. Chọn ứng viên, kiểm tra IP.
3. Đọc chứng chỉ, đối chiếu SHA-256 với chứng chỉ AP qua kênh tin cậy độc lập. Nếu chưa xác minh thì dừng. Nhập tài khoản hiện tại và đọc cụm. Không tự đăng nhập bằng serial. Kết quả show aps tùy firmware, không tự suy đoán MAC hoặc serial thiếu.
4. Chọn đúng model, firmware. Phạm vi trong menu theo bảng Instant 8.6.0.24, không bao gồm mọi bản mới hơn. AP-205 dùng chế độ Instant 6.5.4 SSH. Phiên bản API tham chiếu 8.10, các nhánh khác chưa xác minh tương thích. Phần mềm so khớp nhánh 8.x trong show version, không tự xác thực model.
5. Sao lưu và kiểm tra tệp. Backup là bản đọc show running-config, có thể chứa bí mật và không phải tệp khôi phục tự động. Để riêng tệp này và JSON có khóa, không tải lên kho công khai.
6. Bắt đầu với một SSID mới WPA2, không chọn RF. Kiểm tra VLAN và khả năng truy cập. Mạng mở không mã hóa. Chỉ chọn WPA3 nếu firmware và thiết bị hỗ trợ. Mã quốc gia, serial và 6 GHz chỉ có trong kế hoạch. Không áp dụng khi chọn 6 GHz. Kế hoạch không lưu mật khẩu. JSON xem trước chỉ cho từng SSID.
7. Kiểm tra và áp dụng. Công cụ kiểm tra tên profile trùng dạng thông thường, không bao quát mọi định dạng. API create có thể sửa profile có sẵn. RF sửa dot11g-radio hoặc dot11a-radio mặc định. Kiểm tra đúng tên và giới hạn công suất thực tế. Thay đổi không nguyên tử. Khi mất kết nối hoặc có lỗi, kiểm tra WebUI trước khi gửi lại. Không tự rollback.
8. Đổi mật khẩu là thao tác riêng dùng mgmt-user local, chỉ thử với tài khoản quản trị cục bộ có đường truy cập dự phòng. Không dùng cho tài khoản ngoài. Kiểm tra đăng nhập mới độc lập sau khi cập nhật.

## Build
Linux, JDK 17+, Go 1.23, go-winres 0.3.3, Android SDK platform 35, build-tools 35.0.0, zip. Đặt ANDROID_HOME, KEYSTORE và KSPASS cho kho khóa cá nhân rồi chạy bash build.sh. Không kèm khóa ký. Có thể build Android debug bằng Gradle 8.9. Kiểm thử giao diện bằng Python Playwright với Chromium, chạy python test.py và python test_suite.py. Biến CHROME tùy chọn trỏ đến trình duyệt.
Đã kiểm tra Chromium và giả lập phản hồi API tại lớp JS. Chưa chạy trên Windows, Android hoặc AP vật lý. Không có cam kết tương thích cho từng biến thể firmware.

## Tài liệu
https://www.arubanetworks.com/techdocs/Aruba-Instant-8.x-Books/810/Aruba-Instant-8.10.0.x-REST-API-Guide.pdf
https://www.arubanetworks.com/techdocs/Aruba-Instant-8.x-Books/Release-Notes/86/Aruba-Instant-8.6.0.24-Release-Notes.pdf

Xem HPro-TEST.md trước khi thử. Chương trình lưu dữ liệu desktop trong thư mục cấu hình người dùng APKit/workspace.json và Android trong SharedPreferences riêng. Kho giới hạn khoảng 14 MB. Xuất bản mã trước khi xóa. Mã hóa snapshot bằng AES-256-GCM, PBKDF2 SHA-256 600000 vòng. Web Crypto bắt buộc để ghi.

## Instant 6.x
Chọn AP-205 hoặc chọn model 215, 225, 305, 315, 325, 335 và chuyển Hệ điều hành sang Instant 6.x. Chỉ dùng bản nháp này với IAP đang chạy 6.5.4.x, kiểm tra phiên bản thực tế bằng show version. Dùng Xem lệnh CLI để xuất SSID, WPA2 hoặc Open, VLAN và băng tần. File TXT mặc định che khóa. Nút ghi SSH gửi commit apply sau khi xác nhận. Thử trên AP độc lập trước. Các tính năng REST chỉ dùng ở 8.x.
https://arubanetworking.hpe.com/techdocs/CLI-Bank/Content/instant/wlan-ssid-prof.htm
