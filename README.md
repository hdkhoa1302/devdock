# DevDock

Ứng dụng PWA tĩnh cho ghi chú Markdown, Java và tích hợp API. Giao diện tiếng Anh, mặc định tối. Mã chạy trực tiếp trên trình duyệt. Không cần cài Node, Java hay chạy server để sử dụng bản trên Pages.

## GitHub Pages

1. Dùng riêng nội dung thư mục này làm gốc repo public. Không đưa workspace ghi chú, token hoặc file cấu hình nội bộ vào repo.
2. Trong **Settings → Pages → Build and deployment**, chọn **GitHub Actions**. Workflow `.github/workflows/pages.yml` chạy khi push lên `main` hoặc chạy thủ công. Chỉ các tệp phục vụ ứng dụng được chép vào artifact Pages. Mã nguồn repo public vẫn hiển thị công khai.
3. Mở `https://<username>.github.io/<repo>/` bằng Chrome hoặc Edge, chờ tải xong và chọn cài đặt ứng dụng. Lần đầu cần mạng. Không mở trực tiếp bằng `file://`.
4. Bản phát hành dùng mã commit làm phiên bản cache. Khi tự host bằng cách chép file, cần đổi giá trị phiên bản trong `sw.js` mỗi lần cập nhật. Service Worker kiểm tra khi mở, có mạng trở lại và mỗi giờ. Sau khi tải trọn bộ tài nguyên, app thông báo để người dùng lưu và tải lại.

## Dữ liệu

- Ghi chú mẫu nằm trong workspace trình duyệt. **Connect folder** chuyển sang workspace khác trên đĩa, không chép ghi chú mẫu vào đó. **Settings → Use browser workspace** quay lại kho trình duyệt.
- Chọn một thư mục riêng cho Markdown UTF-8. App quét thư mục con khi kết nối, khi mở lại có quyền và khi nhấn **Refresh**. Nếu cần cấp quyền lại, chọn **Reconnect folder**. Chế độ cache chỉ đọc bảo vệ bản trên đĩa. Không theo dõi thay đổi từ IDE theo thời gian thực.
- Nội dung lưu sau 300 ms ngừng gõ. Trước khi ghi app đối chiếu file với bản đã đọc. Nếu có xung đột, xuất ZIP bản đang sửa rồi tải lại từ đĩa và đối chiếu. Tránh sửa cùng file trong nhiều tab. Đổi tên hoặc di chuyển qua tiêu đề trang sẽ tạo file mới rồi xóa file cũ. Xóa thư mục sau xác nhận sẽ xóa cả file không phải Markdown.
- **Export ZIP** chứa ghi chú Markdown và thư mục của workspace hiện tại trong `notes/`, kèm `devdock.json` cho cài đặt, todo, bookmark và scratchpad. ZIP không mã hóa. **Import folder** nhập file Markdown từ thư mục vào kho trình duyệt, bỏ qua đường dẫn trùng. Không tự khôi phục JSON.
- Ghi chú cache, handle và tiện ích cá nhân lưu trong IndexedDB, không mã hóa. Xóa site data có thể làm mất kho trình duyệt. Các dự án cùng origin GitHub Pages có thể truy cập cùng kho trình duyệt. Ưu tiên origin riêng cho dữ liệu nhạy cảm và chỉ dùng bản phát hành tin cậy.
- Công cụ xử lý tại chỗ, không gọi API đối tác, không chạy lệnh cURL, không tải CDN. Trình duyệt tải tài nguyên ứng dụng và kiểm tra cập nhật. Mở bookmark sẽ truy cập URL đã chọn. JWT chỉ giải mã, không xác thực chữ ký.

## Thao tác

| Phím | Chức năng |
| --- | --- |
| Ctrl/Cmd + K | Tìm theo tiêu đề, nội dung, công cụ, bookmark và hành động |
| Ctrl/Cmd + J | Bật hoặc tắt ngăn công cụ |
| Ctrl/Cmd + S | Lưu ghi chú ngay |
| / | Chọn block bằng phím mũi tên và Enter |
| Enter, Backspace | Tách block, đổi về đoạn văn hoặc gộp |
| Ctrl/Cmd + Enter | Thoát block code |
| Alt + ↑/↓ hoặc kéo tay cầm | Sắp xếp block |

Trình duyệt có thể giữ một số tổ hợp phím. Có thể dùng nút trên giao diện tương ứng. Tiêu đề trang là tên file. Editor giữ nguyên nội dung thô của block chưa chỉnh sửa. Markdown nâng cao được giữ dưới dạng văn bản. Mermaid mini hỗ trợ sequenceDiagram với participant, tin nhắn và flowchart TD/TB/LR với mũi tên đơn giản. Không hỗ trợ toàn bộ ngữ pháp hoặc bố cục đồ thị phức tạp.

## Công cụ và giới hạn

- Java model suy luận từ trường cấp đầu, dùng Object cho dữ liệu lồng và List<Object> cho mảng. XML dùng các phần tử con. Kiểm tra lại thuộc tính XML, null và kiểu số. Diff so theo dòng.
- cURL hỗ trợ cú pháp shell đơn giản, URL, -X, -H, -d, --data-raw, --data-binary và các tên dài tương ứng. Không đọc file hoặc biến shell.
- SQL binder hỗ trợ log binding parameter theo mẫu Hibernate, đánh số từ 1. Kiểm tra SQL và quy ước ngày giờ của phiên DB trước khi chạy. IN chia 1.000 phần tử. Timestamp đọc được biểu thức SQL do công cụ sinh, ISO thiếu offset dùng múi giờ đã chọn, epoch tự đoán theo số chữ số hoặc chọn đơn vị cụ thể.
- Regex dùng java.util.regex của TeaVM trong Web Worker, dừng sau 2,5 giây, tối đa 1.000 kết quả. Có thể khác OpenJDK ở một số cú pháp và Unicode.

## Phát triển

Thêm file `tools/my-tool.js` gọi `window.DevDock.registerTool({ id, name, category, keywords, description, render(container, ctx) })`. Tham số ctx cung cấp settings, copy và notify. Thêm thẻ script trước app.js và đăng ký đường dẫn tương đối trong sw.js.

Bản tĩnh đã có sẵn trong repo. Chỉ khi cần build lại thư viện hoặc kiểm thử mới cần các lệnh sau.

```sh
npm ci
npm run assets
mvn -f build/regex/pom.xml package
npx playwright install chromium
npm test
```

Dùng JDK 17 và Maven cho engine regex. Tests dùng server loopback tạm ở cổng ngẫu nhiên, tự đóng sau khi chạy, và thư mục riêng của trình duyệt (OPFS). Có thể đặt biến CHROME trỏ tới Chromium sẵn có. Giấy phép các thư viện trong assets/licenses.txt.
