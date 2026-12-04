import { loadKakaoMaps } from "../kakao";
import type { MapEngine } from "./engine";

/** 카카오 키가 있으면 카카오맵, 없거나 로드에 실패하면 OpenStreetMap */
export async function createMapEngine(container: HTMLElement): Promise<MapEngine> {
  const kakao = await loadKakaoMaps();
  if (kakao) {
    const { createKakaoEngine } = await import("./kakao");
    return createKakaoEngine(kakao, container);
  }
  const { createOsmEngine } = await import("./osm");
  return createOsmEngine(container);
}
