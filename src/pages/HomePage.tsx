import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { FaLocationArrow, FaList, FaMap, FaSearch } from "react-icons/fa";
import CourseGrid from "../components/CourseGrid";
import CourseCard from "../components/CourseCard";
import MapView from "../components/MapView";
import Loading from "../components/Loading";
import { coursesApi, errorMessage } from "../services/api";
import { useSavedIds, useToggleSave } from "../hooks/useSaved";
import { DISTANCE_RANGES, TAG_LABELS } from "../lib/labels";
import { bounds as boundsOf } from "../lib/geo";
import type { Bounds, MapMarker, MapRoute } from "../lib/map/engine";
import { COURSE_TAGS, type CourseQuery, type CourseSort, type CourseTag } from "../types";

const SORTS: { value: CourseSort; label: string }[] = [
  { value: "latest", label: "최신순" },
  { value: "popular", label: "인기순" },
  { value: "rating", label: "평점순" },
  { value: "distance", label: "짧은 거리순" },
];

export default function HomePage() {
  const [params, setParams] = useSearchParams();
  const [draft, setDraft] = useState(params.get("q") ?? "");
  const [selected, setSelected] = useState<number | null>(null);
  const [moved, setMoved] = useState<Bounds | null>(null);
  const [focus, setFocus] = useState<Bounds | null>(null);
  const view = params.get("view") === "map" ? "map" : "feed";
  const range = Number(params.get("range") ?? 0);
  const tags = (params.get("tags")?.split(",").filter(Boolean) ?? []) as CourseTag[];
  const near = params.get("near")?.split(",").map(Number);
  const area = params.get("bounds")?.split(",").map(Number) as Bounds | undefined;
  const sort = (near ? "near" : params.get("sort") ?? "latest") as CourseSort;

  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === "") next.delete(k);
      else next.set(k, v);
    }
    setParams(next, { replace: true });
  };

  const query: CourseQuery = {
    q: params.get("q") || undefined,
    minKm: DISTANCE_RANGES[range]?.min,
    maxKm: DISTANCE_RANGES[range]?.max,
    tags,
    sort,
    ...(near ? { lat: near[0], lng: near[1], radiusKm: 15 } : {}),
    bounds: area,
    limit: 60,
  };
  const { data: courses, isPending, isError, error, isFetching } = useQuery({
    queryKey: ["courses", query],
    queryFn: () => coursesApi.list(query),
    placeholderData: keepPreviousData,
  });
  const { data: savedIds = [] } = useSavedIds();
  const toggleSave = useToggleSave();

  const findNearMe = () => {
    if (near) return update({ near: null });
    if (!navigator.geolocation) return toast.error("이 브라우저는 위치 정보를 지원하지 않아요.");
    navigator.geolocation.getCurrentPosition(
      (pos) => update({ near: `${pos.coords.latitude.toFixed(5)},${pos.coords.longitude.toFixed(5)}`, bounds: null }),
      () => toast.error("위치 권한을 허용하면 내 주변 코스를 찾을 수 있어요."),
      { enableHighAccuracy: false, timeout: 10_000 },
    );
  };

  const routes = useMemo<MapRoute[]>(
    () =>
      (courses ?? []).map((c) => ({
        id: c.id,
        path: c.preview.map(([lat, lng]) => [lat, lng] as [number, number]),
        color: c.id === selected ? "#ff6b00" : "#1769e0",
        weight: c.id === selected ? 7 : 5,
        opacity: selected && c.id !== selected ? 0.55 : 1,
      })),
    [courses, selected],
  );
  const markers = useMemo<MapMarker[]>(
    () =>
      (courses ?? []).map((c) => {
        const el = document.createElement("button");
        el.type = "button";
        el.className = `map-start${c.id === selected ? " is-active" : ""}`;
        el.textContent = `${(c.distanceM / 1000).toFixed(1)}`;
        el.title = c.title;
        el.setAttribute("aria-label", `${c.title} 출발점`);
        el.addEventListener("click", (e) => {
          e.stopPropagation();
          setSelected(c.id);
        });
        return { key: String(c.id), lat: c.startLat, lng: c.startLng, element: el, zIndex: c.id === selected ? 5 : 1 };
      }),
    [courses, selected],
  );
  const fit = useMemo(() => {
    if (area || !courses?.length) return null;
    return boundsOf(courses.flatMap((c) => c.preview));
    // 필터가 바뀌어 목록이 새로 왔을 때만 지도를 맞춥니다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courses?.map((c) => c.id).join(",")]);
  // 목록에 맞춰 지도가 스스로 움직인 직후의 이동은 "이 지역에서 다시 찾기" 대상이 아닙니다.
  const autoMoveUntil = useRef(0);
  useEffect(() => {
    autoMoveUntil.current = Date.now() + 1500;
    setMoved(null);
  }, [fit, focus, view]);
  const focusCourse = (id: number) => {
    setSelected(id);
    const c = courses?.find((x) => x.id === id);
    if (c) setFocus(boundsOf(c.preview));
  };
  const onIdle = useCallback((b: Bounds) => {
    if (Date.now() > autoMoveUntil.current) setMoved(b);
  }, []);
  const onRouteClick = useCallback((id: MapRoute["id"]) => setSelected(Number(id)), []);
  const selectedCourse = courses?.find((c) => c.id === selected);

  return (
    <div className="home">
      <section className="hero">
        <h1>뛰러 나가기 전에, <em>길을 미리 본다</em></h1>
        <p>러너가 직접 뛴 코스를 경로·현장 사진·러너 태그로 확인하고 따라 뛰어 보세요.</p>
        <form
          className="search"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            update({ q: draft.trim() || null });
          }}
        >
          <FaSearch aria-hidden />
          <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="어디서 뛸까요? (예: 한강, 수원, 공원)" aria-label="코스 검색" maxLength={50} />
          <button className="btn btn--primary">검색</button>
        </form>
      </section>

      <section className="filters" aria-label="필터">
        <div className="chips" role="group" aria-label="거리">
          {DISTANCE_RANGES.map((r, i) => (
            <button key={r.label} type="button" className={`chip${i === range ? " is-on" : ""}`} aria-pressed={i === range} onClick={() => update({ range: i ? String(i) : null })}>
              {r.label}
            </button>
          ))}
        </div>
        <div className="chips" role="group" aria-label="코스 특징">
          {COURSE_TAGS.map((t) => {
            const on = tags.includes(t);
            return (
              <button key={t} type="button" className={`chip chip--tag${on ? " is-on" : ""}`} aria-pressed={on}
                onClick={() => update({ tags: (on ? tags.filter((x) => x !== t) : [...tags, t]).join(",") || null })}>
                {TAG_LABELS[t]}
              </button>
            );
          })}
        </div>
        <div className="filters__row">
          <button type="button" className={`btn btn--small ${near ? "btn--primary" : "btn--outline"}`} onClick={findNearMe}>
            <FaLocationArrow aria-hidden /> {near ? "내 주변 15km 해제" : "내 주변"}
          </button>
          {!near && (
            <select className="input input--small" value={sort} aria-label="정렬" onChange={(e) => update({ sort: e.target.value === "latest" ? null : e.target.value })}>
              {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          )}
          {area && <button type="button" className="btn btn--small btn--outline" onClick={() => update({ bounds: null })}>지도 영역 검색 해제</button>}
          <span className="muted small grow">{courses ? `${courses.length}개 코스` : ""}{isFetching ? " · 갱신 중…" : ""}</span>
          <div className="segmented" role="group" aria-label="보기 방식">
            <button type="button" className={view === "feed" ? "is-on" : ""} aria-pressed={view === "feed"} onClick={() => update({ view: null })}><FaList aria-hidden /> 피드</button>
            <button type="button" className={view === "map" ? "is-on" : ""} aria-pressed={view === "map"} onClick={() => update({ view: "map" })}><FaMap aria-hidden /> 지도</button>
          </div>
        </div>
      </section>

      {isPending ? (
        <Loading />
      ) : isError ? (
        <p className="notice notice--error">{errorMessage(error)}</p>
      ) : view === "feed" ? (
        <CourseGrid courses={courses} />
      ) : (
        <section className="map-layout">
          <div className="map-layout__map">
            <MapView routes={routes} markers={markers} fit={focus ?? fit} onIdle={onIdle} onRouteClick={onRouteClick} onMapClick={() => setSelected(null)} label="코스 지도" />
            {moved && (
              <button type="button" className="btn btn--primary btn--small map-research" onClick={() => { update({ bounds: moved.map((n) => n.toFixed(5)).join(","), near: null }); setMoved(null); }}>
                이 지역에서 다시 찾기
              </button>
            )}
            {selectedCourse && (
              <div className="map-selected">
                <button type="button" className="icon-btn map-selected__close" aria-label="선택 닫기" onClick={() => setSelected(null)}>✕</button>
                <CourseCard course={selectedCourse} saved={savedIds.includes(selectedCourse.id)} onToggleSave={toggleSave} />
              </div>
            )}
          </div>
          <ol className="map-layout__list">
            {courses.map((c) => (
              <li key={c.id}>
                <button type="button" className={`list-item${c.id === selected ? " is-active" : ""}`} onClick={() => focusCourse(c.id)}>
                  <strong>{c.title}</strong>
                  <span className="muted small">{(c.distanceM / 1000).toFixed(1)}km · {c.area}</span>
                </button>
              </li>
            ))}
            {!courses.length && <li className="muted small">이 조건에 맞는 코스가 없어요.</li>}
          </ol>
        </section>
      )}
    </div>
  );
}
