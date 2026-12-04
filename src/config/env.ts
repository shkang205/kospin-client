const clean = (v: string | undefined) => (v ?? "").trim();

export const apiUrl = (clean(import.meta.env.VITE_API_BASE_URL) || "http://localhost:3000").replace(/\/$/, "");
export const kakaoKey = clean(import.meta.env.VITE_KAKAO_JS_KEY);
export const siteUrl = window.location.origin;
