# HPro - Config Tools 1.3 RC2 • Phiếu thử nghiệm

Đây là bản thử nghiệm cho Windows x64 và Android 8+ với WebView cập nhật. Windows mở trình duyệt cục bộ, không chia sẻ URL phiên. EXE chưa ký Authenticode. APK ký thử nghiệm. Không cần tài khoản đám mây. Không dùng lần đầu trên hệ thống đang phục vụ khách.

## A. Thử trước khi kết nối AP

- [ ] Mở Cấu hình. Chọn model và nhánh firmware thực tế. AP-205 dùng chế độ Instant 6.5.4 SSH.
- [ ] Đặt SSID thử, nhập khóa thử, chọn VLAN 20, chọn roaming. Mở Nâng cao và tạo mã QR. Mã QR có chứa khóa Wi-Fi.
- [ ] Mở Smart RF, chọn Cà phê và áp dụng mẫu cho SSID đầu. Kiểm tra Guest và cô lập. Mẫu chỉ là điểm khởi đầu. Không bật RF thật ở lần thử đầu.
- [ ] Lưu công trình. Đóng mở lại ứng dụng, nạp bản lưu. Khóa Wi-Fi phải trống. Xuất JSON nếu chuyển máy. Không nhập bí mật vào ghi chú vì công trình và nhật ký lưu cục bộ dạng rõ.
- [ ] Thử xuất PDF và Excel.

## B. Thử đọc trên AP độc lập dự phòng

- [ ] Chọn AP chạy Instant, ưu tiên 8.10. Kết nối cùng LAN. Cần bật REST trên AP độc lập hoặc AP chính, HTTPS cổng 4343. Không gửi mật khẩu cho người hỗ trợ.
- [ ] Mở Tìm AP, Nhận diện mạng, chọn IPv4 rồi tìm trong /24 trực tiếp. Nếu AP dùng chứng chỉ riêng, nhập IP thủ công.
- [ ] Đọc chứng chỉ, đối chiếu SHA-256 với thông tin AP qua kênh tin cậy khác. Dừng nếu không xác minh được.
- [ ] Đọc cụm, đọc Tổng quan và Chẩn đoán. So sánh dữ liệu với WebUI. Các số đếm là ước tính theo IP và MAC. Thời gian REST không phải ping ICMP.
- [ ] Tạo khóa sao lưu riêng tối thiểu 12 ký tự. Giữ khóa ở nơi an toàn. Lưu bản mã hóa, xuất bản mã, thử nhập và đọc lại. Xóa nội dung nhạy cảm khỏi ảnh chụp nếu báo lỗi.

## C. Thử ghi sau khi đã có phương án khôi phục độc lập

- [ ] Tạo bản sao gốc ở WebUI và chuẩn bị đường quản trị dự phòng. Bản running-config mã hóa dùng để đối chiếu, không tự phục hồi toàn bộ AP.
- [ ] Chỉ thử một SSID mới, WPA2, không chọn RF hay đổi mật khẩu quản trị. Kiểm tra đúng IP, VLAN, tên profile và phạm vi toàn cụm trước khi xác nhận. Nút ghi sẽ lưu bản mã hóa trước khi gửi.
- [ ] Kiểm tra trong WebUI, kết nối điện thoại thử, xác minh DHCP và phân đoạn mạng. So sánh bản sao trong Backup. Kiểm tra sau ghi chỉ dò tên profile. Không tự hoàn tác khi lỗi giữa chừng.
- [ ] Nếu gặp lỗi, dừng, xác minh trạng thái hiện tại rồi ghi lại model, firmware đầy đủ, phiên bản Windows hoặc Android, bước thao tác và thông báo đã che IP, MAC, serial. Không gửi file backup hay mật khẩu.

## Phạm vi RC1

Có kết nối REST thử nghiệm, SSID, VLAN, roaming, ẩn SSID, cô lập, giới hạn client, hồ sơ RF 2.4/5 GHz và thay đổi tài khoản local. Mỗi firmware có thể hỗ trợ khác nhau. Không xác minh được toàn bộ tham số trên AP thật trong môi trường build.

6 GHz, quốc gia, lịch, giới hạn tốc độ, MAC, RSSI, kênh, ARM, DFS, Band Steering và Client Match được ghi trong kế hoạch công trình. Chưa gửi các mục đó lên AP. Chưa có tự phục hồi, điều khiển LED, kiểm tra PoE, đo thông lượng, kiểm tra chủ động DHCP/DNS/Internet hay khảo sát phổ RF.

## D. SSH cho Aruba Instant 6.5.4.x

1. Chọn model và Instant 6.x trước khi kết nối. Dùng AP chính hoặc AP độc lập đã bật SSH, nhập IP nội bộ trực tiếp. Tìm AP tự động vẫn phụ thuộc HTTPS.
2. Chọn Đọc khóa SSH. So sánh SHA-256 của khóa máy chủ ở dạng hex qua kênh quản trị tin cậy. Không dùng dấu vân tay HTTPS để xác minh SSH. Không xác minh được thì dừng.
3. Nhập tài khoản, đọc cụm và sao lưu bằng khóa riêng ít nhất 12 ký tự. Các thao tác SSH dùng tài khoản đã nhập, không ghi nhớ mật khẩu. Một số phiên bản SSH cũ có thể không thương lượng được thuật toán hoặc có dấu nhắc khác.
4. Tạo một SSID thử nghiệm tên mới chỉ gồm chữ không dấu, số, gạch ngang, gạch dưới hoặc chấm, bắt đầu bằng chữ hoặc số. Chọn WPA2 và khóa thử tương thích. Có thể chọn Employee hoặc Guest, VLAN và băng tần 2.4/5 GHz. Tắt các tùy chọn nâng cao, kể cả roaming, cô lập và công suất phát.
5. Xác minh không ai đang thay đổi cấu hình, không có lệnh chờ commit. Đọc bản xem trước và xác nhận. Ứng dụng tự lưu bản mã hóa, sau đó yêu cầu xác nhận lần cuối. commit apply có thể tác động toàn cụm. Đọc lại tên SSID chỉ xác minh profile xuất hiện. Thử Wi-Fi và VLAN thực tế.
6. Nếu lỗi, kiểm tra cấu hình đã ghi và các lệnh còn chờ trong phiên quản trị trước khi thử lại. Không tự hoàn tác. Thay mật khẩu quản trị qua SSH không được hỗ trợ.

## E. Cập nhật

Tùy chọn online dùng GitHub Releases công khai của chính bạn, nhập chủ-kho/tên-kho. Đặt tên tệp ví dụ HPro-Config-Tools-1.3-rc1.apk hoặc HPro-Config-Tools-1.3.exe. Nguồn không có sẵn. Khi bật kiểm tra tự động, ứng dụng kiểm tra 30 phát hành gần nhất lúc mở. Mở trang phát hành để tải bản mới. Windows mở EXE mới thủ công. Không âm thầm cài đặt.

HPro RC1 chỉ mở trang GitHub Releases khi người dùng chọn. HPro không nhận, tải hoặc cài APK. Nguồn mặc định là andyhiep192/HPro-Config-Tools. Tự kiểm tra mặc định tắt. Giữ Play Protect bật. Nếu bị chặn, dừng và gửi thông tin cảnh báo cho nhà phát triển.
