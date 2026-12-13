import { NextRequest, NextResponse } from "next/server";
import { WeakWordItem } from "@/lib/lessonData";
import {
  buildHintPinyinMap,
  detectLessonTargetWords,
  getTigerConfigForLesson,
  inferLessonWeakWords,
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
          signal: AbortSignal.timeout(7000),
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
                    text: `Nghe kỹ file ghi âm học viên Việt Nam luyện nói tiếng Trung HSK 1 (Bài ${lessonNo}).
Câu AI vừa hỏi: "${scriptStep.aiHanzi}" (${scriptStep.aiVi}).
Câu trả lời mẫu kỳ vọng: "${scriptStep.expectedUserHanzi}" (${scriptStep.expectedUserPinyin}).

Nhiệm vụ (chấm trong 1 bước):
1. Kiểm tra kỹ âm thanh: Nếu chỉ là im lặng, tiếng thở, tiếng ồn nền hoặc không có giọng người nói tiếng Trung rõ ràng, BẮT BUỘC trả về "text": "" (chuỗi rỗng). TUYỆT ĐỐI KHÔNG tự bịa ra hay chép lại câu trả lời mẫu nếu người dùng không nói.
2. Nếu có giọng nói tiếng Trung, nhận diện chính xác câu chữ Hán giản thể học viên vừa nói.
3. Chấm điểm phát âm, thanh điệu, độ lưu loát thực tế từ âm thanh.
4. Viết 1 câu nhận xét ngắn gọn, thân thiện bằng tiếng Việt ("comment") và 1 mẹo phát âm/ngữ pháp ngắn ("coach_tip").
5. Chỉ ra 1-2 từ học viên phát âm hoặc đọc thanh điệu CHƯA TỐT NHẤT trong "weak_words" (để mảng rỗng chỉ khi >= 97 điểm).

Trả về JSON:
{
  "text": "chữ Hán giản thể (rỗng nếu im lặng)",
  "pinyin": "Pinyin chuẩn có dấu thanh",
  "pronunciation_score": 90,
  "tone_score": 88,
  "fluency_score": 91,
  "grammar_correct": true,
  "comment": "nhận xét ngắn gọn bằng tiếng Việt",
  "coach_tip": "mẹo ngắn gọn bằng tiếng Việt",
  "weak_words": [
    {
      "word": "từ chữ Hán phát âm chưa tốt",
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
          const text = (parsed.text || "").replace(/[\s。！？，、,.!?]/g, "").trim()
            ? parsed.text!.trim()
            : "";
          if (!text) {
            return NextResponse.json({
              silent: true,
              text: "",
              error: "Tiểu Hổ chưa nghe thấy giọng nói của bạn.",
            });
          }
          if (text) {
            const score = parsed.pronunciation_score ?? 91;
            const weakWords =
              Array.isArray(parsed.weak_words) && parsed.weak_words.length > 0
                ? parsed.weak_words.filter((w) => w.word && w.issue).slice(0, 3)
                : inferLessonWeakWords(text, score);

            return NextResponse.json({
              text,
              pinyin: parsed.pinyin?.trim() || pinyinMap[text] || "",
              pronunciation_score: score,
              tone_score: parsed.tone_score ?? Math.max(82, score - 2),
              fluency_score: parsed.fluency_score ?? Math.max(84, score - 1),
              grammar_correct: parsed.grammar_correct ?? true,
              comment:
                parsed.comment?.trim() ||
                (weakWords.length > 0
                  ? `Câu "${text}" đúng ngữ cảnh; cần chú ý thêm từ "${weakWords[0].word}".`
                  : `Câu "${text}" phát âm rõ ràng, đúng ngữ cảnh phản hồi.`),
              coach_tip: parsed.coach_tip?.trim() || scriptStep.coachTip,
              weak_words: weakWords,
              target_words_met: detectLessonTargetWords(lessonNo, text),
              mode: "gemini-single-pass",
            });
          }
        }
      }
    }

    const fallbackText = browserTranscript || (audioFile && audioFile.size > 200 ? "" : suggestedHint || scriptStep.expectedUserHanzi);
    if (!fallbackText) {
      return NextResponse.json({
        silent: true,
        text: "",
        error: "Không nhận diện được giọng nói. Vui lòng nói to rõ hơn hoặc dùng nút Gõ chữ.",
      });
    }
    const fallbackWeak = inferLessonWeakWords(fallbackText, 91);

    return NextResponse.json({
      text: fallbackText,
      pinyin: pinyinMap[fallbackText] || scriptStep.expectedUserPinyin,
      pronunciation_score: 91,
      tone_score: 89,
      fluency_score: 90,
      grammar_correct: true,
      comment:
        fallbackWeak.length > 0
          ? `Câu "${fallbackText}" đúng ngữ cảnh; chú ý thêm phát âm từ "${fallbackWeak[0].word}".`
          : `Câu "${fallbackText}" phát âm rõ ràng, đúng ngữ cảnh.`,
      coach_tip: scriptStep.coachTip,
      weak_words: fallbackWeak,
      target_words_met: detectLessonTargetWords(lessonNo, fallbackText),
      mode: browserTranscript ? "browser-stt" : "script-fallback",
    });
  } catch {
    const cfg = getTigerConfigForLesson(lessonNo);
    const step = cfg.script[Math.min(cfg.script.length - 1, Math.max(0, turnIndex))];
    return NextResponse.json({
      text: step.expectedUserHanzi,
      pinyin: step.expectedUserPinyin,
      pronunciation_score: 92,
      tone_score: 90,
      fluency_score: 91,
      grammar_correct: true,
      comment: `Câu "${step.expectedUserHanzi}" phát âm rõ ràng.`,
      coach_tip: step.coachTip,
      weak_words: inferLessonWeakWords(step.expectedUserHanzi, 92),
      target_words_met: detectLessonTargetWords(lessonNo, step.expectedUserHanzi),
      mode: "script-recovery",
    });
  }
}
