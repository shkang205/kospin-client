import type { LatLng } from "../types";
import { downsample } from "./geo";

export interface ParsedGpx {
  name: string;
  path: LatLng[];
  /** 각 점의 기록 시각(ms) — 사진 촬영 시각으로 위치를 찾을 때 사용합니다. 없으면 null */
  times: (number | null)[];
}

export const MAX_POINTS = 3000;

/** GPX(트랙 trkpt 또는 경로 rtept)를 읽어 [위도, 경도, 고도] 배열로 만듭니다. */
export function parseGpx(xml: string): ParsedGpx {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  if (doc.getElementsByTagName("parsererror").length) throw new Error("GPX 파일 형식이 올바르지 않습니다.");
  let nodes = Array.from(doc.getElementsByTagName("trkpt"));
  if (nodes.length < 2) nodes = Array.from(doc.getElementsByTagName("rtept"));
  if (nodes.length < 2) throw new Error("GPX 파일에 경로 좌표가 2개 이상 있어야 합니다.");
  const points = nodes
    .map((node) => {
      const lat = Number(node.getAttribute("lat"));
      const lng = Number(node.getAttribute("lon"));
      const eleText = node.getElementsByTagName("ele")[0]?.textContent;
      const timeText = node.getElementsByTagName("time")[0]?.textContent;
      const ele = eleText ? Number(eleText) : NaN;
      const time = timeText ? Date.parse(timeText) : NaN;
      return { lat, lng, ele, time };
    })
    .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng) && Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180);
  if (points.length < 2) throw new Error("GPX 좌표를 읽지 못했습니다.");
  const reduced = downsample(points, MAX_POINTS);
  const name =
    doc.querySelector("trk > name")?.textContent?.trim() ||
    doc.querySelector("metadata > name")?.textContent?.trim() ||
    doc.querySelector("rte > name")?.textContent?.trim() ||
    "";
  return {
    name,
    path: reduced.map((p): LatLng => {
      const base: [number, number] = [Number(p.lat.toFixed(6)), Number(p.lng.toFixed(6))];
      return Number.isFinite(p.ele) ? [...base, Number(p.ele.toFixed(1))] : base;
    }),
    times: reduced.map((p) => (Number.isFinite(p.time) ? p.time : null)),
  };
}

/** 촬영 시각에 가장 가까운 기록 지점(기록 시간 범위 ±10분 안일 때만) */
export function positionAtTime(gpx: ParsedGpx, time: number): [number, number] | null {
  let best = -1;
  let gap = Infinity;
  gpx.times.forEach((t, i) => {
    if (t === null) return;
    const d = Math.abs(t - time);
    if (d < gap) {
      gap = d;
      best = i;
    }
  });
  if (best < 0 || gap > 10 * 60 * 1000) return null;
  const [lat, lng] = gpx.path[best];
  return [lat, lng];
}

/** 직접 그린 경로를 GPX로 내보냅니다(다른 러닝 앱·워치에서 따라 뛰기용). */
export function toGpx(name: string, path: LatLng[]): string {
  const esc = (s: string) => s.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const pts = path
    .map(([lat, lng, ele]) => `      <trkpt lat="${lat}" lon="${lng}">${ele !== undefined ? `<ele>${ele}</ele>` : ""}</trkpt>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="코스핀" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata><name>${esc(name)}</name></metadata>
  <trk>
    <name>${esc(name)}</name>
    <trkseg>
${pts}
    </trkseg>
  </trk>
</gpx>
`;
}
