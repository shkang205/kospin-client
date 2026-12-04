/* eslint-disable @typescript-eslint/no-explicit-any -- 카카오 SDK는 타입 정의를 제공하지 않습니다. */
import { DEFAULT_CENTER, type Bounds, type MapEngine, type MapMarker, type MapRoute } from "./engine";

/** 카카오맵 엔진. level은 1(가까움)~14(멀리). 오버레이는 왼쪽 위 기준(xAnchor·yAnchor 0)으로 두고 CSS로 위치를 맞춥니다(OSM과 동일). */
export function createKakaoEngine(kakao: any, container: HTMLElement): MapEngine {
  const { maps } = kakao;
  const map = new maps.Map(container, { center: new maps.LatLng(...DEFAULT_CENTER), level: 7 });
  map.addControl(new maps.ZoomControl(), maps.ControlPosition.RIGHT);
  let lines: any[] = [];
  let overlays: any[] = [];
  let cursor: any = null;
  let clickCb: ((lat: number, lng: number) => void) | null = null;
  let idleCb: (() => void) | null = null;
  maps.event.addListener(map, "click", (e: any) => clickCb?.(e.latLng.getLat(), e.latLng.getLng()));
  maps.event.addListener(map, "idle", () => idleCb?.());
  const toPath = (path: [number, number][]) => path.map(([lat, lng]) => new maps.LatLng(lat, lng));

  return {
    name: "kakao",
    setRoutes(routes: MapRoute[], onClick) {
      lines.forEach((l) => l.setMap(null));
      lines = [];
      for (const r of routes) {
        const path = toPath(r.path);
        const outline = new maps.Polyline({ path, strokeWeight: (r.weight ?? 5) + 4, strokeColor: "#ffffff", strokeOpacity: 0.9 });
        const line = new maps.Polyline({ path, strokeWeight: r.weight ?? 5, strokeColor: r.color ?? "#1769e0", strokeOpacity: r.opacity ?? 1 });
        outline.setMap(map);
        line.setMap(map);
        if (onClick) maps.event.addListener(line, "click", () => onClick(r.id));
        lines.push(outline, line);
      }
    },
    setMarkers(markers: MapMarker[]) {
      overlays.forEach((o) => o.setMap(null));
      overlays = markers.map((m) => {
        const o = new maps.CustomOverlay({ position: new maps.LatLng(m.lat, m.lng), content: m.element, xAnchor: 0, yAnchor: 0, zIndex: m.zIndex ?? 1, clickable: true });
        o.setMap(map);
        return o;
      });
    },
    setCursor(point) {
      cursor?.setMap(null);
      cursor = null;
      if (!point) return;
      const dot = document.createElement("div");
      dot.className = "map-cursor";
      cursor = new maps.CustomOverlay({ position: new maps.LatLng(point[0], point[1]), content: dot, xAnchor: 0, yAnchor: 0, zIndex: 10 });
      cursor.setMap(map);
    },
    fitBounds([s, w, n, e]: Bounds) {
      map.setBounds(new maps.LatLngBounds(new maps.LatLng(s, w), new maps.LatLng(n, e)), 28, 28, 28, 28);
    },
    setCenter(lat, lng, zoom) {
      if (zoom !== undefined) map.setLevel(Math.max(1, Math.min(14, 19 - zoom)));
      map.setCenter(new maps.LatLng(lat, lng));
    },
    getBounds(): Bounds {
      const b = map.getBounds();
      return [b.getSouthWest().getLat(), b.getSouthWest().getLng(), b.getNorthEast().getLat(), b.getNorthEast().getLng()];
    },
    onClick(cb) {
      clickCb = cb;
      map.setCursor(cb ? "crosshair" : "");
    },
    onIdle(cb) {
      idleCb = cb;
    },
    relayout() {
      map.relayout();
    },
    destroy() {
      lines.forEach((l) => l.setMap(null));
      overlays.forEach((o) => o.setMap(null));
      container.innerHTML = "";
    },
  };
}
