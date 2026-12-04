export type Bounds = [number, number, number, number]; // [남, 서, 북, 동]

export interface MapRoute {
  id: number | string;
  path: [number, number][];
  color?: string;
  weight?: number;
  opacity?: number;
}

export interface MapMarker {
  key: string;
  lat: number;
  lng: number;
  /** 마커 내용(HTML 요소) */
  element: HTMLElement;
  zIndex?: number;
}

/** 카카오맵과 OpenStreetMap(Leaflet)을 같은 방식으로 다루기 위한 공통 인터페이스 */
export interface MapEngine {
  readonly name: "kakao" | "osm";
  setRoutes(routes: MapRoute[], onClick?: (id: MapRoute["id"]) => void): void;
  setMarkers(markers: MapMarker[]): void;
  setCursor(point: [number, number] | null): void;
  fitBounds(bounds: Bounds): void;
  setCenter(lat: number, lng: number, zoom?: number): void;
  getBounds(): Bounds;
  onClick(cb: ((lat: number, lng: number) => void) | null): void;
  onIdle(cb: (() => void) | null): void;
  relayout(): void;
  destroy(): void;
}

export const DEFAULT_CENTER: [number, number] = [37.5446, 126.9666]; // 서울 한강 부근
