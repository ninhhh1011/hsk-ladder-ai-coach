import { NextRequest, NextResponse } from "next/server";
import { WeakWordItem } from "@/lib/lessonData";
import {
  buildHintPinyinMap,
  detectLessonTargetWords,
  getTigerConfigForLesson,
} from "@/lib/tigerScripts";

interface GeminiSttAssessment {
  text?: string;
  pinyin?: string;
  pronunciation_score?: number;
  tone_score?: number;
  fluency_score?: number;
  comment?: string;
  grammar_correct?: boolean;
  coach_tip?: string;
  weak_words?: WeakWordItem[];
}

export async function POST(req: NextRequest) {
  let lessonNo = 2;
  let turnIndex = 0;
  try {
    const formData = await req.formData();
    const audioFile = formData.get("audio") as File | null;
    const browserTranscript = (formData.get("browserTranscript") as string | null)?.trim() || "";
    const suggestedHint = (formData.get("suggestedHint") as string | null)?.trim() || "";
    turnIndex = Number(formData.get("turnIndex") || 0);
    lessonNo = Number(formData.get("lessonNo") || 2);

    const cfg = getTigerConfigForLesson(lessonNo);
    const pinyinMap = buildHintPinyinMap(lessonNo);
    const scriptStep =
      cfg.script[Math.min(cfg.script.length - 1, Math.max(0, turnIndex))];

    const googleKey =
      process.env.GOOGLE_API_KEY?.trim() || process.env.GEMINI_API_KEY?.trim();

    if (googleKey && audioFile && audioFile.size > 200) {
      const arrayBuffer = await audioFile.arrayBuffer();
      const base64Audio = Buffer.from(arrayBuffer).toString("base64");
      const rawMime = (audioFile.type || "audio/webm").split(";")[0].trim();

      const geminiSttRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent?key=${encodeURIComponent(
          googleKey
        )}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(12000),
          body: JSON.stringify({
            contents: [
              {
                role: "user",
                parts: [
                  {
                    inlineData: {
                      mimeType: rawMime || "audio/webm",
                      data: base64Audio,
                    },
                  },
                  {
                    text: `Bạn là hệ thống nhận diện giọng nói (ASR) và đánh giá phát âm tiếng Trung HSK 1.
Ngữ cảnh hội thoại: đối phương vừa nói "${scriptStep.aiHanzi}" (${scriptStep.aiVi}).

Nhiệm vụ (nghe thuần từ file âm thanh, KHÔNG tự bịa hay đoán theo câu mẫu):
1. Kiểm tra kỹ âm thanh: Nếu chỉ là im lặng, tiếng thở, tiếng gõ/ồn nền, hoặc không có giọng người nói tiếng Trung rõ ràng, BẮT BUỘC trả về "text": "" (chuỗi rỗng).
2. Nếu có giọng người nói tiếng Trung, chép lại CHÍNH XÁC nguyên văn chữ Hán giản thể mà người học thực sự đã nói (kể cả khi nói sai ngữ pháp hoặc nói khác ý).
3. Chấm điểm phát âm, thanh điệu, độ lưu loát dựa trên giọng nói thực tế nghe được.
4. Viết 1 câu nhận xét ngắn gọn bằng tiếng Việt ("comment") và 1 mẹo phát âm/ngữ pháp ngắn ("coach_tip").
5. Chỉ liệt kê từ vào "weak_words" nếu bạn thực sự nghe thấy từ đó phát âm/thanh điệu chưa chuẩn; nếu phát âm ổn hãy để mảng rỗng [].

Trả về JSON:
{
  "text": "chữ Hán giản thể thực tế nghe được (rỗng nếu im lặng/không có tiếng Trung)",
  "pinyin": "Pinyin chuẩn của câu nghe được",
  "pronunciation_score": 88,
  "tone_score": 86,
  "fluency_score": 89,
  "grammar_correct": true,
  "comment": "nhận xét ngắn gọn bằng tiếng Việt",
  "coach_tip": "mẹo ngắn gọn bằng tiếng Việt",
  "weak_words": [
    {
      "word": "từ chữ Hán nghe được phát âm chưa tốt",
      "pinyin": "pinyin chuẩn",
      "issue": "mô tả ngắn gọn lỗi phát âm/thanh điệu nghe được"
    }
  ]
}`,
                  },
                ],
              },
            ],
            generationConfig: {
              temperature: 0.15,
              responseMimeType: "application/json",
              thinkingConfig: { thinkingBudget: 0 },
            },
          }),
        }
      );

      if (geminiSttRes.ok) {
        const result = await geminiSttRes.json();
        const rawJson: string =
          result.candidates?.[0]?.content?.parts?.find(
            (p: { text?: string }) => typeof p.text === "string"
          )?.text || "";
        if (rawJson) {
          const parsed = JSON.parse(rawJson) as GeminiSttAssessment;
          const rawText = (parsed.text || "").trim();
          const hasChinese = /[\u4e00-\u9fff]/.test(rawText);
          const text = hasChinese ? rawText : "";
          if (!text) {
            return NextResponse.json({
              silent: true,
              text: "",
              error: rawText
                ? "Hệ thống chỉ nhận diện tiếng Trung. Hãy nói bằng tiếng Trung nhé!"
                : "Tiểu Hổ chưa nghe thấy giọng nói của bạn.",
            });
          }
          if (text) {
            const score = parsed.pronunciation_score ?? 88;
            const weakWords = Array.isArray(parsed.weak_words)
              ? parsed.weak_words.filter((w) => w.word && w.issue).slice(0, 3)
              : [];

            return NextResponse.json({
              text,
              pinyin: parsed.pinyin?.trim() || pinyinMap[text] || "",
              pronunciation_score: score,
              tone_score: parsed.tone_score ?? Math.max(75, score - 2),
              fluency_score: parsed.fluency_score ?? Math.max(75, score - 1),
              grammar_correct: parsed.grammar_correct ?? true,
              comment:
                parsed.comment?.trim() ||
                (weakWords.length > 0
                  ? `Câu "${text}" đúng ngữ cảnh; cần chú ý thêm từ "${weakWords[0].word}".`
                  : `Câu "${text}" phát âm rõ ràng, đúng ngữ cảnh phản hồi.`),
              coach_tip: parsed.coach_tip?.trim() || scriptStep.coachTip,
              weak_words: weakWords,
              target_words_met: detectLessonTargetWords(lessonNo, text),
              mode: "gemini-pure-asr",
            });
          }
        }
      }
    }

    if (!browserTranscript || !/[\u4e00-\u9fff]/.test(browserTranscript)) {
      return NextResponse.json({
        silent: true,
        text: "",
        error: "Không nhận diện được giọng nói tiếng Trung. Vui lòng nói to rõ hơn hoặc dùng nút Gõ chữ.",
      });
    }

    return NextResponse.json({
      text: browserTranscript,
      pinyin: pinyinMap[browserTranscript] || "",
      pronunciation_score: 88,
      tone_score: 86,
      fluency_score: 88,
      grammar_correct: true,
      comment: `Đã nhận diện câu "${browserTranscript}".`,
      coach_tip: scriptStep.coachTip,
      weak_words: [],
      target_words_met: detectLessonTargetWords(lessonNo, browserTranscript),
      mode: "browser-stt",
    });
  } catch {
    return NextResponse.json({
      silent: true,
      text: "",
      error: "Không thể xử lý âm thanh lúc này. Vui lòng thử lại hoặc dùng nút Gõ chữ.",
    });
  }
}
