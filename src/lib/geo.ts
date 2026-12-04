import type { LatLng } from "../types";

const R = 6_371_000;
const rad = (d: number) => (d * Math.PI) / 180;

/** 두 좌표 사이 거리(m) — 하버사인 공식 (서버 utils/geo.ts와 같은 계산) */
export function haversine(a: LatLng | [number, number], b: LatLng | [number, number]): number {
  const dLat = rad(b[0] - a[0]);
  const dLng = rad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function pathDistance(path: LatLng[]): number {
  let total = 0;
  for (let i = 1; i < path.length; i++) total += haversine(path[i - 1], path[i]);
  return total;
}

/** 각 점까지의 누적 거리(m) */
export function cumulative(path: LatLng[]): number[] {
  const out = [0];
  for (let i = 1; i < path.length; i++) out.push(out[i - 1] + haversine(path[i - 1], path[i]));
  return out;
}

export function elevationGain(path: LatLng[], threshold = 3): number {
  const eles = path.map((p) => p[2]).filter((e): e is number => typeof e === "number");
  if (eles.length < 2) return 0;
  let gain = 0;
  let base = eles[0];
  for (const e of eles.slice(1)) {
    if (e - base >= threshold) {
      gain += e - base;
      base = e;
    } else if (e < base) base = e;
  }
  return gain;
}

export function downsample<T>(path: T[], max: number): T[] {
  if (path.length <= max) return path;
  const step = (path.length - 1) / (max - 1);
  return Array.from({ length: max }, (_, i) => path[Math.round(i * step)]);
}

/** 경로에서 주어진 위치와 가장 가까운 점의 인덱스·거리 */
export function nearestOnPath(path: LatLng[], point: [number, number]): { index: number; distance: number } {
  let best = { index: 0, distance: Infinity };
  path.forEach((p, index) => {
    const distance = haversine(p, point);
    if (distance < best.distance) best = { index, distance };
  });
  return best;
}

export function bounds(points: (LatLng | [number, number])[]): [number, number, number, number] | null {
  if (!points.length) return null;
  let [s, w, n, e] = [90, 180, -90, -180];
  for (const [lat, lng] of points) {
    s = Math.min(s, lat);
    n = Math.max(n, lat);
    w = Math.min(w, lng);
    e = Math.max(e, lng);
  }
  return [s, w, n, e];
}

/** 출발점으로 돌아오되 같은 길을 되돌아온 왕복이 아니면 루프 (서버와 같은 규칙) */
export function isLoop(path: LatLng[]): boolean {
  if (path.length < 3 || haversine(path[0], path[path.length - 1]) >= 200) return false;
  const dist = cumulative(path);
  // 경로 길이의 ratio 지점(선분 위 보간) — 점이 적은 직접 그리기 경로도 정확히 판정합니다.
  const at = (ratio: number): [number, number] => {
    const target = dist[dist.length - 1] * ratio;
    const i = Math.max(1, dist.findIndex((d) => d >= target));
    const t = (target - dist[i - 1]) / (dist[i] - dist[i - 1] || 1);
    return [path[i - 1][0] + (path[i][0] - path[i - 1][0]) * t, path[i - 1][1] + (path[i][1] - path[i - 1][1]) * t];
  };
  return haversine(at(0.25), at(0.75)) > 150;
}
