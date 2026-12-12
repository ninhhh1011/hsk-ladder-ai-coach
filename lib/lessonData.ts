export interface SmartHint {
  hz: string;
  py: string;
  vi: string;
}

export interface WeakWordItem {
  word: string;
  pinyin: string;
  issue: string;
}

export interface ChatApiResponse {
  ai_response_hanzi: string;
  ai_response_pinyin: string;
  ai_response_vi: string;
  smart_hints: SmartHint[];
  feedback: {
    score: number;
    comment: string;
    grammar_correct: boolean;
    tone_score?: number;
    fluency_score?: number;
    coach_tip?: string;
    weak_words?: WeakWordItem[];
  };
  target_words_met: string[];
  is_finished: boolean;
}

export interface TargetVocabItem {
  hanzi: string;
  pinyin: string;
  meaningVi: string;
  exampleHz: string;
}

export interface DialogueScriptStep {
  stepIndex: number;
  aiHanzi: string;
  aiPinyin: string;
  aiVi: string;
  expectedUserHanzi: string;
  expectedUserPinyin: string;
  expectedUserVi: string;
  smartHints: SmartHint[];
  coachTip: string;
  isFinished?: boolean;
}

// 6 core HSK 1 vocabulary items matching the exact Xiao Zhi & Wang Ming dialogue script
export const TARGET_VOCABULARY: TargetVocabItem[] = [
  { hanzi: "你好", pinyin: "nǐ hǎo", meaningVi: "xin chào", exampleHz: "你好！" },
  { hanzi: "叫", pinyin: "jiào", meaningVi: "tên là / gọi là", exampleHz: "我叫王明。" },
  { hanzi: "老师", pinyin: "lǎoshī", meaningVi: "giáo viên", exampleHz: "你是老师吗？" },
  { hanzi: "学生", pinyin: "xuésheng", meaningVi: "học sinh", exampleHz: "不是，我是学生。" },
  { hanzi: "越南人", pinyin: "Yuènán rén", meaningVi: "người Việt Nam", exampleHz: "不是，我是越南人。" },
  { hanzi: "再见", pinyin: "zàijiàn", meaningVi: "tạm biệt", exampleHz: "我也很高兴。再见！" },
];

export const TARGET_WORD_KEYS = TARGET_VOCABULARY.map((item) => item.hanzi);

// Exact step-by-step script provided by the user:
// 0) AI: 你好！ -> Bạn: 你好！
// 1) AI: 你叫什么名字？ -> Bạn: 我叫王明。你呢？
// 2) AI: 我叫小智。你是老师吗？ -> Bạn: 不是，我是学生。你是学生吗？
// 3) AI: 我不是学生，我是AI。你是中国人吗？ -> Bạn: 不是，我是越南人。
// 4) AI: 认识你很高兴！ -> Bạn: 我也很高兴。再见！
// 5) AI: 再见！ (Hoàn thành 5/5 lượt nói)
export const LESSON_DIALOGUE_SCRIPT: DialogueScriptStep[] = [
  {
    stepIndex: 0,
    aiHanzi: "你好！",
    aiPinyin: "Nǐ hǎo!",
    aiVi: "Xin chào!",
    expectedUserHanzi: "你好！",
    expectedUserPinyin: "Nǐ hǎo!",
    expectedUserVi: "Xin chào!",
    smartHints: [
      { hz: "你好！", py: "Nǐ hǎo!", vi: "Xin chào!" },
      { hz: "你好，小智！", py: "Nǐ hǎo, Xiǎo Zhì!", vi: "Xin chào Tiểu Trí!" },
      { hz: "你好！很高兴认识你。", py: "Nǐ hǎo! Hěn gāoxìng rènshi nǐ.", vi: "Xin chào! Rất vui được làm quen." },
    ],
    coachTip: 'Khi 2 thanh 3 đi liền nhau trong "你好", chữ "你" đọc biến điệu lên thành thanh 2 (ní hǎo).',
  },
  {
    stepIndex: 1,
    aiHanzi: "你叫什么名字？",
    aiPinyin: "Nǐ jiào shénme míngzi?",
    aiVi: "Bạn tên là gì?",
    expectedUserHanzi: "我叫王明。你呢？",
    expectedUserPinyin: "Wǒ jiào Wáng Míng. Nǐ ne?",
    expectedUserVi: "Tôi tên là Vương Minh. Còn bạn?",
    smartHints: [
      { hz: "我叫王明。你呢？", py: "Wǒ jiào Wáng Míng. Nǐ ne?", vi: "Tôi tên là Vương Minh. Còn bạn?" },
      { hz: "我叫阮文宁。你呢？", py: "Wǒ jiào Ruǎn Wénníng. Nǐ ne?", vi: "Tôi tên là Nguyễn Văn Ninh. Còn bạn?" },
      { hz: "我叫王明，你叫什么名字？", py: "Wǒ jiào Wáng Míng, nǐ jiào shénme míngzi?", vi: "Tôi tên là Vương Minh, bạn tên là gì?" },
    ],
    coachTip: 'Dùng "你呢？" (Nǐ ne? - Còn bạn thì sao?) cuối câu giúp hỏi ngược lại tự nhiên như người bản xứ.',
  },
  {
    stepIndex: 2,
    aiHanzi: "我叫小智。你是老师吗？",
    aiPinyin: "Wǒ jiào Xiǎo Zhì. Nǐ shì lǎoshī ma?",
    aiVi: "Tôi tên là Tiểu Trí. Bạn là giáo viên à?",
    expectedUserHanzi: "不是，我是学生。你是学生吗？",
    expectedUserPinyin: "Bú shì, wǒ shì xuésheng. Nǐ shì xuésheng ma?",
    expectedUserVi: "Không phải, tôi là học sinh. Bạn là học sinh à?",
    smartHints: [
      {
        hz: "不是，我是学生。你是学生吗？",
        py: "Bú shì, wǒ shì xuésheng. Nǐ shì xuésheng ma?",
        vi: "Không phải, tôi là học sinh. Bạn là học sinh à?",
      },
      {
        hz: "不是，我是学生。你是老师吗？",
        py: "Bú shì, wǒ shì xuésheng. Nǐ shì lǎoshī ma?",
        vi: "Không phải, tôi là học sinh. Bạn là giáo viên à?",
      },
      {
        hz: "是的，我是老师。你是学生吗？",
        py: "Shì de, wǒ shì lǎoshī. Nǐ shì xuésheng ma?",
        vi: "Đúng vậy, tôi là giáo viên. Bạn là học sinh à?",
      },
    ],
    coachTip: 'Lưu ý biến điệu chữ "不": đứng trước thanh 4 như "是 (shì)" sẽ đọc thành thanh 2 "bú shì".',
  },
  {
    stepIndex: 3,
    aiHanzi: "我不是学生，我是AI。你是中国人吗？",
    aiPinyin: "Wǒ bú shì xuésheng, wǒ shì AI. Nǐ shì Zhōngguó rén ma?",
    aiVi: "Tôi không phải học sinh, tôi là AI. Bạn là người Trung Quốc à?",
    expectedUserHanzi: "不是，我是越南人。",
    expectedUserPinyin: "Bú shì, wǒ shì Yuènán rén.",
    expectedUserVi: "Không phải, tôi là người Việt Nam.",
    smartHints: [
      { hz: "不是，我是越南人。", py: "Bú shì, wǒ shì Yuènán rén.", vi: "Không phải, tôi là người Việt Nam." },
      { hz: "我不是中国人，我是越南人。", py: "Wǒ bú shì Zhōngguó rén, wǒ shì Yuènán rén.", vi: "Tôi không phải người Trung Quốc, tôi là người Việt Nam." },
      { hz: "不是，我是越南学生。", py: "Bú shì, wǒ shì Yuènán xuésheng.", vi: "Không phải, tôi là học sinh Việt Nam." },
    ],
    coachTip: 'Mẫu câu "Tên nước + 人 (rén)" dùng để chỉ quốc tịch: 越南人 (người Việt Nam), 中国人 (người Trung Quốc).',
  },
  {
    stepIndex: 4,
    aiHanzi: "认识你很高兴！",
    aiPinyin: "Rènshi nǐ hěn gāoxìng!",
    aiVi: "Rất vui được làm quen với bạn!",
    expectedUserHanzi: "我也很高兴。再见！",
    expectedUserPinyin: "Wǒ yě hěn gāoxìng. Zàijiàn!",
    expectedUserVi: "Tôi cũng rất vui. Tạm biệt!",
    smartHints: [
      { hz: "我也很高兴。再见！", py: "Wǒ yě hěn gāoxìng. Zàijiàn!", vi: "Tôi cũng rất vui. Tạm biệt!" },
      { hz: "认识你我也很高兴。再见！", py: "Rènshi nǐ wǒ yě hěn gāoxìng. Zàijiàn!", vi: "Rất vui được làm quen với bạn. Tạm biệt!" },
      { hz: "我也很高兴！小智再见！", py: "Wǒ yě hěn gāoxìng! Xiǎo Zhì zàijiàn!", vi: "Tôi cũng rất vui! Tạm biệt Tiểu Trí!" },
    ],
    coachTip: 'Phó từ "也 (yě - cũng)" luôn đứng trước động từ hoặc phó từ chỉ mức độ: "我也很高兴".',
  },
  {
    stepIndex: 5,
    aiHanzi: "再见！",
    aiPinyin: "Zàijiàn!",
    aiVi: "Tạm biệt!",
    expectedUserHanzi: "再见！",
    expectedUserPinyin: "Zàijiàn!",
    expectedUserVi: "Tạm biệt!",
    smartHints: [
      { hz: "你好！", py: "Nǐ hǎo!", vi: "Bắt đầu chào hỏi lại từ đầu" },
      { hz: "我叫王明。你呢？", py: "Wǒ jiào Wáng Míng. Nǐ ne?", vi: "Tôi tên là Vương Minh. Còn bạn?" },
      { hz: "再见！", py: "Zàijiàn!", vi: "Tạm biệt!" },
    ],
    coachTip: 'Xuất sắc! Bạn đã hoàn thành trọn vẹn kịch bản 5 lượt hội thoại với Tiểu Trí (Tiểu Hổ AI)!',
    isFinished: true,
  },
];

export const TOTAL_SCRIPT_TURNS = 5;

export const INITIAL_AI_MESSAGE = {
  hanzi: LESSON_DIALOGUE_SCRIPT[0].aiHanzi,
  pinyin: LESSON_DIALOGUE_SCRIPT[0].aiPinyin,
  vi: LESSON_DIALOGUE_SCRIPT[0].aiVi,
  durationSec: 2,
};

export const INITIAL_STUDENT_TURN = {
  hanzi: "Hãy bấm giữ micro bên dưới để nói lời chào “你好！”",
  pinyin: "Nǐ hǎo! — Xin chào!",
  score: 95,
  toneScore: 93,
  fluencyScore: 91,
  grammarCorrect: true,
  comment: "Tiểu Hổ vừa chào bạn! Hãy đáp lại lời chào nhé.",
  coachTip: LESSON_DIALOGUE_SCRIPT[0].coachTip,
  weakWords: [] as WeakWordItem[],
  hasSpoken: false,
};

const PHONETIC_PITFALLS: Array<{ match: string; item: WeakWordItem }> = [
  {
    match: "你好",
    item: {
      word: "好",
      pinyin: "hǎo",
      issue: "Thanh 3 cuối câu hạ giọng chưa đủ sâu sau khi biến điệu chữ '你'.",
    },
  },
  {
    match: "叫",
    item: {
      word: "叫",
      pinyin: "jiào",
      issue: "Thanh 4 cần dứt khoát và hạ cao độ nhanh hơn.",
    },
  },
  {
    match: "名字",
    item: {
      word: "名字",
      pinyin: "míngzi",
      issue: "Âm tiết 'zi' mang thanh nhẹ nên cần đọc lướt nhẹ và ngắn hơn.",
    },
  },
  {
    match: "不是",
    item: {
      word: "不是",
      pinyin: "bú shì",
      issue: "Biến điệu 'bú' (thanh 2) và âm cong lưỡi 'shì' (thanh 4) chưa thật rõ.",
    },
  },
  {
    match: "学生",
    item: {
      word: "学生",
      pinyin: "xuésheng",
      issue: "Âm tròn môi 'xué' và thanh nhẹ ở chữ 'sheng' cần mềm hơn.",
    },
  },
  {
    match: "老师",
    item: {
      word: "老师",
      pinyin: "lǎoshī",
      issue: "Âm cong lưỡi thanh 1 của 'shī' cần giữ đều hơi hơn.",
    },
  },
  {
    match: "越南人",
    item: {
      word: "越南人",
      pinyin: "Yuènán rén",
      issue: "Âm tròn môi 'Yuè' và phụ âm cong lưỡi 'rén' còn hơi nhẹ.",
    },
  },
  {
    match: "高兴",
    item: {
      word: "高兴",
      pinyin: "gāoxìng",
      issue: "Âm mũi sau '-ng' và thanh 4 ở chữ 'xìng' chưa xuống hết thanh.",
    },
  },
  {
    match: "再见",
    item: {
      word: "再见",
      pinyin: "zàijiàn",
      issue: "Hai thanh 4 liên tiếp cần nhấn dứt khoát ở chữ 'zài'.",
    },
  },
];

export function inferFallbackWeakWords(text: string, score: number): WeakWordItem[] {
  if (score >= 97) return [];
  const matches = PHONETIC_PITFALLS.filter((p) => text.includes(p.match)).map((p) => p.item);
  return matches.slice(0, 2);
}

export const INITIAL_SMART_HINTS: SmartHint[] = LESSON_DIALOGUE_SCRIPT[0].smartHints;

export const INITIAL_MET_WORDS: string[] = [];

export function detectTargetWords(text: string): string[] {
  return TARGET_WORD_KEYS.filter((word) => text.includes(word));
}

export const PINYIN_LOOKUP: Record<string, string> = Object.fromEntries(
  LESSON_DIALOGUE_SCRIPT.flatMap((step) =>
    step.smartHints.map((h) => [h.hz, h.py] as const)
  )
);
