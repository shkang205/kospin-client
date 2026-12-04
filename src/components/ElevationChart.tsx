import { useMemo, useState } from "react";
import { cumulative } from "../lib/geo";
import { km } from "../lib/format";
import type { LatLng } from "../types";

interface Props {
  path: LatLng[];
  /** 그래프 위치에 해당하는 경로 인덱스 (지도에 표시) */
  onHover?: (index: number | null) => void;
}

/** 거리-고도 그래프. 고도 정보가 없는 경로(직접 그리기)는 안내 문구를 보여줍니다. */
export default function ElevationChart({ path, onHover }: Props) {
  const [hover, setHover] = useState<number | null>(null);
  const data = useMemo(() => {
    const dist = cumulative(path);
    const points = path.map((p, i) => ({ d: dist[i], e: p[2], i })).filter((p): p is { d: number; e: number; i: number } => typeof p.e === "number");
    return { points, total: dist[dist.length - 1] };
  }, [path]);
  if (data.points.length < 2) return <p className="muted small">고도 정보가 없는 경로입니다. (GPX 파일로 올리면 고도 그래프가 표시돼요)</p>;

  const W = 600;
  const H = 140;
  const P = { l: 36, r: 8, t: 10, b: 22 };
  const es = data.points.map((p) => p.e);
  let [lo, hi] = [Math.min(...es), Math.max(...es)];
  if (hi - lo < 20) [lo, hi] = [lo - (20 - (hi - lo)) / 2, hi + (20 - (hi - lo)) / 2];
  const x = (d: number) => P.l + (d / (data.total || 1)) * (W - P.l - P.r);
  const y = (e: number) => P.t + (1 - (e - lo) / (hi - lo)) * (H - P.t - P.b);
  const line = data.points.map((p, i) => `${i ? "L" : "M"}${x(p.d).toFixed(1)},${y(p.e).toFixed(1)}`).join("");
  const area = `${line}L${x(data.points[data.points.length - 1].d)},${H - P.b}L${x(0)},${H - P.b}Z`;
  const current = hover === null ? null : data.points[hover];

  const move = (event: React.PointerEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const d = ((event.clientX - rect.left) / rect.width * W - P.l) / (W - P.l - P.r) * data.total;
    let best = 0;
    data.points.forEach((p, i) => {
      if (Math.abs(p.d - d) < Math.abs(data.points[best].d - d)) best = i;
    });
    setHover(best);
    onHover?.(data.points[best].i);
  };
  const leave = () => {
    setHover(null);
    onHover?.(null);
  };

  return (
    <figure className="elevation">
      <svg viewBox={`0 0 ${W} ${H}`} onPointerMove={move} onPointerLeave={leave} role="img" aria-label={`고도 그래프: 최저 ${Math.round(Math.min(...es))}m, 최고 ${Math.round(Math.max(...es))}m`}>
        <path d={area} fill="rgba(23,105,224,.12)" />
        <path d={line} fill="none" stroke="#1769e0" strokeWidth={2} />
        {[lo, hi].map((e) => (
          <text key={e} x={P.l - 6} y={y(e) + 4} textAnchor="end" className="elevation__axis">{Math.round(e)}m</text>
        ))}
        <text x={P.l} y={H - 6} className="elevation__axis">0</text>
        <text x={W - P.r} y={H - 6} textAnchor="end" className="elevation__axis">{km(data.total)}</text>
        {current && (
          <g>
            <line x1={x(current.d)} x2={x(current.d)} y1={P.t} y2={H - P.b} stroke="#ff6b00" strokeDasharray="3 3" />
            <circle cx={x(current.d)} cy={y(current.e)} r={4} fill="#ff6b00" />
          </g>
        )}
      </svg>
      <figcaption className="small muted">{current ? `${km(current.d)} 지점 · 고도 ${Math.round(current.e)}m` : "그래프에 마우스를 올리면 지도에 위치가 표시돼요"}</figcaption>
    </figure>
  );
}
