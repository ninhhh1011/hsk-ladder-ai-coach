import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const VISITS_KEY = "hsk:visits";
const ONLINE_KEY = "hsk:online";
const ONLINE_TTL_MS = 35_000;

// In-memory fallback for local dev or before Upstash Redis is connected
const memStore: { visits: number; online: Map<string, number> } = {
  visits: 0,
  online: new Map(),
};

function getRedisConfig(): { url: string; token: string } | null {
  const url =
    process.env.UPSTASH_REDIS_REST_URL ||
    process.env.KV_REST_API_URL ||
    "";
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    process.env.KV_REST_API_TOKEN ||
    "";
  if (!url || !token) return null;
  return { url: url.replace(/\/+$/, ""), token };
}

async function runRedisPipeline(
  config: { url: string; token: string },
  commands: (string | number)[][]
): Promise<unknown[]> {
  const res = await fetch(`${config.url}/pipeline`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(commands),
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`Upstash Redis error: ${res.status}`);
  }
  const data = (await res.json()) as Array<{ result?: unknown; error?: string }>;
  return data.map((item) => item?.result);
}

function pruneMemory(now: number) {
  memStore.online.forEach((ts, id) => {
    if (now - ts > ONLINE_TTL_MS) {
      memStore.online.delete(id);
    }
  });
}

async function handleStats(mode: "get" | "visit" | "heartbeat" | "leave", sessionId?: string) {
  const now = Date.now();
  const cutoff = now - ONLINE_TTL_MS;
  const sid = (sessionId || "").trim().slice(0, 80);
  const config = getRedisConfig();

  if (config) {
    const cmds: (string | number)[][] = [];
    if (mode === "visit") {
      cmds.push(["INCR", VISITS_KEY]);
    } else {
      cmds.push(["GET", VISITS_KEY]);
    }
    if (sid && mode === "leave") {
      cmds.push(["ZREM", ONLINE_KEY, sid]);
    } else if (sid && (mode === "visit" || mode === "heartbeat")) {
      cmds.push(["ZADD", ONLINE_KEY, now, sid]);
    }
    cmds.push(["ZREMRANGEBYSCORE", ONLINE_KEY, "-inf", cutoff]);
    cmds.push(["ZCARD", ONLINE_KEY]);

    const results = await runRedisPipeline(config, cmds);
    const visits = Number(results[0] ?? 0) || 0;
    const rawOnline = Number(results[results.length - 1] ?? 0) || 0;
    const online = mode === "visit" || mode === "heartbeat" ? Math.max(1, rawOnline) : rawOnline;
    return { visits, online, persistent: true };
  }

  // Fallback when Redis env vars are not set yet
  if (mode === "visit") {
    memStore.visits += 1;
  }
  if (sid && mode === "leave") {
    memStore.online.delete(sid);
  } else if (sid && (mode === "visit" || mode === "heartbeat")) {
    memStore.online.set(sid, now);
  }
  pruneMemory(now);
  return {
    visits: memStore.visits,
    online: mode === "visit" || mode === "heartbeat" ? Math.max(1, memStore.online.size) : memStore.online.size,
    persistent: false,
  };
}

export async function GET() {
  try {
    const stats = await handleStats("get");
    return NextResponse.json(stats);
  } catch (err) {
    return NextResponse.json(
      { visits: 0, online: 0, persistent: false, error: String(err) },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      sessionId?: string;
      action?: string;
    };
    const mode = body.action === "leave" ? "leave" : "visit";
    const stats = await handleStats(mode, body.sessionId);
    return NextResponse.json(stats);
  } catch (err) {
    return NextResponse.json(
      { visits: 0, online: 1, persistent: false, error: String(err) },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as { sessionId?: string };
    const stats = await handleStats("heartbeat", body.sessionId);
    return NextResponse.json(stats);
  } catch (err) {
    return NextResponse.json(
      { visits: 0, online: 1, persistent: false, error: String(err) },
      { status: 500 }
    );
  }
}
