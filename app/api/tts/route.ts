import { NextRequest, NextResponse } from "next/server";
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";

// In-memory MP3 cache so repeated dialogue lines & hints return in <2ms
const ttsAudioCache = new Map<string, Uint8Array>();

async function synthesizeEdgeTts(text: string): Promise<Uint8Array | null> {
  const tts = new MsEdgeTTS();
  try {
    await tts.setMetadata(
      "zh-CN-XiaoxiaoNeural",
      OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3
    );
    const { audioStream } = tts.toStream(text);
    const buf = await new Promise<Buffer>((resolve, reject) => {
      const chunks: Buffer[] = [];
      audioStream.on("data", (c: Buffer) => chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c)));
      audioStream.on("end", () => resolve(Buffer.concat(chunks)));
      audioStream.on("error", reject);
    });
    return buf.length > 0 ? new Uint8Array(buf) : null;
  } catch (err) {
    console.error("[TTS Edge error]", err);
    return null;
  } finally {
    try {
      tts.close();
    } catch {}
  }
}

export async function POST(req: NextRequest) {
  let requestedText = "";
  let requestedSpeed: 0.75 | 1.0 = 1.0;
  try {
    const body = await req.json();
    requestedText = typeof body.text === "string" ? body.text.trim() : "";
    requestedSpeed = body.speed === 0.75 ? 0.75 : 1.0;
    const text = requestedText;
    const speed = requestedSpeed;

    if (!text) {
      return NextResponse.json({ error: "Missing text" }, { status: 400 });
    }

    const cached = ttsAudioCache.get(text);
    if (cached) {
      return new NextResponse(Buffer.from(cached), {
        status: 200,
        headers: {
          "Content-Type": "audio/mpeg",
          "Cache-Control": "public, max-age=3600",
        },
      });
    }

    const bytes = await Promise.race([
      synthesizeEdgeTts(text),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 5000)),
    ]);

    if (bytes) {
      if (ttsAudioCache.size > 200) {
        const firstKey = ttsAudioCache.keys().next().value;
        if (firstKey) ttsAudioCache.delete(firstKey);
      }
      ttsAudioCache.set(text, bytes);

      return new NextResponse(Buffer.from(bytes), {
        status: 200,
        headers: {
          "Content-Type": "audio/mpeg",
          "Cache-Control": "public, max-age=3600",
        },
      });
    }

    return NextResponse.json({
      fallback: true,
      text,
      speed,
      estimatedDurationSec: Math.max(2, Math.round((text.length * 0.24) / speed)),
    });
  } catch {
    return NextResponse.json({
      fallback: true,
      text: requestedText,
      speed: requestedSpeed,
      estimatedDurationSec: Math.max(2, Math.round((requestedText.length * 0.24) / requestedSpeed)),
    });
  }
}
