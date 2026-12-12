import raw from "@/data/lessons.json";

export interface Sentence { id: string; hanzi: string; pinyin: string | null; vi: string | null; audio: string | null }
export interface LessonText { id: string; speaker: string | null; hanzi: string; pinyin: string | null; vi: string | null; audio: string | null; sentences: Sentence[] }
export interface Vocab { id: string; hanzi: string; pinyin: string; hanViet: string | null; meaning: string | null; type: string | null; exHanzi: string | null; exPinyin: string | null; exVi: string | null; audio: string | null }
export interface GrammarPoint { structure: string; explanation: string; example_hanzi: string; example_pinyin: string; example_translation: string }
export interface QuizItem { id: string; question: string; options: string[]; correctAnswer: string; source?: "workbook" }
export interface TypingItem { id: string; question: string; lessonTextId: string }
export interface DialoguePrompt { id: string; type: string; hanzi: string; pinyin: string | null; vi: string | null; audio: string | null }
export interface VideoItem { id: string; title: string; youtubeId?: string; videoUrl?: string }
export interface NoteItem { badge: string; title: string; content: string; examples: { hanzi: string; pinyin: string; vi: string }[] }
export interface Lesson {
  no: number; id: string; title: string; fullAudioUrl: string | null;
  grammar: GrammarPoint[]; texts: LessonText[]; vocab: Vocab[]; quiz: QuizItem[]; typing: TypingItem[];
  dialogue: DialoguePrompt[]; videos: VideoItem[]; notes: NoteItem[];
}

export const LESSONS = raw as unknown as Lesson[];
export const getLessonById = (id: string) => LESSONS.find((l) => l.id === id);
export const getLessonByNo = (no: number) => LESSONS.find((l) => l.no === no);

/** Trang bắt đầu (số file p###.webp) của mỗi bài trong Sách học & Sách bài tập. */
export const TEXTBOOK_START = [15, 19, 24, 32, 41, 49, 59, 68, 75, 84, 92, 100, 109, 117, 126];
export const WORKBOOK_START = [9, 13, 17, 21, 30, 39, 47, 56, 65, 74, 83, 92, 101, 110, 119];
export const BOOK_PAGES = { textbook: 142, workbook: 143 } as const;
export type BookKind = keyof typeof BOOK_PAGES;
export const bookPageSrc = (kind: BookKind, page: number) => `/books/${kind}/p${String(page).padStart(3, "0")}.webp`;
export const bookStart = (kind: BookKind, lessonNo: number) => (kind === "textbook" ? TEXTBOOK_START : WORKBOOK_START)[lessonNo - 1];

/** Mục "Luyện nói với Tiểu Hổ" luôn là phần cuối. Video chỉ có khi bài có video. */
export type ModuleId = "video" | "reading" | "vocabulary" | "grammar" | "exercise" | "listening" | "dialogue" | "tiger";
export function lessonModules(l: Lesson): { id: ModuleId; title: string; description: string; count: string }[] {
  const m: { id: ModuleId; title: string; description: string; count: string }[] = [];
  if (l.videos.length) m.push({ id: "video", title: "Video bài giảng", description: "Xem lại bài giảng trên lớp", count: `${l.videos.length} video` });
  const mc = l.quiz.length;
  m.push(
    { id: "reading", title: "Bài khóa", description: "Đọc và hiểu hội thoại", count: `${l.texts.length} bài khóa` },
    { id: "vocabulary", title: "Từ vựng", description: "Từ mới và cách sử dụng", count: `${l.vocab.length} từ` },
    { id: "grammar", title: "Ngữ pháp", description: "Cấu trúc, ví dụ và kiến thức mở rộng", count: `${l.grammar.length} điểm` },
    { id: "exercise", title: "Bài tập", description: "Trắc nghiệm và gõ lại bài khóa", count: `${mc} câu + ${l.typing.length} bài gõ` },
    { id: "listening", title: "Nghe & Shadowing", description: "Nghe và đọc lại", count: "Từng câu + cả bài" },
    { id: "dialogue", title: "Luyện đối thoại", description: "Trả lời bằng giọng nói", count: `${l.dialogue.length} lượt` },
    { id: "tiger", title: "Luyện nói với Tiểu Hổ", description: "Hội thoại 1:1 cùng AI Coach", count: "Hội thoại AI" },
  );
  return m;
}
