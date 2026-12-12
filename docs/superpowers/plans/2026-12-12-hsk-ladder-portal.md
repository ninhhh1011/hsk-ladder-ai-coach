# HSK Ladder Full Student Portal + Tiểu Hổ AI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Xây dựng trọn bộ Không gian Học viên HSK Ladder (15 bài New HSK 1) với giao diện/màu sắc chuẩn web gốc, 633 file MP3 offline, 285 trang sách WebP, bài tập & kiến thức trích xuất bổ sung từ 2 file PDF, lưu tiến độ trình duyệt và mục cuối "Luyện nói với Tiểu Hổ" cho cả 15 bài.

**Architecture:** Ứng dụng Next.js 14 App Router tĩnh hóa toàn bộ dữ liệu bài học (`data/lessons.ts`, `data/workbookExtras.ts`, `data/tigerScripts.ts`), tài nguyên âm thanh (`public/audio/lessons/...`) và trang sách (`public/books/...`), kết hợp trạng thái người học lưu trên `localStorage` + `IndexedDB` (`lib/studentStore.ts`) và 3 route AI (`/api/chat`, `/api/stt`, `/api/tts`) sử dụng Google Gemini.

**Tech Stack:** Next.js 14.2, React 18, TypeScript, CSS gốc HSK Ladder + Tailwind CSS, `lucide-react`, `pinyin-pro`, `hanzi-writer`, Google Gemini API.

**Spec:** `docs/superpowers/specs/2026-12-12-hsk-ladder-portal-design.md`

## Global Constraints
- Màu sắc & giao diện đồng bộ 100% với web cũ HSK Ladder (đỏ son `#C41A1F`, nền kem hồng, ruby pinyin nhiều màu theo thanh điệu, logo mới `/logo-hsk-ladder.jpg`).
- Bài 1 hiển thị 8 phần (có Video bài giảng), Bài 2–15 ẩn Video khi `videos.length === 0` (hiển thị 7 phần), mục cuối luôn là `"Luyện nói với Tiểu Hổ"`.
- Giữ đúng cơ chế chấm bài như web cũ: Trắc nghiệm & Tiểu Hổ chấm điểm ngay; Gõ bài khóa, Nghe & Shadowing, Luyện đối thoại 4 lượt hiện `"Đã nộp · Chờ chấm"`.
- Mục Tiểu Hổ: tự động nói câu đầu tiên khi mở; tiêu đề `"Tiểu Hổ 🐯"`; mục `"Gợi ý trả lời"` bấm chỉ phát âm mẫu không gửi; báo cáo cuối buổi chỉ rõ từ nào phát âm chưa tốt.
- Không commit 2 file PDF gốc nặng 144 MB lên Git (`*.pdf` trong `.gitignore`); dùng ảnh trang sách WebP nén trong `public/books/`.

## Review Focus
- Khi mở bất kỳ bài nào trong 15 bài, tất cả file MP3 từ vựng/bài khóa/đối thoại phải phát từ `/audio/...` nội bộ không gọi domain Supabase cũ.
- Khi bấm "Xem Sách học" hoặc "Xem Sách bài tập" ở Bài N (1..15), trình xem sách phải mở đúng trang bắt đầu của Bài N.
- Khi bấm câu trả lời trắc nghiệm (cả câu gốc web cũ lẫn câu bổ sung từ `SCAN0110.pdf`), hệ thống chấm đúng/sai ngay không cần server action cũ.
- Khi mở mục "Luyện nói với Tiểu Hổ" ở bất kỳ bài nào (1..15), Tiểu Hổ phải tự động đọc câu đầu tiên của đúng kịch bản bài đó.
- Khi reload trình duyệt (`F5`), tiến độ phần đã học, tên học viên, bài nộp chờ chấm và bản thu âm vẫn giữ nguyên đầy đủ.

---

### Task 1: Cài đặt thư viện chuẩn (`pinyin-pro`, `hanzi-writer`), tải 633 MP3 offline & xuất 285 trang sách WebP
- [ ] Cài `pinyin-pro` và `hanzi-writer` vào `package.json`.
- [ ] Copy logo mới vào `public/logo-hsk-ladder.jpg`.
- [ ] Viết & chạy script tải toàn bộ 633 MP3 từ `all-15-lessons.json` về `public/audio/lessons/...` và tạo bảng map URL cũ → `/audio/lessons/...`.
- [ ] Viết & chạy script Python (`pymupdf` + `Pillow` hoặc WebP) xuất 142 trang `SCAN0107.pdf` → `public/books/textbook/p001.webp..p142.webp` và 143 trang `SCAN0110.pdf` → `public/books/workbook/p001.webp..p143.webp`, kèm bảng mục lục trang chính xác cho Bài 1..15.

### Task 2: Trích xuất câu hỏi bổ sung từ `SCAN0110.pdf`, kiến thức mở rộng từ `SCAN0107.pdf` & khôi phục đáp án trắc nghiệm gốc
- [ ] Duyệt nội dung 15 bài trong Sách học & Sách bài tập để biên soạn:
  - Đáp án chuẩn (`correctAnswer`) cho toàn bộ câu trắc nghiệm gốc của 15 bài trên web cũ.
  - Bộ câu hỏi trắc nghiệm bổ sung từ Sách bài tập `SCAN0110.pdf` (Đọc hiểu, Chọn từ điền chỗ trống, Ngữ pháp, Ngữ âm/Chữ Hán) cho từng bài (Bài 1 → Bài 15).
  - Nội dung Kiến thức mở rộng từ Sách học `SCAN0107.pdf` (Ngữ âm, Cùng đọc bài vè Bài 1–3, Món quà của Tiểu Ngữ / Văn hóa & Chữ Hán) cho từng bài.
- [ ] Chuẩn hóa dữ liệu hợp nhất của 15 bài vào `lib/hsk1Data.ts` / `lib/lessonsData.json`.

### Task 3: Biên soạn 15 kịch bản "Luyện nói với Tiểu Hổ" & nâng cấp API `/api/chat` theo từng bài
- [ ] Tạo `lib/tigerScripts.ts` chứa đủ 15 kịch bản hội thoại 1:1 (Bài 2 giữ nguyên 100% kịch bản Tiểu Trí 6 lượt đã duyệt; Bài 1 và Bài 3–15 bám sát Bài khóa & 6 từ vựng mục tiêu của bài).
- [ ] Cập nhật `/api/chat/route.ts` nhận `lessonNumber` (1..15) để đánh giá phát âm, từ phát âm chưa chuẩn (`weak_words`), ngữ pháp và phản hồi đúng kịch bản của từng bài.

### Task 4: Xây dựng hệ thống lưu trữ học viên (`lib/studentStore.ts`) & CSS/Layout gốc Không gian Học viên
- [ ] Tích hợp bộ CSS gốc HSK Ladder (`app/hsk-portal.css`) giữ nguyên 100% biến màu `#C41A1F`, font chữ, layout Sidebar/Topbar/MobileNav, thẻ bài học, Ruby Pinyin theo thanh điệu.
- [ ] Xây dựng `lib/studentStore.ts` (`localStorage` + `IndexedDB` cho Blob ghi âm) quản lý hồ sơ học viên, tiến độ phần học, bài nộp trắc nghiệm, bài gõ chờ chấm, bản thu Shadowing/Đối thoại chờ chấm và lịch sử điểm Tiểu Hổ.
- [ ] Xây dựng `components/portal/StudentShell.tsx` và `components/portal/BookViewerModal.tsx`.

### Task 5: Xây dựng đầy đủ 8 Module trong Chi tiết Bài học (`/student/lessons/[id]`) & 4 Trang điều hướng
- [ ] Xây dựng `LessonExperience` cùng 8 View thành phần:
  1. `VideoView` (YouTube embed danh sách video)
  2. `ReadingView` (Bài khóa với Ruby Pinyin đổi màu thanh điệu, phát audio từng câu & cả bài, ẩn/hiện Pinyin & dịch)
  3. `VocabularyView` (Bảng từ vựng + Flashcard lật thẻ + Modal viết nét chữ `hanzi-writer`)
  4. `GrammarView` (Ngữ pháp chuẩn + Khối Kiến thức mở rộng từ Sách học `SCAN0107.pdf`)
  5. `ExerciseView` (Trắc nghiệm gốc + bài tập bổ sung từ Sách bài tập `SCAN0110.pdf` chấm ngay + Gõ lại 3 bài khóa nộp chờ chấm)
  6. `ListeningView` (Nghe & Shadowing từng câu + ghi âm cả bài lưu IndexedDB, nộp chờ chấm)
  7. `DialogueView` (Luyện đối thoại 4 lượt chế độ tự động & thủ công, lưu IndexedDB, nộp chờ chấm)
  8. `TigerCoachView` (Mục cuối "Luyện nói với Tiểu Hổ" tích hợp mượt mà trong giao diện bài học, tự nói câu đầu tiên, gợi ý bấm phát âm mẫu, báo cáo từ phát âm chưa tốt)
- [ ] Xây dựng các route:
  - `app/page.tsx` (redirect sang `/student`)
  - `app/student/page.tsx` (Trang chủ & Danh sách 15 bài học)
  - `app/student/lessons/[id]/page.tsx` (Chi tiết bài học)
  - `app/student/assignments/page.tsx` & `app/student/assignments/[id]/page.tsx` (Bài được giao & chi tiết bài nộp)
  - `app/student/progress/page.tsx` (Tiến độ học tập)
  - `app/student/account/page.tsx` (Tài khoản của tôi)

### Task 6: Kiểm thử build TypeScript/Next.js & xác minh trực tiếp trên trình duyệt
- [ ] Chạy kiểm tra dữ liệu tự động (đảm bảo 15/15 bài đủ audio offline, đủ trang sách WebP, đủ đáp án trắc nghiệm, đủ 15 kịch bản Tiểu Hổ).
- [ ] Chạy `npm run build` đảm bảo 0 lỗi TypeScript/ESLint/Next build.
- [ ] Khởi động dev server và kiểm tra thực tế tất cả các trang & tính năng.
