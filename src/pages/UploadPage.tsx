import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { FaFileUpload, FaPen, FaUndo, FaTrash, FaRedo, FaImages } from "react-icons/fa";
import MapView, { pinElement } from "../components/MapView";
import ElevationChart from "../components/ElevationChart";
import RouteThumb from "../components/RouteThumb";
import Loading from "../components/Loading";
import { coursesApi, errorMessage, uploadsApi } from "../services/api";
import { parseGpx, positionAtTime, type ParsedGpx } from "../lib/gpx";
import { readPhotoMeta, resizeImage } from "../lib/photo";
import { bounds, elevationGain, haversine, isLoop, nearestOnPath, pathDistance } from "../lib/geo";
import { regionName } from "../lib/kakao";
import { km, meters } from "../lib/format";
import { PIN_META, TAG_LABELS } from "../lib/labels";
import type { MapMarker } from "../lib/map/engine";
import { COURSE_TAGS, type CourseTag, type LatLng, type Pin, type PinKind } from "../types";

/** 핀은 경로에서 500m 안에만 꽂을 수 있습니다(서버와 같은 규칙). */
const PIN_MAX_OFFSET_M = 500;
const MAX_PINS = 60;

interface DraftPin extends Omit<Pin, "lat" | "lng"> {
  key: string;
  lat: number | null;
  lng: number | null;
  /** 업로드 전 미리보기 */
  preview?: string;
  uploading?: boolean;
  failed?: boolean;
  /** 위치를 어떻게 정했는지 */
  placedBy?: "exif" | "time" | "manual";
}

type Placing = { kind: PinKind } | { key: string } | null;
const STEPS = ["경로", "사진 핀·태그", "정보·공개"];
let seq = 0;
const nextKey = () => `p${Date.now()}-${seq++}`;

export default function UploadPage() {
  const { id } = useParams();
  const editId = id ? Number(id) : null;
  const navigate = useNavigate();
  const client = useQueryClient();
  const [step, setStep] = useState(0);
  const [source, setSource] = useState<"gpx" | "draw">("gpx");
  const [path, setPath] = useState<LatLng[]>([]);
  const [redo, setRedo] = useState<LatLng[]>([]);
  const [gpx, setGpx] = useState<ParsedGpx | null>(null);
  const [pins, setPins] = useState<DraftPin[]>([]);
  const [placing, setPlacing] = useState<Placing>(null);
  const [tags, setTags] = useState<CourseTag[]>([]);
  const [title, setTitle] = useState("");
  const [area, setArea] = useState("");
  const [description, setDescription] = useState("");
  const [coverUrl, setCoverUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [cursor, setCursor] = useState<number | null>(null);
  const gpxInput = useRef<HTMLInputElement>(null);
  const photoInput = useRef<HTMLInputElement>(null);

  // 수정: 기존 코스 불러오기
  const existing = useQuery({ queryKey: ["course-edit", editId], queryFn: () => coursesApi.get(editId!), enabled: editId !== null, retry: false });
  useEffect(() => {
    const c = existing.data;
    if (!c) return;
    if (!c.viewer.canEdit) {
      toast.error("등록한 사람 또는 관리자만 수정할 수 있어요.");
      navigate(`/courses/${c.id}`, { replace: true });
      return;
    }
    setSource(c.source);
    setPath(c.path);
    setPins(c.pins.map((p) => ({ ...p, key: nextKey() })));
    setTags(c.tags);
    setTitle(c.title);
    setArea(c.area);
    setDescription(c.description);
    setCoverUrl(c.coverUrl && c.pins.some((p) => p.photoUrl === c.coverUrl) ? c.coverUrl : "");
    setStep(1);
  }, [existing.data, navigate]);

  // 작성 중에 페이지를 떠나려 하면 확인합니다.
  useEffect(() => {
    if (!dirty || submitting) return;
    const handler = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty, submitting]);

  const distance = useMemo(() => pathDistance(path), [path]);
  const gain = useMemo(() => elevationGain(path), [path]);
  const fit = useMemo(() => (source === "draw" && step === 0 ? null : bounds(path)), [path, source, step]);

  // 출발점의 행정구역 이름을 지역 기본값으로 채웁니다(카카오맵 사용 시).
  const start = path[0];
  useEffect(() => {
    if (!start || area) return;
    let alive = true;
    regionName(start[0], start[1]).then((name) => alive && name && setArea((a) => a || name));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [start?.[0], start?.[1]]);

  // ---------- 1단계: 경로 ----------
  const loadGpx = async (file: File) => {
    if (file.size > 15 * 1024 * 1024) return toast.error("GPX 파일은 15MB 이하만 올릴 수 있어요.");
    try {
      const parsed = parseGpx(await file.text());
      setGpx(parsed);
      setPath(parsed.path);
      setSource("gpx");
      if (!title && parsed.name) setTitle(parsed.name.slice(0, 100));
      setDirty(true);
      toast.success(`경로를 불러왔어요 (${km(pathDistance(parsed.path))})`);
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

  const onDrawClick = useCallback((lat: number, lng: number) => {
    setPath((p) => [...p, [Number(lat.toFixed(6)), Number(lng.toFixed(6))]]);
    setRedo([]);
    setDirty(true);
  }, []);

  // ---------- 2단계: 사진 핀 ----------
  const placeOnPath = useCallback(
    (lat: number, lng: number): string | null => {
      const near = nearestOnPath(path, [lat, lng]);
      return near.distance > PIN_MAX_OFFSET_M ? `코스에서 ${meters(near.distance)} 떨어져 있어요. ${PIN_MAX_OFFSET_M}m 안쪽을 눌러 주세요.` : null;
    },
    [path],
  );

  const addPhotos = async (files: FileList | File[]) => {
    const list = Array.from(files).filter((f) => /^image\/(jpeg|png|webp|heic|heif)$/i.test(f.type) || /\.(jpe?g|png|webp)$/i.test(f.name));
    if (!list.length) return toast.error("JPEG·PNG·WebP 사진을 올려 주세요.");
    if (pins.length + list.length > MAX_PINS) return toast.error(`핀은 최대 ${MAX_PINS}개까지 꽂을 수 있어요.`);
    setDirty(true);
    let auto = 0;
    let manual = 0;
    await Promise.all(
      list.map(async (file) => {
        const key = nextKey();
        const meta = await readPhotoMeta(file);
        // ① 사진 GPS → ② GPX 기록 시각과 촬영 시각 비교 → ③ 사용자가 지도에서 지정
        let pos: [number, number] | null = null;
        let placedBy: DraftPin["placedBy"];
        if (meta.lat !== null && meta.lng !== null && !placeOnPath(meta.lat, meta.lng)) {
          pos = [meta.lat, meta.lng];
          placedBy = "exif";
        } else if (meta.takenAt && gpx) {
          pos = positionAtTime(gpx, meta.takenAt);
          placedBy = pos ? "time" : undefined;
        }
        if (pos) auto++;
        else manual++;
        const preview = URL.createObjectURL(file);
        setPins((ps) => [...ps, {
          key, kind: "photo", lat: pos?.[0] ?? null, lng: pos?.[1] ?? null, photoUrl: "", caption: "",
          takenAt: meta.takenAt ? new Date(meta.takenAt).toISOString() : null, preview, uploading: true, placedBy,
        }]);
        try {
          const { url } = await uploadsApi.photo(await resizeImage(file));
          setPins((ps) => ps.map((p) => (p.key === key ? { ...p, photoUrl: url, uploading: false } : p)));
        } catch (error) {
          setPins((ps) => ps.map((p) => (p.key === key ? { ...p, uploading: false, failed: true } : p)));
          toast.error(`${file.name}: ${errorMessage(error)}`);
        }
      }),
    );
    toast.info(`사진 ${auto}장을 자동으로 배치했어요.${manual ? ` ${manual}장은 위치 정보가 없어 지도에서 직접 지정해 주세요.` : ""}`);
  };

  const onPlaceClick = useCallback(
    (lat: number, lng: number) => {
      if (!placing) return;
      const problem = placeOnPath(lat, lng);
      if (problem) return toast.warn(problem);
      const point = { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
      if ("kind" in placing) {
        if (pins.length >= MAX_PINS) return toast.error(`핀은 최대 ${MAX_PINS}개까지 꽂을 수 있어요.`);
        setPins((ps) => [...ps, { key: nextKey(), kind: placing.kind, ...point, photoUrl: "", caption: "", takenAt: null, placedBy: "manual" }]);
      } else {
        setPins((ps) => ps.map((p) => (p.key === placing.key ? { ...p, ...point, placedBy: "manual" } : p)));
        setPlacing(null);
      }
      setDirty(true);
    },
    [placing, placeOnPath, pins.length],
  );

  const updatePin = (key: string, patch: Partial<DraftPin>) => setPins((ps) => ps.map((p) => (p.key === key ? { ...p, ...patch } : p)));
  const removePin = (key: string) => {
    const pin = pins.find((p) => p.key === key);
    if (pin?.photoUrl && pin.photoUrl === coverUrl) setCoverUrl("");
    setPins((ps) => ps.filter((p) => p.key !== key));
  };

  // ---------- 지도 ----------
  const routes = useMemo(() => (path.length > 1 ? [{ id: "draft", path: path.map(([a, b]) => [a, b] as [number, number]) }] : []), [path]);
  const markers = useMemo<MapMarker[]>(() => {
    const list: MapMarker[] = [];
    if (source === "draw" && step === 0)
      path.forEach(([lat, lng], i) => {
        const dot = document.createElement("span");
        dot.className = `map-vertex${i === 0 ? " is-start" : ""}`;
        list.push({ key: `v${i}`, lat, lng, element: dot });
      });
    else if (path.length) {
      const flag = document.createElement("span");
      flag.className = "map-flag";
      flag.textContent = "출발";
      list.push({ key: "start", lat: path[0][0], lng: path[0][1], element: flag });
    }
    if (step >= 1)
      pins.forEach((p) => {
        if (p.lat === null || p.lng === null) return;
        const meta = PIN_META[p.kind];
        list.push({
          key: p.key, lat: p.lat, lng: p.lng, zIndex: 3,
          element: pinElement({ icon: meta.icon, color: meta.color, photoUrl: p.preview || p.photoUrl || undefined, label: meta.label, active: placing !== null && "key" in placing && placing.key === p.key }),
        });
      });
    return list;
  }, [path, pins, source, step, placing]);
  const mapClick = step === 0 && source === "draw" ? onDrawClick : step === 1 && placing ? onPlaceClick : null;

  // ---------- 3단계: 공개 ----------
  const photoPins = pins.filter((p) => p.photoUrl);
  const unplaced = pins.filter((p) => p.lat === null);
  const uploading = pins.some((p) => p.uploading);
  const canNext = [path.length >= 2 && distance >= 100, !uploading, title.trim().length > 0];

  const submit = async () => {
    if (uploading) return toast.warn("사진 업로드가 끝날 때까지 기다려 주세요.");
    const ready = pins.filter((p) => p.lat !== null && p.lng !== null && !p.failed && (p.kind !== "photo" || p.photoUrl));
    setSubmitting(true);
    try {
      const input = {
        title: title.trim(), area: area.trim(), description: description.trim(), source, path, coverUrl, tags,
        pins: ready.map((p) => ({ kind: p.kind, lat: p.lat!, lng: p.lng!, photoUrl: p.photoUrl, caption: p.caption.trim(), takenAt: p.takenAt })),
      };
      const saved = editId ? await coursesApi.update(editId, input) : await coursesApi.create(input);
      client.invalidateQueries({ queryKey: ["courses"] });
      client.invalidateQueries({ queryKey: ["course", saved.id] });
      toast.success(editId ? "코스를 수정했어요." : "코스를 공개했어요! 🎉");
      setDirty(false);
      navigate(`/courses/${saved.id}`);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  if (editId && existing.isPending) return <Loading />;
  if (editId && existing.isError) return <p className="notice notice--error">{errorMessage(existing.error)}</p>;

  return (
    <div className="upload">
      <header className="upload__head">
        <h1>{editId ? "코스 수정" : "코스 올리기"}</h1>
        <ol className="steps">
          {STEPS.map((label, i) => (
            <li key={label} className={i === step ? "is-current" : i < step ? "is-done" : ""}>
              <button type="button" disabled={i > step && !canNext.slice(0, i).every(Boolean)} onClick={() => { setPlacing(null); setStep(i); }}>
                <span className="steps__num">{i + 1}</span> {label}
              </button>
            </li>
          ))}
        </ol>
      </header>

      <div className="upload__grid">
        <div className="upload__map">
          <MapView routes={routes} markers={markers} fit={fit} onMapClick={mapClick} cursor={cursor !== null && path[cursor] ? [path[cursor][0], path[cursor][1]] : null} label="코스 편집 지도" />
          {mapClick && (
            <p className="map-hint">
              {step === 0 ? "지도를 눌러 경로를 이어 그리세요." : placing && "kind" in placing ? `지도를 눌러 ${PIN_META[placing.kind].label} 위치를 꽂으세요.` : "지도를 눌러 사진 위치를 지정하세요."}
            </p>
          )}
          {path.length > 1 && (
            <div className="upload__stats">
              <span><strong>{km(distance)}</strong> 거리</span>
              <span><strong>{meters(gain)}</strong> 누적 상승</span>
              <span>{isLoop(path) ? "루프 코스" : "편도·왕복"}</span>
            </div>
          )}
          {step === 0 && source === "gpx" && path.length > 1 && <ElevationChart path={path} onHover={setCursor} />}
        </div>

        <div className="upload__panel">
          {step === 0 && (
            <section>
              <div className="segmented segmented--wide" role="tablist">
                <button type="button" role="tab" aria-selected={source === "gpx"} className={source === "gpx" ? "is-on" : ""} onClick={() => setSource("gpx")}><FaFileUpload aria-hidden /> GPX 업로드</button>
                <button type="button" role="tab" aria-selected={source === "draw"} className={source === "draw" ? "is-on" : ""} onClick={() => { setSource("draw"); if (gpx) { setPath([]); setGpx(null); } }}><FaPen aria-hidden /> 직접 그리기</button>
              </div>
              {source === "gpx" ? (
                <>
                  <label
                    className="dropzone"
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      const file = e.dataTransfer.files[0];
                      if (file) loadGpx(file);
                    }}
                  >
                    <FaFileUpload size={28} aria-hidden />
                    <strong>GPX 파일을 여기에 놓거나 눌러서 선택</strong>
                    <span className="muted small">스트라바·가민·나이키 런 클럽 등에서 내보낸 .gpx 파일 (약관상 다른 서비스의 경로는 직접 내려받아 올려 주세요)</span>
                    <input ref={gpxInput} type="file" accept=".gpx,application/gpx+xml" className="sr-only" onChange={(e) => e.target.files?.[0] && loadGpx(e.target.files[0])} />
                  </label>
                  {gpx && <p className="small muted">{gpx.path.length}개 지점 · {gpx.times.some(Boolean) ? "기록 시각 있음 (사진 자동 배치에 사용)" : "기록 시각 없음"}</p>}
                </>
              ) : (
                <div className="draw-tools">
                  <p className="muted">지도에서 출발점부터 차례로 눌러 경로를 그리세요. 길이 꺾이는 곳마다 점을 찍으면 정확해져요.</p>
                  <div className="row wrap">
                    <button type="button" className="btn btn--outline btn--small" disabled={!path.length} onClick={() => { setRedo((r) => [path[path.length - 1], ...r]); setPath((p) => p.slice(0, -1)); }}><FaUndo aria-hidden /> 되돌리기</button>
                    <button type="button" className="btn btn--outline btn--small" disabled={!redo.length} onClick={() => { setPath((p) => [...p, redo[0]]); setRedo((r) => r.slice(1)); }}><FaRedo aria-hidden /> 다시</button>
                    <button type="button" className="btn btn--outline btn--small" disabled={path.length < 3 || haversine(path[0], path[path.length - 1]) < 5} onClick={() => setPath((p) => [...p, p[0]])}>출발점으로 닫기</button>
                    <button type="button" className="btn btn--outline btn--small" disabled={path.length < 2} onClick={() => setPath((p) => [...p, ...p.slice(0, -1).reverse()])}>왕복으로 만들기</button>
                    <button type="button" className="btn btn--danger btn--small" disabled={!path.length} onClick={() => confirm("그린 경로를 모두 지울까요?") && setPath([])}><FaTrash aria-hidden /> 지우기</button>
                  </div>
                  <p className="small muted">{path.length}개 지점 · {km(distance)}</p>
                </div>
              )}
              <div className="row end">
                <button type="button" className="btn btn--primary" disabled={!canNext[0]} onClick={() => setStep(1)}>다음: 사진 핀·태그</button>
              </div>
            </section>
          )}

          {step === 1 && (
            <section>
              <h2>사진 핀</h2>
              <label
                className="dropzone dropzone--small"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  addPhotos(e.dataTransfer.files);
                }}
              >
                <FaImages size={22} aria-hidden />
                <strong>현장 사진을 놓거나 눌러서 선택</strong>
                <span className="muted small">사진의 위치 정보(EXIF GPS)나 촬영 시각으로 코스 위에 자동 배치해요.</span>
                <input ref={photoInput} type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" onChange={(e) => { if (e.target.files) addPhotos(e.target.files); e.target.value = ""; }} />
              </label>

              <h2>러너 태그</h2>
              <p className="small muted">버튼을 누른 뒤 지도에서 위치를 눌러 꽂으세요.</p>
              <div className="chips">
                {(Object.keys(PIN_META) as PinKind[]).filter((k) => k !== "photo").map((k) => {
                  const on = placing !== null && "kind" in placing && placing.kind === k;
                  return (
                    <button key={k} type="button" className={`chip${on ? " is-on" : ""}`} aria-pressed={on} onClick={() => setPlacing(on ? null : { kind: k })}>
                      {PIN_META[k].icon} {PIN_META[k].label}
                    </button>
                  );
                })}
              </div>

              {pins.length > 0 && (
                <ul className="pin-list">
                  {pins.map((p) => (
                    <li key={p.key} className={p.lat === null ? "is-unplaced" : ""}>
                      {p.kind === "photo" ? <img src={p.preview || p.photoUrl} alt="" /> : <span className="pin-list__icon" aria-hidden>{PIN_META[p.kind].icon}</span>}
                      <div className="pin-list__body">
                        <input className="input input--small" placeholder={p.kind === "photo" ? "사진 설명 (예: 반환점 다리 위)" : `${PIN_META[p.kind].label} 설명`} value={p.caption} maxLength={200} onChange={(e) => updatePin(p.key, { caption: e.target.value })} />
                        <span className="small muted">
                          {p.uploading ? "업로드 중…" : p.failed ? "업로드 실패 — 삭제 후 다시 올려 주세요" : p.lat === null ? "위치 없음" : p.placedBy === "exif" ? "사진 GPS로 배치" : p.placedBy === "time" ? "촬영 시각으로 배치" : "직접 배치"}
                        </span>
                      </div>
                      {(p.kind === "photo" || p.lat === null) && (
                        <button type="button" className={`btn btn--small ${placing && "key" in placing && placing.key === p.key ? "btn--primary" : "btn--outline"}`} onClick={() => setPlacing({ key: p.key })}>위치 지정</button>
                      )}
                      <button type="button" className="icon-btn" aria-label="핀 삭제" onClick={() => removePin(p.key)}><FaTrash /></button>
                    </li>
                  ))}
                </ul>
              )}

              <h2>코스 특징</h2>
              <div className="chips">
                {COURSE_TAGS.map((t) => {
                  const on = tags.includes(t);
                  return <button key={t} type="button" className={`chip chip--tag${on ? " is-on" : ""}`} aria-pressed={on} onClick={() => setTags(on ? tags.filter((x) => x !== t) : [...tags, t])}>{TAG_LABELS[t]}</button>;
                })}
              </div>
              <div className="row end">
                <button type="button" className="btn btn--ghost" onClick={() => { setPlacing(null); setStep(0); }}>이전</button>
                <button type="button" className="btn btn--primary" disabled={!canNext[1]} onClick={() => { setPlacing(null); setStep(2); }}>다음: 정보·공개</button>
              </div>
              {unplaced.length > 0 && <p className="small notice">위치를 지정하지 않은 핀 {unplaced.length}개는 공개할 때 빠져요.</p>}
            </section>
          )}

          {step === 2 && (
            <section>
              <label className="field">
                <span>코스 이름 *</span>
                <input className="input" value={title} maxLength={100} placeholder="예: 망원 한강런" onChange={(e) => { setTitle(e.target.value); setDirty(true); }} />
              </label>
              <label className="field">
                <span>지역</span>
                <input className="input" value={area} maxLength={60} placeholder="예: 서울 마포구" onChange={(e) => setArea(e.target.value)} />
              </label>
              <label className="field">
                <span>소개</span>
                <textarea className="input" rows={5} maxLength={3000} value={description} placeholder="노면, 신호등, 붐비는 시간, 추천 시간대 등을 알려 주세요." onChange={(e) => setDescription(e.target.value)} />
              </label>
              {photoPins.length > 0 && (
                <fieldset className="field">
                  <legend>대표 사진</legend>
                  <div className="cover-picker">
                    <label className={!coverUrl ? "is-on" : ""}>
                      <input type="radio" name="cover" className="sr-only" checked={!coverUrl} onChange={() => setCoverUrl("")} />
                      <span className="cover-picker__auto">자동<br /><span className="small muted">첫 사진</span></span>
                    </label>
                    {photoPins.map((p) => (
                      <label key={p.key} className={coverUrl === p.photoUrl ? "is-on" : ""}>
                        <input type="radio" name="cover" className="sr-only" checked={coverUrl === p.photoUrl} onChange={() => setCoverUrl(p.photoUrl)} />
                        <img src={p.preview || p.photoUrl} alt={p.caption || "사진"} />
                      </label>
                    ))}
                  </div>
                </fieldset>
              )}
              <div className="card preview-card">
                <RouteThumb path={path} />
                <div>
                  <strong>{title || "코스 이름"}</strong>
                  <p className="small muted">{km(distance)} · ↗ {meters(gain)} · 핀 {pins.filter((p) => p.lat !== null).length}개 · 태그 {tags.length}개</p>
                </div>
              </div>
              <div className="row end">
                <button type="button" className="btn btn--ghost" onClick={() => setStep(1)}>이전</button>
                <button type="button" className="btn btn--primary" disabled={!canNext[2] || submitting || uploading} onClick={submit}>
                  {submitting ? "저장 중…" : editId ? "수정 내용 저장" : "코스 공개"}
                </button>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
