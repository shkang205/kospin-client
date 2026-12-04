import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import Loading from "./Loading";

/** 로그인이 필요한 화면 — 로그인 후 원래 화면으로 돌아옵니다.
 *  첫 로그인 프로필 설정(러너 닉네임)을 마치지 않았으면 /welcome으로 먼저 안내합니다. */
export function ProtectedRoute({ children, allowIncomplete = false }: { children: ReactNode; allowIncomplete?: boolean }) {
  const { user, isAuthenticated, loading } = useAuth();
  const location = useLocation();
  const here = location.pathname + location.search;
  if (loading) return <Loading text="로그인 상태를 확인하는 중…" />;
  if (!isAuthenticated) return <Navigate to="/login" state={{ from: here }} replace />;
  if (!allowIncomplete && user?.onboarded === false) return <Navigate to="/welcome" state={{ from: here }} replace />;
  return children;
}

export function AdminRoute({ children }: { children: ReactNode }) {
  const { user, isAuthenticated, isAdmin, loading } = useAuth();
  if (loading) return <Loading />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (user?.onboarded === false) return <Navigate to="/welcome" state={{ from: "/admin" }} replace />;
  if (!isAdmin)
    return (
      <div className="page narrow center">
        <h1>접근 권한이 없습니다</h1>
        <p className="muted">이 페이지는 관리자만 볼 수 있어요.</p>
      </div>
    );
  return children;
}
