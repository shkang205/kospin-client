import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { DEFAULT_CENTER, type Bounds, type MapEngine, type MapMarker, type MapRoute } from "./engine";

/** OpenStreetMap(Leaflet) 엔진 — 카카오 키가 없을 때 사용합니다. */
export function createOsmEngine(container: HTMLElement): MapEngine {
  const map = L.map(container, { zoomControl: true, attributionControl: true }).setView(DEFAULT_CENTER, 12);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(map);
  const routeLayer = L.layerGroup().addTo(map);
  const markerLayer = L.layerGroup().addTo(map);
  let cursor: L.CircleMarker | null = null;
  let clickCb: ((lat: number, lng: number) => void) | null = null;
  let idleCb: (() => void) | null = null;
  map.on("click", (e: L.LeafletMouseEvent) => clickCb?.(e.latlng.lat, e.latlng.lng));
  map.on("moveend", () => idleCb?.());

  return {
    name: "osm",
    setRoutes(routes: MapRoute[], onClick) {
      routeLayer.clearLayers();
      for (const r of routes) {
        // 흰 테두리 + 색 선으로 어떤 배경에서도 경로가 잘 보이게 합니다.
        L.polyline(r.path, { color: "#fff", weight: (r.weight ?? 5) + 4, opacity: 0.9, interactive: false }).addTo(routeLayer);
        const line = L.polyline(r.path, { color: r.color ?? "#1769e0", weight: r.weight ?? 5, opacity: r.opacity ?? 1 }).addTo(routeLayer);
        if (onClick) {
          line.on("click", (e) => {
            L.DomEvent.stopPropagation(e);
            onClick(r.id);
          });
          (line as unknown as { _path?: SVGElement })._path?.style.setProperty("cursor", "pointer");
        }
      }
    },
    setMarkers(markers: MapMarker[]) {
      markerLayer.clearLayers();
      for (const m of markers) {
        const icon = L.divIcon({ html: m.element, className: "map-marker-wrap", iconSize: [0, 0] });
        L.marker([m.lat, m.lng], { icon, zIndexOffset: m.zIndex ?? 0, keyboard: false }).addTo(markerLayer);
      }
    },
    setCursor(point) {
      cursor?.remove();
      cursor = point ? L.circleMarker(point, { radius: 7, color: "#fff", weight: 3, fillColor: "#ff6b00", fillOpacity: 1 }).addTo(map) : null;
    },
    fitBounds([s, w, n, e]: Bounds) {
      map.fitBounds([[s, w], [n, e]], { padding: [28, 28], maxZoom: 16 });
    },
    setCenter(lat, lng, zoom) {
      map.setView([lat, lng], zoom ?? map.getZoom());
    },
    getBounds(): Bounds {
      const b = map.getBounds();
      return [b.getSouth(), b.getWest(), b.getNorth(), b.getEast()];
    },
    onClick(cb) {
      clickCb = cb;
      container.style.cursor = cb ? "crosshair" : "";
    },
    onIdle(cb) {
      idleCb = cb;
    },
    relayout() {
      map.invalidateSize();
    },
    destroy() {
      map.remove();
    },
  };
}
