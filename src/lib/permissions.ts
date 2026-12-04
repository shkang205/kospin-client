import type { AppUser } from "../types";

// 화면 표시용 권한 판단입니다. 실제 차단은 서버와 Supabase RLS가 수행합니다.
export const canManageCourse = (user: AppUser | null, course: { createdBy: string | null } | undefined) =>
  Boolean(user && course && (user.userType === "admin" || course.createdBy === user.id));
