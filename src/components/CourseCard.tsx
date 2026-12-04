import { Link } from "react-router-dom";
import { FaBookmark, FaRegBookmark, FaStar } from "react-icons/fa";
import RouteThumb from "./RouteThumb";
import { km, meters } from "../lib/format";
import { TAG_LABELS } from "../lib/labels";
import type { CourseSummary } from "../types";

interface Props {
  course: CourseSummary;
  saved?: boolean;
  onToggleSave?: (id: number, saved: boolean) => void;
  active?: boolean;
}

/** 홈 피드의 코스 카드 — 대표 사진이 있으면 사진 위에 경로를, 없으면 경로 그림을 보여줍니다. */
export default function CourseCard({ course, saved = false, onToggleSave, active }: Props) {
  return (
    <article className={`course-card${active ? " is-active" : ""}`}>
      <Link to={`/courses/${course.id}`} className="course-card__media" aria-label={`${course.title} 상세 보기`}>
        {course.coverUrl ? (
          <>
            <img src={course.coverUrl} alt="" loading="lazy" />
            <RouteThumb path={course.preview} className="route-thumb--overlay" strokeWidth={4} />
          </>
        ) : (
          <RouteThumb path={course.preview} />
        )}
        {course.status === "hidden" && <span className="badge badge--danger course-card__flag">숨김</span>}
        {course.isLoop && <span className="badge course-card__loop">루프</span>}
      </Link>
      {onToggleSave && (
        <button
          type="button"
          className={`icon-btn course-card__save${saved ? " is-on" : ""}`}
          aria-pressed={saved}
          aria-label={saved ? "저장 취소" : "저장"}
          onClick={() => onToggleSave(course.id, !saved)}
        >
          {saved ? <FaBookmark /> : <FaRegBookmark />}
        </button>
      )}
      <div className="course-card__body">
        <Link to={`/courses/${course.id}`} className="course-card__title">{course.title}</Link>
        <p className="course-card__meta">
          <strong>{km(course.distanceM)}</strong>
          <span>↗ {meters(course.elevationGainM)}</span>
          {course.area && <span>{course.area}</span>}
          {course.distanceFromM !== undefined && <span>여기서 {meters(course.distanceFromM)}</span>}
        </p>
        <p className="course-card__foot">
          {course.reviewCount > 0 && (
            <span className="rating"><FaStar aria-hidden /> {course.avgRating.toFixed(1)} ({course.reviewCount})</span>
          )}
          {course.saveCount > 0 && <span>저장 {course.saveCount}</span>}
          {course.tags.slice(0, 2).map((t) => <span key={t} className="chip chip--small">{TAG_LABELS[t]}</span>)}
        </p>
      </div>
    </article>
  );
}
