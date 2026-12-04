import { useEffect, useRef, useState } from "react";
import { createMapEngine } from "../lib/map/create";
import type { Bounds, MapEngine, MapMarker, MapRoute } from "../lib/map/engine";

interface Props {
  routes?: MapRoute[];
  markers?: MapMarker[];
  cursor?: [number, number] | null;
  /** 이 값이 바뀔 때마다 영역에 맞춥니다. */
  fit?: Bounds | null;
  center?: { lat: number; lng: number; zoom?: number; key: number } | null;
  onMapClick?: ((lat: number, lng: number) => void) | null;
  onRouteClick?: (id: MapRoute["id"]) => void;
  onIdle?: (bounds: Bounds) => void;
  className?: string;
  label?: string;
}

/** 지도 컴포넌트 — 엔진(카카오/OSM)은 lib/map에서 고릅니다. */
export default function MapView({ routes = [], markers = [], cursor = null, fit, center, onMapClick, onRouteClick, onIdle, className = "", label = "지도" }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [engine, setEngine] = useState<MapEngine | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    let created: MapEngine | null = null;
    createMapEngine(ref.current!)
      .then((e) => {
        if (!alive) return e.destroy();
        created = e;
        setEngine(e);
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
      created?.destroy();
    };
  }, []);

  useEffect(() => {
    if (!engine || !ref.current) return;
    const observer = new ResizeObserver(() => engine.relayout());
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [engine]);

  useEffect(() => engine?.setRoutes(routes, onRouteClick), [engine, routes, onRouteClick]);
  useEffect(() => engine?.setMarkers(markers), [engine, markers]);
  useEffect(() => engine?.setCursor(cursor), [engine, cursor]);
  useEffect(() => engine?.onClick(onMapClick ?? null), [engine, onMapClick]);
  useEffect(() => engine?.onIdle(onIdle ? () => onIdle(engine.getBounds()) : null), [engine, onIdle]);
  const fitKey = fit?.join(",");
  useEffect(() => {
    if (engine && fit) engine.fitBounds(fit);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 좌표 값이 바뀔 때만 다시 맞춥니다.
  }, [engine, fitKey]);
  useEffect(() => {
    if (engine && center) engine.setCenter(center.lat, center.lng, center.zoom);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine, center?.key]);

  return (
    <div className={`map ${className}`}>
      <div ref={ref} className="map-canvas" role="application" aria-label={label} />
      {!engine && !failed && <div className="map-overlay">지도를 불러오는 중…</div>}
      {failed && <div className="map-overlay">지도를 불러오지 못했습니다.</div>}
      {engine?.name === "osm" && <span className="map-badge" title="VITE_KAKAO_JS_KEY를 설정하면 카카오맵으로 표시됩니다">OSM</span>}
    </div>
  );
}

/** 지도 위 핀 요소를 만듭니다. */
export function pinElement(opts: { icon: string; color: string; photoUrl?: string; label: string; onClick?: () => void; active?: boolean }) {
  const el = document.createElement("button");
  el.type = "button";
  el.className = `map-pin${opts.photoUrl ? " map-pin--photo" : ""}${opts.active ? " is-active" : ""}`;
  el.style.setProperty("--pin-color", opts.color);
  el.setAttribute("aria-label", opts.label);
  el.title = opts.label;
  if (opts.photoUrl) {
    const img = document.createElement("img");
    img.src = opts.photoUrl;
    img.alt = "";
    el.appendChild(img);
  } else {
    const icon = document.createElement("span");
    icon.className = "map-pin__icon";
    icon.textContent = opts.icon;
    el.appendChild(icon);
  }
  if (opts.onClick) {
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      opts.onClick!();
    });
  }
  return el;
}
