import { describe, expect, test } from "vitest";
import { cumulative, elevationGain, haversine, isLoop, nearestOnPath } from "./geo";
import { parseGpx, positionAtTime, toGpx } from "./gpx";
import type { LatLng } from "../types";

const GPX = `<?xml version="1.0"?><gpx><trk><name>아침 러닝</name><trkseg>
<trkpt lat="37.5" lon="127"><ele>10</ele><time>2026-11-01T00:00:00Z</time></trkpt>
<trkpt lat="37.51" lon="127"><ele>20</ele><time>2026-11-01T00:05:00Z</time></trkpt>
<trkpt lat="37.51" lon="127.01"><ele>15</ele><time>2026-11-01T00:10:00Z</time></trkpt>
</trkseg></trk></gpx>`;

describe("geo", () => {
  test("하버사인·누적 거리", () => {
    expect(haversine([37.5, 127], [37.51, 127])).toBeCloseTo(1112, -1);
    const c = cumulative([[37.5, 127], [37.51, 127], [37.51, 127.01]]);
    expect(c[2]).toBeGreaterThan(c[1]);
  });
  test("고도 상승·루프·가까운 점", () => {
    const path: LatLng[] = [[37.5, 127, 10], [37.51, 127, 20], [37.5, 127.0001, 15]];
    expect(elevationGain(path)).toBe(10);
    expect(isLoop(path)).toBe(false); // 같은 길로 돌아온 왕복
    expect(isLoop([[37.5, 127], [37.51, 127], [37.51, 127.01], [37.5, 127.01], [37.5, 127]])).toBe(true);
    expect(nearestOnPath(path, [37.509, 127]).index).toBe(1);
  });
});

describe("gpx", () => {
  test("트랙 점·고도·이름·시각을 읽는다", () => {
    const gpx = parseGpx(GPX);
    expect(gpx.name).toBe("아침 러닝");
    expect(gpx.path).toEqual([[37.5, 127, 10], [37.51, 127, 20], [37.51, 127.01, 15]]);
    expect(positionAtTime(gpx, Date.parse("2026-11-01T00:04:00Z"))).toEqual([37.51, 127]);
    expect(positionAtTime(gpx, Date.parse("2026-11-02T00:00:00Z"))).toBeNull();
  });
  test("잘못된 파일은 오류", () => {
    expect(() => parseGpx("<gpx><trk></trk></gpx>")).toThrow("2개 이상");
    expect(() => parseGpx("not xml <")).toThrow();
  });
  test("내보낸 GPX를 다시 읽을 수 있다", () => {
    const gpx = parseGpx(toGpx("A&B", [[37.5, 127, 3], [37.51, 127]]));
    expect(gpx.name).toBe("A&B");
    expect(gpx.path).toEqual([[37.5, 127, 3], [37.51, 127]]);
  });
});
