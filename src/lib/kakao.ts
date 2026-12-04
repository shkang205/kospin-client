import { kakaoKey } from "../config/env";

/* eslint-disable @typescript-eslint/no-explicit-any -- 카카오 SDK는 타입 정의를 제공하지 않습니다. */
declare global {
  interface Window {
    kakao?: any;
    Kakao?: any;
  }
}

const loadScript = (src: string) =>
  new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`);
    if (existing?.dataset.loaded) return resolve();
    const script = existing ?? document.createElement("script");
    script.src = src;
    script.async = true;
    script.addEventListener("load", () => {
      script.dataset.loaded = "1";
      resolve();
    });
    script.addEventListener("error", () => reject(new Error(`${src} 로드 실패`)));
    if (!existing) document.head.appendChild(script);
  });

let mapsPromise: Promise<any> | null = null;

/** 카카오맵 SDK — 키가 없거나 로드에 실패하면 null (OpenStreetMap으로 대신 표시) */
export function loadKakaoMaps(): Promise<any | null> {
  if (!kakaoKey) return Promise.resolve(null);
  mapsPromise ??= loadScript(`https://dapi.kakao.com/v2/maps/sdk.js?appkey=${kakaoKey}&autoload=false&libraries=services`)
    .then(() => new Promise((resolve) => window.kakao.maps.load(() => resolve(window.kakao))))
    .catch((error) => {
      console.warn("[kakao maps]", error);
      return null;
    });
  return mapsPromise;
}

let sharePromise: Promise<any | null> | null = null;

/** 카카오톡 공유용 JavaScript SDK */
export function loadKakaoShare(): Promise<any | null> {
  if (!kakaoKey) return Promise.resolve(null);
  sharePromise ??= loadScript("https://t1.kakaocdn.net/kakao_js_sdk/2.7.2/kakao.min.js")
    .then(() => {
      if (!window.Kakao.isInitialized()) window.Kakao.init(kakaoKey);
      return window.Kakao;
    })
    .catch((error) => {
      console.warn("[kakao share]", error);
      return null;
    });
  return sharePromise;
}

/** 좌표 → 행정구역 이름(예: "서울 마포구"). 카카오맵이 없으면 빈 문자열 */
export async function regionName(lat: number, lng: number): Promise<string> {
  const kakao = await loadKakaoMaps();
  if (!kakao?.maps.services) return "";
  return new Promise((resolve) => {
    new kakao.maps.services.Geocoder().coord2RegionCode(lng, lat, (result: any[], status: string) => {
      const region = status === kakao.maps.services.Status.OK ? result.find((r) => r.region_type === "H") ?? result[0] : null;
      resolve(region ? `${region.region_1depth_name.replace(/특별시|광역시|특별자치시|도$/, "")} ${region.region_2depth_name}`.trim() : "");
    });
  });
}
