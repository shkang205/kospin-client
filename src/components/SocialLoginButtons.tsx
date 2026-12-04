import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { FaGoogle } from "react-icons/fa";
import { SiKakaotalk, SiNaver } from "react-icons/si";
import { toast } from "react-toastify";
import { authService } from "../services/authApi";
import { authConfigured } from "../config/supabase";
import { usersApi } from "../services/api";
import { useAuth } from "../contexts/AuthContext";

/** 카카오·Google·네이버 로그인 — 서버가 알려준 공급자 사용 가능 여부에 따라 버튼을 켭니다. */
export function SocialLoginButtons() {
  const [redirecting, setRedirecting] = useState<string | null>(null);
  const { data: providers, isPending, isError, refetch, isFetching } = useQuery({
    queryKey: ["auth-providers"],
    queryFn: usersApi.providers,
    staleTime: 60_000,
    retry: false,
    enabled: authConfigured,
  });
  if (!authConfigured) return null;
  const login = async (provider: string) => {
    setRedirecting(provider);
    try {
      await authService.socialLogin(provider);
    } catch (error) {
      toast.error((error as Error).message);
      setRedirecting(null);
    }
  };
  const items = [
    { key: "kakao" as const, label: "카카오", icon: <SiKakaotalk aria-hidden /> },
    { key: "google" as const, label: "Google", icon: <FaGoogle aria-hidden /> },
    { key: "naver" as const, label: "네이버", icon: <SiNaver aria-hidden /> },
  ];
  return (
    <section className="social" aria-label="소셜 로그인">
      <p className="divider"><span>또는</span></p>
      {items.map(({ key, label, icon }) => {
        const ready = !isError && providers?.[key]?.enabled === true;
        const provider = providers?.[key]?.provider ?? key;
        return (
          <div key={key}>
            <button type="button" className={`btn btn--block social__btn social__btn--${key}`} disabled={!ready || Boolean(redirecting)} onClick={() => login(provider)}>
              {icon} {redirecting === provider ? "로그인 화면으로 이동 중…" : `${label}로 계속하기`}
            </button>
            {!isPending && !isError && !ready && <p className="small muted">{label} 로그인은 현재 사용할 수 없습니다.</p>}
          </div>
        );
      })}
      {isError && (
        <p className="small muted">
          소셜 로그인 상태를 확인하지 못했습니다.{" "}
          <button type="button" className="link" disabled={isFetching} onClick={() => refetch()}>다시 확인</button>
        </p>
      )}
    </section>
  );
}

/** 서버가 메모리 모드일 때만 보이는 개발용 데모 로그인 */
export function DevLoginButtons({ redirectTo }: { redirectTo: string }) {
  const { loginAsDev } = useAuth();
  const navigate = useNavigate();
  const { data: users, isError } = useQuery({ queryKey: ["dev-users"], queryFn: usersApi.devUsers, retry: false, enabled: !authConfigured });
  if (authConfigured) return null;
  if (isError)
    return <p className="notice">Supabase 설정(VITE_SUPABASE_URL 등)이 없고 서버의 데모 로그인도 사용할 수 없습니다. 서버가 실행 중인지 확인하세요.</p>;
  if (!users) return null;
  return (
    <section className="dev-login" aria-label="개발용 데모 로그인">
      <p className="notice">
        <strong>개발 모드</strong> — Supabase 설정이 없어 서버의 메모리 저장소와 데모 계정을 사용합니다.
      </p>
      {users.map((u) => (
        <button
          key={u.id}
          type="button"
          className="btn btn--block btn--outline"
          onClick={async () => {
            await loginAsDev(u.token);
            toast.success(`${u.name}(으)로 로그인했어요.`);
            navigate(redirectTo, { replace: true });
          }}
        >
          {u.name} {u.userType === "admin" && <span className="badge">관리자</span>}
        </button>
      ))}
    </section>
  );
}
