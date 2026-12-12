"use client";

import React, { useState } from "react";
import { ArrowRight, CirclePlay } from "lucide-react";
import type { VideoItem } from "@/lib/portal";

interface VideoViewProps {
  videos: VideoItem[];
  onComplete: () => void;
}

export function VideoView({ videos, onComplete }: VideoViewProps) {
  const [idx, setIdx] = useState(0);
  const current = videos[idx];

  if (!current) {
    return <p>Bài học này chưa có video bài giảng.</p>;
  }

  const isLast = idx === videos.length - 1;

  return (
    <div className="video-layout">
      <div className="learning-card video-card">
        <div className="video-frame">
          {current.videoUrl ? (
            <video
              key={current.id}
              src={current.videoUrl}
              controls
              playsInline
              preload="metadata"
              style={{ width: "100%", height: "100%", objectFit: "contain" }}
            />
          ) : (
            <iframe
              key={current.id}
              src={`https://www.youtube-nocookie.com/embed/${current.youtubeId}?rel=0&modestbranding=1&playsinline=1`}
              title={current.title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          )}
        </div>
        <div className="video-caption">
          <span className="small-tag">
            VIDEO {idx + 1} / {videos.length}
          </span>
          <h2>{current.title}</h2>
        </div>
      </div>

      {videos.length > 1 && (
        <div className="video-parts" role="list" aria-label="Danh sách video">
          {videos.map((v, i) => (
            <button
              key={v.id}
              type="button"
              role="listitem"
              className={i === idx ? "active" : ""}
              aria-current={i === idx ? "true" : undefined}
              onClick={() => setIdx(i)}
            >
              <span className="video-part-index">
                {String(i + 1).padStart(2, "0")}
              </span>
              <span className="video-part-title">{v.title}</span>
              <CirclePlay size={18} />
            </button>
          ))}
        </div>
      )}

      <div className="study-actions">
        <button
          type="button"
          className="button button-outline"
          disabled={idx === 0}
          onClick={() => setIdx(idx - 1)}
        >
          Video trước
        </button>
        <button
          type="button"
          className="button button-primary"
          onClick={() => (isLast ? onComplete() : setIdx(idx + 1))}
        >
          {isLast ? "Hoàn thành" : "Video tiếp theo"} <ArrowRight size={17} />
        </button>
      </div>
    </div>
  );
}
