# Đặc tả Thiết kế: HSK Ladder Full Student Portal + Tiểu Hổ AI (15 Bài New HSK 1)

## 1. Mục tiêu
Xây dựng ứng dụng web học tiếng Trung hoàn chỉnh (Next.js 14 App Router, TypeScript) mô phỏng 100% giao diện, màu sắc đỏ son (`#C41A1F`), cấu trúc điều hướng và dữ liệu của Không gian Học viên HSK Ladder (`luyentap.tiengtrungthanhthuy.com/student`), chạy độc lập 100% với tài nguyên offline, tích hợp bộ giáo trình & sách bài tập **New HSK 1 (15 bài)** và bổ sung mục cuối cùng **"Luyện nói với Tiểu Hổ"** (AI Coach 3D đối thoại 1:1) cho toàn bộ 15 bài học.

## 2. Kiến trúc & Tài nguyên Độc lập (Static-First + Local Persistence)
- **Logo thương hiệu**: Sử dụng logo HSK LADDER mới (`public/logo-hsk-ladder.jpg`) trên Sidebar máy tính và Header di động.
- **Audio độc lập 100%**: Tải toàn bộ **633 file MP3 gốc** (từ vựng, câu bài khóa, toàn bài khóa, câu hỏi đối thoại của 15 bài) về `public/audio/lessons/...` và ánh xạ lại toàn bộ URL sang đường dẫn nội bộ `/audio/lessons/...`.
- **Sách học & Sách bài tập PDF (WebP hóa tốc độ cao)**:
  - Xuất toàn bộ 142 trang `SCAN0107.pdf` (Sách học) ra `public/books/textbook/p001.webp`..`p142.webp` và 143 trang `SCAN0110.pdf` (Sách bài tập) ra `public/books/workbook/p001.webp`..`p143.webp`.
  - Đưa `SCAN0107.pdf`, `SCAN0110.pdf`, `.playwright-mcp/` vào `.gitignore`.
  - Mỗi bài học (Bài 1 → Bài 15) có ánh xạ số trang chính xác tới Sách học & Sách bài tập để mở xem ngay đúng trang bài đó qua modal `BookViewerModal` (lật trang, phóng to, chuyển qua lại Sách học / Sách bài tập).
- **Trạng thái Học viên trên Trình duyệt (`localStorage` + `IndexedDB`)**:
  - Vào thẳng học ngay (redirect `/` → `/student`), không bắt đăng nhập.
  - Lưu tên học viên (mặc định chỉnh sửa được trong `/student/account`), tiến độ hoàn thành từng phần của 15 bài, kết quả trắc nghiệm, bài gõ lại bài khóa ("Đã nộp · Chờ chấm"), bản ghi âm Shadowing & Luyện đối thoại 4 lượt (lưu Blob âm thanh trong `IndexedDB` để nghe lại được, trạng thái "Đã nộp · Chờ chấm"), và kết quả điểm số Luyện nói với Tiểu Hổ.

## 3. Các Màn hình trong Không gian Học viên
1. **Trang chủ & Bài học (`/student`)**:
   - Lời chào cá nhân hóa theo tên học viên, thẻ đỏ **Tiếp tục học** dẫn tới bài đang học dở.
   - Khóa học đang tham gia (**HSK 1 · 15 bài đã xuất bản**): danh sách toàn bộ 15 bài học kèm thanh tiến độ từng bài (`x/7` hoặc `x/8` phần).
   - Khối **Bài nộp và kết quả** bên phải / phía dưới đồng bộ trực tiếp với bài học viên đã làm.
2. **Chi tiết Bài học (`/student/lessons/[id]`)**:
   - Đầu trang Tổng quan bài học có thanh tiến độ bài + 2 nút nhanh: **📖 Xem Sách học** & **📝 Xem Sách bài tập**.
   - Các phần học của mỗi bài (Bài 1 có 8 phần; Bài 2–15 ẩn Video khi chưa có link nên có 7 phần, khi thêm video tự động hiện đủ 8 phần):
     1. `Video bài giảng` (Bài 1 có 3 video YouTube gốc; ẩn khi `videos.length === 0`)
     2. `Bài khóa` (3 bài khóa, Pinyin đổi màu theo thanh điệu `pinyin-pro`, nghe từng câu/cả bài, bật/tắt Pinyin & nghĩa Việt)
     3. `Từ vựng` (Chế độ Bảng & Flashcard lật thẻ + Modal xem thứ tự nét viết động `hanzi-writer` + tra bộ thủ & ví dụ)
     4. `Ngữ pháp` (Điểm ngữ pháp gốc + tab/khối **Kiến thức mở rộng từ Sách học `SCAN0107.pdf`**: Ngữ âm, Cùng đọc bài vè, Món quà của Tiểu Ngữ / Văn hóa & Chữ Hán)
     5. `Bài tập` (Câu hỏi trắc nghiệm gốc — đã khôi phục đáp án chuẩn xác + **câu hỏi Đọc/Từ vựng/Ngữ pháp/Chữ Hán trích xuất bổ sung từ Sách bài tập `SCAN0110.pdf`** chấm điểm ngay + phần **Gõ lại 3 bài khóa** nộp trạng thái *"Đã nộp · Chờ chấm"*)
     6. `Nghe & Shadowing` (Luyện từng câu + ghi âm cả bài, nộp trạng thái *"Đã nộp · Chờ chấm"*)
     7. `Luyện đối thoại` (4 lượt nghe câu hỏi/tình huống & ghi âm trả lời, có chế độ tự động & thủ công, nộp trạng thái *"Đã nộp · Chờ chấm"*)
     8. `Luyện nói với Tiểu Hổ` (Mục cuối cùng — AI Coach 3D đối thoại 1:1)
3. **Bài được giao (`/student/assignments` & `/student/assignments/[id]`)**:
   - Thống kê *Cần hoàn thành / Đang chờ chấm / Đã có kết quả*, bộ lọc trạng thái, danh sách 15 bài tập theo bài học, bấm vào xem chi tiết câu đã làm, bản gõ, bản thu âm và điểm Tiểu Hổ.
4. **Tiến độ (`/student/progress`)**:
   - Tổng quan % hoàn thành khóa HSK 1, số từ vựng đã học, số phần hoàn thành, điểm trung bình trắc nghiệm & luyện nói Tiểu Hổ, bảng tiến độ chi tiết 15 bài.
5. **Tài khoản của tôi (`/student/account`)**:
   - Đổi họ tên hiển thị (lưu `localStorage` và cập nhật ngay lên Sidebar/Trang chủ), form đổi mật khẩu mô phỏng mượt mà, nút Đặt lại dữ liệu học tập nếu muốn học lại từ đầu.

## 4. Đặc tả Mục "Luyện nói với Tiểu Hổ" (15 Bài)
- **Bài 2**: Giữ nguyên 100% kịch bản 6 lượt chuẩn (Tiểu Hổ đóng vai Tiểu Trí hỏi chào, tên, giáo viên/học sinh, quốc tịch Trung Quốc/Việt Nam, rất vui làm quen, tạm biệt).
- **Bài 1 & Bài 3–15**: Mỗi bài có kịch bản 1:1 riêng (5–6 lượt) bám sát đúng nhân vật, ngữ cảnh Bài khóa và 6 từ vựng mục tiêu của bài đó.
- **Trải nghiệm chuẩn đã duyệt**:
  - Linh vật Tiểu Hổ 3D đứng tĩnh sang trọng (không đung đưa, không nhép khẩu hình miệng giả; hiệu ứng hào quang & sóng âm sống động khi AI nói hoặc lắng nghe).
  - Tiêu đề gọn: `"Tiểu Hổ 🐯"`.
  - Khi mở vào mục Luyện nói với Tiểu Hổ: **tự động phát giọng nói câu đầu tiên** của kịch bản ngay lập tức.
  - Mục **"Gợi ý trả lời"** (3 thẻ, không gắn nhãn `(Theo kịch bản)`): bấm vào thẻ **chỉ phát âm thanh mẫu** để nghe học theo chứ không gửi tin nhắn.
  - Báo cáo kết quả cuối buổi: hiển thị điểm phát âm trung bình, số từ mục tiêu đạt được, lịch sử hội thoại, và **chỉ rõ cho người dùng những từ nào phát âm chưa tốt** (không gắn nhãn thừa).
  - Hệ thống API `/api/chat`, `/api/stt`, `/api/tts` dùng Google Gemini API kèm fallback thông minh để luôn hoạt động mượt mà.
