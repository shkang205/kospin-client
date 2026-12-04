import { useId } from "react";
import type { LatLng } from "../types";

/** 경로 미리보기(SVG). 위도·경도를 화면 좌표로 바꿔 경로 모양을 그립니다. */
export default function RouteThumb({ path, className = "", strokeWidth = 5 }: { path: LatLng[]; className?: string; strokeWidth?: number }) {
  const gradient = useId();
  if (path.length < 2) return null;
  const W = 200;
  const H = 130;
  const pad = 14;
  const midLat = (path.reduce((s, p) => s + p[0], 0) / path.length) * (Math.PI / 180);
  const xs = path.map((p) => p[1] * Math.cos(midLat));
  const ys = path.map((p) => p[0]);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const scale = Math.min((W - pad * 2) / (maxX - minX || 1e-9), (H - pad * 2) / (maxY - minY || 1e-9));
  const ox = (W - (maxX - minX) * scale) / 2;
  const oy = (H - (maxY - minY) * scale) / 2;
  const pts = path.map((_, i) => [ox + (xs[i] - minX) * scale, H - (oy + (ys[i] - minY) * scale)] as const);
  const d = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join("");
  const [sx, sy] = pts[0];
  const [ex, ey] = pts[pts.length - 1];
  return (
    <svg className={`route-thumb ${className}`} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <defs>
        <linearGradient id={gradient} x1="0" x2="1">
          <stop offset="0" stopColor="#1769e0" />
          <stop offset="1" stopColor="#12b3a8" />
        </linearGradient>
      </defs>
      <path d={d} fill="none" stroke="#fff" strokeWidth={strokeWidth + 4} strokeLinecap="round" strokeLinejoin="round" />
      <path d={d} fill="none" stroke={`url(#${gradient})`} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={ex} cy={ey} r={5} fill="#fff" stroke="#12b3a8" strokeWidth={3} />
      <circle cx={sx} cy={sy} r={5} fill="#ffb020" stroke="#fff" strokeWidth={2} />
    </svg>
  );
}
