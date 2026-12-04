import { useCallback, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { FaBookmark, FaRegBookmark, FaDownload, FaFlag, FaFolderPlus, FaRoute, FaStar } from "react-icons/fa";
import MapView, { pinElement } from "../components/MapView";
import ElevationChart from "../components/ElevationChart";
import ReviewSection from "../components/ReviewSection";
import ShareButton from "../components/ShareButton";
import CollectionPicker from "../components/CollectionPicker";
import ReportDialog from "../components/ReportDialog";
import Modal from "../components/Modal";
import Loading from "../components/Loading";
import { coursesApi, errorMessage } from "../services/api";
import { useAuth } from "../contexts/AuthContext";
import { useToggleSave } from "../hooks/useSaved";
import { date, estimate, km, meters } from "../lib/format";
import { PIN_META, TAG_LABELS } from "../lib/labels";
import { toGpx } from "../lib/gpx";
import type { MapMarker } from "../lib/map/engine";
import type { Pin } from "../types";

export default function CourseDetailPage() {
  const { id } = useParams();
  const courseId = Number(id);
  const navigate = useNavigate();
  const client = useQueryClient();
  const { user, isAdmin } = useAuth();
  const toggleSave = useToggleSave();
  const [cursor, setCursor] = useState<number | null>(null);
  const [focusPin, setFocusPin] = useState<{ pin: Pin; key: number } | null>(null);
  const [viewer, setViewer] = useState<Pin | null>(null);
  const [picker, setPicker] = useState(false);
  const [reporting, setReporting] = useState(false);
  const { data: course, isPending, isError, error } = useQuery({
    queryKey: ["course", courseId, user?.id],
    queryFn: () => coursesApi.get(courseId),
    enabled: Number.isInteger(courseId) && courseId > 0,
    retry: false,
  });
  const remove = useMutation({
    mutationFn: () => coursesApi.remove(courseId),
    onSuccess: () => {
      toast.success("코스를 삭제했어요.");
      client.invalidateQueries({ queryKey: ["courses"] });
      navigate("/me");
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const hide = useMutation({
    mutationFn: (status: "published" | "hidden") => coursesApi.setStatus(courseId, status),
    onSuccess: (c) => {
      toast.success(c.status === "hidden" ? "코스를 숨겼어요." : "코스를 다시 공개했어요.");
      client.invalidateQueries({ queryKey: ["course", courseId] });
      client.invalidateQueries({ queryKey: ["courses"] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const route = useMemo(() => (course ? [{ id: course.id, path: course.path.map(([a, b]) => [a, b] as [number, number]) }] : []), [course]);
  const markers = useMemo<MapMarker[]>(() => {
    if (!course) return [];
    const start = document.createElement("span");
    start.className = "map-flag";
    start.textContent = "출발";
    const list: MapMarker[] = [{ key: "start", lat: course.path[0][0], lng: course.path[0][1], element: start, zIndex: 2 }];
    course.pins.forEach((pin, i) => {
      const meta = PIN_META[pin.kind];
      list.push({
        key: `pin-${i}`, lat: pin.lat, lng: pin.lng, zIndex: 3,
        element: pinElement({
          icon: meta.icon, color: meta.color, photoUrl: pin.photoUrl || undefined,
          label: `${meta.label}${pin.caption ? `: ${pin.caption}` : ""}`,
          active: focusPin?.pin === pin,
          onClick: () => (pin.photoUrl ? setViewer(pin) : toast.info(`${meta.icon} ${meta.label}${pin.caption ? ` — ${pin.caption}` : ""}`)),
        }),
      });
    });
    return list;
  }, [course, focusPin]);
  const cursorPoint = useMemo(() => (course && cursor !== null ? ([course.path[cursor][0], course.path[cursor][1]] as [number, number]) : null), [course, cursor]);
  const onHover = useCallback((i: number | null) => setCursor(i), []);

  if (isPending) return <Loading />;
  if (isError || !course)
    return (
      <div className="page narrow center">
        <h1>코스를 찾을 수 없어요</h1>
        <p className="muted">{errorMessage(error)}</p>
        <Link to="/" className="btn btn--primary">코스 찾으러 가기</Link>
      </div>
    );

  const photos = course.pins.filter((p) => p.photoUrl);
  const facilities = course.pins.filter((p) => p.kind !== "photo");
  const saved = course.viewer.saved;
  const downloadGpx = () => {
    const blob = new Blob([toGpx(course.title, course.path)], { type: "application/gpx+xml" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${course.title.replace(/[\\/:*?"<>|]/g, "_")}.gpx`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const [s, w, n, e] = course.bbox;

  return (
    <article className="detail">
      <header className="detail__head">
        <div>
          <p className="muted small">
            {course.area && <>{course.area} · </>}
            <Link to={course.createdBy ? `/runners/${course.createdBy}` : "#"}>{course.authorName}</Link> · {date(course.createdAt)}
            {course.status === "hidden" && <span className="badge badge--danger">숨김 처리됨</span>}
          </p>
          <h1>{course.title}</h1>
          <ul className="stats">
            <li><strong>{km(course.distanceM)}</strong><span>거리</span></li>
            <li><strong>{meters(course.elevationGainM)}</strong><span>누적 상승</span></li>
            <li><strong>{estimate(course.distanceM)}</strong><span>6분/km 기준</span></li>
            <li><strong>{course.isLoop ? "루프" : "편도·왕복"}</strong><span>{course.source === "gpx" ? "GPX 기록" : "직접 그림"}</span></li>
            {course.reviewCount > 0 && <li><strong><FaStar className="star" aria-hidden /> {course.avgRating.toFixed(1)}</strong><span>후기 {course.reviewCount}</span></li>}
          </ul>
        </div>
        <div className="detail__actions">
          <button type="button" className={`btn ${saved ? "btn--primary" : "btn--outline"}`} aria-pressed={saved} onClick={() => toggleSave(course.id, !saved)}>
            {saved ? <FaBookmark aria-hidden /> : <FaRegBookmark aria-hidden />} {saved ? "저장됨" : "저장"} {course.saveCount > 0 && <span className="muted">{course.saveCount}</span>}
          </button>
          {user && <button type="button" className="btn btn--outline" onClick={() => setPicker(true)}><FaFolderPlus aria-hidden /> 컬렉션</button>}
          <ShareButton target={{
            title: `${course.title} · ${km(course.distanceM)}`,
            description: `${course.area ? `${course.area} · ` : ""}누적 상승 ${meters(course.elevationGainM)} — 코스핀에서 경로와 사진을 확인하세요.`,
            path: `/courses/${course.id}`,
            imageUrl: course.coverUrl,
          }} />
          <button type="button" className="btn btn--outline" onClick={downloadGpx}><FaDownload aria-hidden /> GPX</button>
          <a className="btn btn--outline" target="_blank" rel="noreferrer" href={`https://map.kakao.com/link/to/${encodeURIComponent(`${course.title} 출발점`)},${course.startLat},${course.startLng}`}>
            <FaRoute aria-hidden /> 출발점 길찾기
          </a>
        </div>
      </header>

      <div className="detail__grid">
        <div className="detail__map">
          <MapView routes={route} markers={markers} cursor={cursorPoint} fit={[s, w, n, e]}
            center={focusPin ? { lat: focusPin.pin.lat, lng: focusPin.pin.lng, zoom: 16, key: focusPin.key } : null} label={`${course.title} 경로 지도`} />
          <ElevationChart path={course.path} onHover={onHover} />
        </div>
        <aside className="detail__side">
          {photos.length > 0 && (
            <section className="section">
              <h2>현장 사진 <span className="muted">{photos.length}</span></h2>
              <div className="photo-strip">
                {photos.map((p, i) => (
                  <button key={i} type="button" className="photo-thumb" onClick={() => { setFocusPin({ pin: p, key: Date.now() }); setViewer(p); }}>
                    <img src={p.photoUrl} alt={p.caption || "코스 사진"} loading="lazy" />
                  </button>
                ))}
              </div>
            </section>
          )}
          {facilities.length > 0 && (
            <section className="section">
              <h2>러너 태그</h2>
              <ul className="facility-list">
                {facilities.map((p, i) => (
                  <li key={i}>
                    <button type="button" className="list-item" onClick={() => setFocusPin({ pin: p, key: Date.now() })}>
                      <span aria-hidden>{PIN_META[p.kind].icon}</span>
                      <strong>{PIN_META[p.kind].label}</strong>
                      <span className="muted small">{p.caption}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {course.tags.length > 0 && (
            <div className="chips">{course.tags.map((t) => <span key={t} className="chip">{TAG_LABELS[t]}</span>)}</div>
          )}
          {course.description && <p className="description">{course.description}</p>}
          <div className="row wrap small">
            {course.viewer.canEdit && <Link to={`/courses/${course.id}/edit`} className="btn btn--outline btn--small">수정</Link>}
            {course.viewer.canEdit && <button type="button" className="btn btn--danger btn--small" onClick={() => confirm("코스를 삭제할까요? 사진 핀·후기도 함께 삭제됩니다.") && remove.mutate()}>삭제</button>}
            {isAdmin && (
              <button type="button" className="btn btn--outline btn--small" onClick={() => hide.mutate(course.status === "hidden" ? "published" : "hidden")}>
                {course.status === "hidden" ? "다시 공개" : "숨기기(관리자)"}
              </button>
            )}
            {user && !course.viewer.canEdit && <button type="button" className="link" onClick={() => setReporting(true)}><FaFlag aria-hidden /> 신고</button>}
          </div>
        </aside>
      </div>

      <ReviewSection courseId={course.id} />

      <Modal title={viewer?.caption || "현장 사진"} open={Boolean(viewer)} onClose={() => setViewer(null)}>
        {viewer && (
          <figure className="lightbox">
            <img src={viewer.photoUrl} alt={viewer.caption || "코스 사진"} />
            {viewer.takenAt && <figcaption className="muted small">촬영 {new Date(viewer.takenAt).toLocaleString("ko-KR")}</figcaption>}
          </figure>
        )}
      </Modal>
      {user && <CollectionPicker courseId={course.id} open={picker} onClose={() => setPicker(false)} />}
      {user && <ReportDialog courseId={course.id} open={reporting} onClose={() => setReporting(false)} />}
    </article>
  );
}
