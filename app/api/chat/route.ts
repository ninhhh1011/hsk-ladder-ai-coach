import { NextRequest, NextResponse } from "next/server";
import {
  ChatApiResponse,
  detectTargetWords,
  inferFallbackWeakWords,
  LESSON_DIALOGUE_SCRIPT,
  TARGET_WORD_KEYS,
  TOTAL_SCRIPT_TURNS,
  WeakWordItem,
} from "@/lib/lessonData";

interface ConversationMessage {
  role: "ai" | "user";
  hanzi: string;
}

interface SttAudioAssessment {
  pronunciation_score?: number;
  tone_score?: number;
  fluency_score?: number;
  weak_words?: WeakWordItem[];
}

function getNextScriptStep(turnNumber: number, userMessage: string) {
  if (userMessage.includes("再见") && turnNumber >= 4) {
    return LESSON_DIALOGUE_SCRIPT[5];
  }
  const clampedIdx = Math.max(1, Math.min(LESSON_DIALOGUE_SCRIPT.length - 1, turnNumber));
  return LESSON_DIALOGUE_SCRIPT[clampedIdx];
}

function buildScriptedResponse(
  userMessage: string,
  turnNumber: number,
  existingMetWords: string[],
  audioAssessment?: SttAudioAssessment
): ChatApiResponse {
  const cleanMsg = userMessage.trim() || "你好！";
  const currentExpectedStep =
    LESSON_DIALOGUE_SCRIPT[Math.max(0, Math.min(LESSON_DIALOGUE_SCRIPT.length - 2, turnNumber - 1))];
  const nextStep = getNextScriptStep(turnNumber, cleanMsg);

  const newlyMet = detectTargetWords(cleanMsg);
  const allMet = Array.from(new Set([...existingMetWords, ...newlyMet]));

  const hasChinese = /[\u4e00-\u9fff]/.test(cleanMsg);
  const charCount = (cleanMsg.match(/[\u4e00-\u9fff]/g) || []).length;
  const baseScore =
    audioAssessment?.pronunciation_score ??
    (hasChinese ? Math.min(95, 89 + Math.min(6, charCount)) : 80);
  const toneScore = audioAssessment?.tone_score ?? Math.max(84, baseScore - 2);
  const fluencyScore = audioAssessment?.fluency_score ?? Math.max(85, baseScore - 3);

  const weakWords =
    audioAssessment?.weak_words && audioAssessment.weak_words.length > 0
      ? audioAssessment.weak_words
      : inferFallbackWeakWords(cleanMsg, baseScore);

  const comment = hasChinese
    ? weakWords.length > 0
      ? `Câu "${cleanMsg}" đúng ngữ cảnh; cần chú ý thêm phát âm từ "${weakWords[0].word}" (${weakWords[0].pinyin}).`
      : `Câu "${cleanMsg}" phát âm rõ ràng, đúng ngữ cảnh phản hồi.`
    : `Hãy thử nói câu tiếng Trung "${currentExpectedStep.expectedUserHanzi}" (${currentExpectedStep.expectedUserPinyin}) nhé!`;

  return {
    ai_response_hanzi: nextStep.aiHanzi,
    ai_response_pinyin: nextStep.aiPinyin,
    ai_response_vi: nextStep.aiVi,
    smart_hints: nextStep.smartHints,
    feedback: {
      score: baseScore,
      tone_score: toneScore,
      fluency_score: fluencyScore,
      comment,
      grammar_correct: hasChinese,
      coach_tip: nextStep.coachTip,
      weak_words: weakWords,
    },
    target_words_met: allMet,
    is_finished: Boolean(nextStep.isFinished) || turnNumber >= TOTAL_SCRIPT_TURNS,
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const userMessage: string = typeof body.message === "string" ? body.message : "";
    const history: ConversationMessage[] = Array.isArray(body.history) ? body.history : [];
    const turnNumber: number = typeof body.turnNumber === "number" ? body.turnNumber : 1;
    const existingMetWords: string[] = Array.isArray(body.metWords) ? body.metWords : [];
    const audioAssessment: SttAudioAssessment | undefined = body.audioAssessment;

    const currentExpectedStep =
      LESSON_DIALOGUE_SCRIPT[
        Math.max(0, Math.min(LESSON_DIALOGUE_SCRIPT.length - 2, turnNumber - 1))
      ];
    const nextStep = getNextScriptStep(turnNumber, userMessage);

    const googleKey =
      process.env.GOOGLE_API_KEY?.trim() || process.env.GEMINI_API_KEY?.trim();

    if (!googleKey) {
      const scripted = buildScriptedResponse(
        userMessage,
        turnNumber,
        existingMetWords,
        audioAssessment
      );
      return NextResponse.json({ ...scripted, mode: "script-fallback" });
    }

    const systemPrompt = `Bạn là AI Coach "Tiểu Hổ" luyện đối thoại tiếng Trung HSK 1 1:1 theo kịch bản:
- Mở đầu AI: "你好！" -> Học viên: "你好！"
- Lượt 1 AI: "你叫什么名字？" -> Học viên: "我叫王明。你呢？"
- Lượt 2 AI: "我叫小智。你是老师吗？" -> Học viên: "不是，我是学生。你是学生吗？"
- Lượt 3 AI: "我不是学生，我是AI。你是中国人吗？" -> Học viên: "不是，我是越南人。"
- Lượt 4 AI: "认识你很高兴！" -> Học viên: "我也很高兴。再见！"
- Lượt 5 AI: "再见！"

Ở lượt ${turnNumber}/${TOTAL_SCRIPT_TURNS}, học viên vừa nói: "${userMessage}" (trả lời cho "${currentExpectedStep.aiHanzi}", mẫu chuẩn: "${currentExpectedStep.expectedUserHanzi}").
Thông tin chấm âm thanh từ STT (nếu có): ${JSON.stringify(audioAssessment || {})}.

YÊU CẦU:
1. Nhận xét ngắn gọn, cụ thể bằng tiếng Việt trong "feedback.comment".
2. Trong "feedback.weak_words", chỉ ra 1-2 từ trong câu học viên dễ phát âm sai hoặc vừa phát âm chưa tốt (kèm pinyin chuẩn và mô tả lỗi ngắn gọn bằng tiếng Việt; để mảng rỗng nếu điểm >= 97).

TRẢ VỀ JSON:
{
  "feedback": {
    "score": 92,
    "tone_score": 90,
    "fluency_score": 91,
    "comment": "nhận xét tiếng Việt ngắn gọn",
    "grammar_correct": true,
    "coach_tip": "mẹo tiếng Việt ngắn gọn",
    "weak_words": [
      { "word": "chữ Hán", "pinyin": "pinyin", "issue": "lỗi phát âm/thanh điệu cụ thể" }
    ]
  },
  "target_words_met": ["các từ thuộc [你好, 叫, 老师, 学生, 越南人, 再见] học viên đã dùng"]
}`;

    const geminiContents = [
      ...history.slice(-6).map((m) => ({
        role: m.role === "ai" ? "model" : "user",
        parts: [{ text: m.hanzi }],
      })),
      {
        role: "user",
        parts: [{ text: `Học viên vừa nói: "${userMessage}"` }],
      },
    ];

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent?key=${encodeURIComponent(
        googleKey
      )}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: systemPrompt }],
          },
          contents: geminiContents,
          generationConfig: {
            temperature: 0.3,
            responseMimeType: "application/json",
            thinkingConfig: { thinkingBudget: 0 },
          },
        }),
      }
    );

    if (!response.ok) {
      const scripted = buildScriptedResponse(
        userMessage,
        turnNumber,
        existingMetWords,
        audioAssessment
      );
      return NextResponse.json({ ...scripted, mode: "script-fallback" });
    }

    const completion = await response.json();
    const rawContent: string =
      completion.candidates?.[0]?.content?.parts?.find(
        (p: { text?: string }) => typeof p.text === "string"
      )?.text || "";

    const parsed = JSON.parse(rawContent) as ChatApiResponse;
    const detectedFromInput = detectTargetWords(userMessage);
    const sanitizedTargetWords = Array.from(
      new Set([
        ...existingMetWords,
        ...detectedFromInput,
        ...(Array.isArray(parsed.target_words_met)
          ? parsed.target_words_met.filter((w) => TARGET_WORD_KEYS.includes(w))
          : []),
      ])
    );

    const finalScore =
      audioAssessment?.pronunciation_score ?? parsed.feedback?.score ?? 92;
    const finalTone =
      audioAssessment?.tone_score ??
      parsed.feedback?.tone_score ??
      Math.max(84, finalScore - 2);
    const finalFluency =
      audioAssessment?.fluency_score ??
      parsed.feedback?.fluency_score ??
      Math.max(85, finalScore - 2);

    const mergedWeakWords =
      audioAssessment?.weak_words && audioAssessment.weak_words.length > 0
        ? audioAssessment.weak_words
        : Array.isArray(parsed.feedback?.weak_words) &&
          parsed.feedback.weak_words.length > 0
        ? parsed.feedback.weak_words.filter((w) => w.word && w.issue).slice(0, 2)
        : inferFallbackWeakWords(userMessage, finalScore);

    return NextResponse.json({
      ai_response_hanzi: nextStep.aiHanzi,
      ai_response_pinyin: nextStep.aiPinyin,
      ai_response_vi: nextStep.aiVi,
      smart_hints: nextStep.smartHints,
      feedback: {
        score: finalScore,
        tone_score: finalTone,
        fluency_score: finalFluency,
        comment:
          parsed.feedback?.comment ||
          `Phát âm câu "${userMessage}" rõ ràng, ngữ pháp phản hồi chính xác!`,
        grammar_correct: parsed.feedback?.grammar_correct ?? true,
        coach_tip: parsed.feedback?.coach_tip || nextStep.coachTip,
        weak_words: mergedWeakWords,
      },
      target_words_met: sanitizedTargetWords,
      is_finished: Boolean(nextStep.isFinished) || turnNumber >= TOTAL_SCRIPT_TURNS,
      mode: "gemini-3.5-flash",
    });
  } catch {
    const fallback = buildScriptedResponse("你好！", 1, []);
    return NextResponse.json({ ...fallback, mode: "script-recovery" });
  }
}
