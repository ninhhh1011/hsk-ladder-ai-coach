"use client";

import React, { useEffect, useState } from "react";
import { Eye } from "lucide-react";

interface StatsData {
  visits: number;
  online: number;
}

// Module-level state prevents double-counting when navigating between SPA routes,
// while still counting every new page load / refresh / tab visit.
let visitRecorded = false;
let cachedStats: StatsData | null = null;
let sessionTabId = "";

function getSessionTabId(): string {
  if (sessionTabId) return sessionTabId;
  if (typeof window !== "undefined") {
    try {
      const existing = window.sessionStorage.getItem("hsk_online_sid");
      if (existing) {
        sessionTabId = existing;
        return sessionTabId;
      }
    } catch {
      // Ignore storage access errors
    }
  }
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    sessionTabId = crypto.randomUUID();
  } else {
    sessionTabId = `v-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  }
  if (typeof window !== "undefined") {
    try {
      window.sessionStorage.setItem("hsk_online_sid", sessionTabId);
    } catch {
      // Ignore storage access errors
    }
  }
  return sessionTabId;
}

export function SiteStatsPill() {
  const [stats, setStats] = useState<StatsData | null>(cachedStats);

  useEffect(() => {
    let cancelled = false;
    const sid = getSessionTabId();

    async function sync(method: "POST" | "PUT") {
      try {
        const res = await fetch("/api/stats", {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId: sid }),
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = (await res.json()) as { visits?: number; online?: number };
        if (typeof data.visits === "number" && typeof data.online === "number") {
          const next = { visits: data.visits, online: data.online };
          cachedStats = next;
          if (!cancelled) setStats(next);
        }
      } catch {
        // Silent fail so UI never breaks
      }
    }

    if (!visitRecorded) {
      visitRecorded = true;
      void sync("POST");
    } else {
      void sync("PUT");
    }

    const timer = window.setInterval(() => {
      void sync("PUT");
    }, 15_000);

    const handleLeave = () => {
      try {
        if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
          const payload = new Blob(
            [JSON.stringify({ sessionId: sid, action: "leave" })],
            { type: "application/json" }
          );
          navigator.sendBeacon("/api/stats", payload);
        }
      } catch {
        // Ignore beacon errors
      }
    };

    window.addEventListener("pagehide", handleLeave);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener("pagehide", handleLeave);
    };
  }, []);

  if (!stats) return null;

  return (
    <div
      title="Tổng lượt truy cập · Đang online"
      aria-label={`Tổng lượt truy cập ${stats.visits}, đang online ${stats.online}`}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "8px",
        padding: "5px 11px",
        borderRadius: "999px",
        background: "#ffffff",
        border: "1px solid var(--line, #e5eeea)",
        fontSize: "13px",
        fontWeight: 700,
        color: "var(--ink, #18332f)",
        whiteSpace: "nowrap",
        lineHeight: 1.2,
        boxShadow: "0 2px 8px rgba(16, 47, 42, 0.05)",
      }}
    >
      <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
        <Eye size={14} style={{ color: "var(--muted, #536f68)" }} />
        <span>{stats.visits.toLocaleString("vi-VN")}</span>
      </span>
      <span style={{ color: "var(--line, #d9e9e3)" }}>·</span>
      <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
        <span
          style={{
            width: "7px",
            height: "7px",
            borderRadius: "50%",
            background: "#10b981",
            boxShadow: "0 0 0 2px rgba(16, 185, 129, 0.22)",
            display: "inline-block",
          }}
        />
        <span>{stats.online}</span>
      </span>
    </div>
  );
}
