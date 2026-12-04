import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import Loading from "./Loading";

/** 로그인이 필요한 화면 — 로그인 후 원래 화면으로 돌아옵니다. */
export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Loading text="로그인 상태를 확인하는 중…" />;
  if (!isAuthenticated) return <Navigate to="/login" state={{ from: location.pathname + location.search }} replace />;
  return children;
}

export function AdminRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, isAdmin, loading } = useAuth();
  if (loading) return <Loading />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (!isAdmin)
    return (
      <div className="page narrow center">
        <h1>접근 권한이 없습니다</h1>
        <p className="muted">이 페이지는 관리자만 볼 수 있어요.</p>
      </div>
    );
  return children;
}
