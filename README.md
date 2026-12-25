# Gemini Studio - Drive

Ứng dụng desktop đa nền tảng (**Windows** & **macOS**) hỗ trợ Upload / Download **không giới hạn tốc độ** trên Google Drive, kéo thả thư mục giữ nguyên cấu trúc, và tùy chỉnh số luồng kết nối.

## Tính năng chính
- **Đa nền tảng**: Chạy trên Windows (x64/arm64) và macOS (Intel/Apple Silicon).
- **Kéo & thả thư mục (Drag & Drop)**: Kéo thả trực tiếp nhiều file hoặc thư mục lồng nhau từ Explorer/Finder vào cửa sổ ứng dụng; tự động tạo cây thư mục tương ứng trên Google Drive.
- **Không giới hạn tốc độ**:
  - **Upload**: Dùng giao thức Resumable Upload với kích thước chunk lớn (tùy chọn 8MB / 16MB / 32MB / 64MB), HTTP Keep-Alive socket pool, tự động nối tiếp (resume) khi rớt mạng.
  - **Download**: Hỗ trợ tải thư mục đệ quy và **chia nhỏ file lớn (>= 10MB) thành nhiều luồng HTTP Range** (1–16 kết nối song song) để đạt tối đa băng thông đường truyền.
- **Tùy chỉnh số luồng kết nối**: Điều chỉnh trực tiếp từ **1 đến 32 luồng** truyền tải đồng thời ngay trên thanh công cụ hoặc trong Cài đặt.

## Chạy ứng dụng (Development)
```bash
npm install
npm start
```

## Đóng gói cài đặt (Build)
- **Windows** (tạo bộ cài `.exe` NSIS và bản Portable):
  ```bash
  npm run build:win
  ```
- **macOS** (chạy trên máy Mac để tạo `.dmg` và `.zip` Universal/Intel/Apple Silicon):
  ```bash
  npm run build:mac
  ```

## Hướng dẫn lấy Google OAuth Client ID & Secret (Giao diện Google Auth Platform mới nhất)

1. **Tạo hoặc chọn Project**:
   - Mở trang [Tạo Project mới](https://console.cloud.google.com/projectcreate), đặt tên (ví dụ `Gemini Studio Drive`) rồi bấm **Create**.
2. **Bật Google Drive API**:
   - Vào trực tiếp trang [Google Drive API Library](https://console.cloud.google.com/apis/library/drive.googleapis.com) và bấm **Enable**.
3. **Cấu hình Google Auth Platform (Branding)**:
   - Vào [Google Auth Platform → Overview](https://console.cloud.google.com/auth/overview) (hoặc [Branding](https://console.cloud.google.com/auth/branding)) → bấm **Get Started**.
   - Nhập **App name** (ví dụ `Gemini Studio Drive`), chọn **User support email**, ở bước **Audience** chọn **External**, nhập email liên hệ rồi bấm **Create**.
4. **Thêm tài khoản kiểm thử (Tránh lỗi `403: access_denied`)**:
   - Vào [Google Auth Platform → Audience](https://console.cloud.google.com/auth/audience).
   - Tại mục **Test users**, bấm **+ Add users**, nhập chính xác **Gmail** bạn dùng để đăng nhập ứng dụng → bấm **Save**.
   *(Hoặc bấm **Publish App** ở đầu trang Audience nếu muốn dùng nhiều tài khoản khác nhau).*
5. **Tạo OAuth Client ID & Secret**:
   - Vào [Google Auth Platform → Clients](https://console.cloud.google.com/auth/clients) → bấm **+ Create Client**.
   - Chọn **Application type** là **Desktop app**, đặt tên rồi bấm **Create**.
   - Copy **Client ID** và **Client secret** (bắt đầu bằng `GOCSPX-...`).
6. **Nhập vào ứng dụng**:
   - Mở **⚙ Cài đặt** trong **Gemini Studio - Drive**, dán **Client ID** và **Client Secret**, bấm **Lưu cài đặt** rồi nhấn **Đăng nhập Google**.
"# Gemini-Studio---Drive" 

Client ID: 467369960082-hapac2iiso51pombkbqhq76jj6f3anbl.apps.googleusercontent.com
Client Secret: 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
