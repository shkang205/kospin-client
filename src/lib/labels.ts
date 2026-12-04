import type { CourseTag, PinKind } from "../types";

export const TAG_LABELS: Record<CourseTag, string> = {
  river: "강변", park: "공원", track: "트랙", trail: "흙길·트레일", city: "도심",
  flat: "평지", hill: "언덕", night: "야간 조명", few_signals: "신호등 적음", beginner: "초보 추천",
};

export const PIN_META: Record<PinKind, { label: string; icon: string; color: string }> = {
  photo: { label: "사진", icon: "📷", color: "#1769e0" },
  toilet: { label: "화장실", icon: "🚻", color: "#7c3aed" },
  water: { label: "급수대", icon: "💧", color: "#0891b2" },
  light: { label: "조명", icon: "💡", color: "#d97706" },
  caution: { label: "주의", icon: "⚠️", color: "#dc2626" },
  view: { label: "전망", icon: "🌄", color: "#059669" },
};

export const DISTANCE_RANGES: { label: string; min?: number; max?: number }[] = [
  { label: "전체" },
  { label: "3km 이하", max: 3 },
  { label: "3–5km", min: 3, max: 5 },
  { label: "5–10km", min: 5, max: 10 },
  { label: "10km 이상", min: 10 },
];
