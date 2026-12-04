import CourseCard from "./CourseCard";
import { useSavedIds, useToggleSave } from "../hooks/useSaved";
import type { CourseSummary } from "../types";

export default function CourseGrid({ courses, empty = "조건에 맞는 코스가 없어요." }: { courses: CourseSummary[]; empty?: string }) {
  const { data: savedIds = [] } = useSavedIds();
  const toggle = useToggleSave();
  if (!courses.length) return <p className="empty">{empty}</p>;
  return (
    <div className="course-grid">
      {courses.map((c) => (
        <CourseCard key={c.id} course={c} saved={savedIds.includes(c.id)} onToggleSave={toggle} />
      ))}
    </div>
  );
}
