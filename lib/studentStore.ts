"use client";
import { useSyncExternalStore } from "react";

export interface QuizResult { correct: number; total: number; answers: Record<string, string> }
export interface Submission { status: "pending"; at: number; note?: string }
export interface TigerResult { score: number; wordsMet: number; wordsTotal: number; turns: number; at: number }
export interface StudentState {
  name: string;
  lastLesson: number | null;
  done: Record<string, string[]>; // lessonNo -> moduleIds
  quiz: Record<string, QuizResult>;
  typing: Record<string, Record<string, string>>;
  submissions: Record<string, Submission>; // `${lessonNo}:${kind}` kind = typing|listening|dialogue
  tiger: Record<string, TigerResult>;
}
const KEY = "hsk-ladder-student-v1";
const EMPTY: StudentState = { name: "Học viên", lastLesson: null, done: {}, quiz: {}, typing: {}, submissions: {}, tiger: {} };
let state: StudentState = EMPTY;
let loaded = false;
const subs = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try { const s = localStorage.getItem(KEY); if (s) state = { ...EMPTY, ...JSON.parse(s) }; } catch {}
}
function commit(next: StudentState) {
  state = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch {}
  subs.forEach((f) => f());
}
export const studentActions = {
  setName: (name: string) => { load(); commit({ ...state, name: name.trim() || "Học viên" }); },
  visit: (no: number) => { load(); if (state.lastLesson !== no) commit({ ...state, lastLesson: no }); },
  complete: (no: number, mod: string) => {
    load(); const k = String(no); const cur = state.done[k] || [];
    if (!cur.includes(mod)) commit({ ...state, done: { ...state.done, [k]: [...cur, mod] } });
  },
  saveQuiz: (no: number, r: QuizResult) => { load(); commit({ ...state, quiz: { ...state.quiz, [no]: r } }); },
  saveTyping: (no: number, t: Record<string, string>) => { load(); commit({ ...state, typing: { ...state.typing, [no]: t } }); },
  submit: (no: number, kind: "typing" | "listening" | "dialogue", note?: string) => {
    load(); commit({ ...state, submissions: { ...state.submissions, [`${no}:${kind}`]: { status: "pending", at: Date.now(), note } } });
  },
  clearSubmission: (no: number, kind: string) => {
    load(); const s = { ...state.submissions }; delete s[`${no}:${kind}`]; commit({ ...state, submissions: s });
  },
  saveTiger: (no: number, r: TigerResult) => { load(); commit({ ...state, tiger: { ...state.tiger, [no]: r } }); },
  reset: () => { load(); commit({ ...EMPTY, name: state.name }); idbClear(); },
};
export function useStudent(): StudentState {
  return useSyncExternalStore(
    (cb) => { load(); subs.add(cb); return () => subs.delete(cb); },
    () => { load(); return state; },
    () => EMPTY,
  );
}

// ---- IndexedDB cho bản ghi âm (Blob) ----
function idb(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open("hsk-ladder-audio", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("blobs");
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
export async function saveBlob(key: string, blob: Blob) {
  const db = await idb();
  await new Promise<void>((res, rej) => { const t = db.transaction("blobs", "readwrite"); t.objectStore("blobs").put(blob, key); t.oncomplete = () => res(); t.onerror = () => rej(t.error); });
}
export async function getBlob(key: string): Promise<Blob | null> {
  const db = await idb();
  return new Promise((res) => { const q = db.transaction("blobs").objectStore("blobs").get(key); q.onsuccess = () => res((q.result as Blob) || null); q.onerror = () => res(null); });
}
async function idbClear() { try { const db = await idb(); db.transaction("blobs", "readwrite").objectStore("blobs").clear(); } catch {} }

/** Phát audio nội bộ, fallback TTS trình duyệt. Chỉ một audio phát tại một thời điểm. */
let cur: HTMLAudioElement | null = null;
export function playAudio(url: string | null, fallbackText?: string, onEnd?: () => void) {
  if (typeof window === "undefined") return;
  cur?.pause(); window.speechSynthesis?.cancel();
  if (url) { cur = new Audio(url); cur.onended = () => onEnd?.(); cur.play().catch(() => onEnd?.()); return; }
  if (fallbackText && "speechSynthesis" in window) {
    const u = new SpeechSynthesisUtterance(fallbackText); u.lang = "zh-CN"; u.rate = 0.82; u.onend = () => onEnd?.(); window.speechSynthesis.speak(u);
  }
}
export function stopAudio() { cur?.pause(); if (typeof window !== "undefined") window.speechSynthesis?.cancel(); }
