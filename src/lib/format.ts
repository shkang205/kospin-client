export const km = (m: number) => `${(m / 1000).toFixed(m < 10_000 ? 1 : 0)}km`;
export const meters = (m: number) => (m >= 1000 ? km(m) : `${Math.round(m)}m`);
export const date = (iso: string) => new Date(iso).toLocaleDateString("ko-KR", { year: "numeric", month: "short", day: "numeric" });
/** 6분/km 기준 예상 소요 시간 */
export const estimate = (m: number, paceSecPerKm = 360) => {
  const total = Math.round((m / 1000) * paceSecPerKm);
  const h = Math.floor(total / 3600);
  const min = Math.round((total % 3600) / 60);
  return h ? `${h}시간 ${min}분` : `${min}분`;
};
