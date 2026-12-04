import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { toast } from "react-toastify";
import { FaEye, FaEyeSlash } from "react-icons/fa";
import { useAuth } from "../contexts/AuthContext";
import { authConfigured } from "../config/supabase";
import { DevLoginButtons, SocialLoginButtons } from "../components/SocialLoginButtons";
import { completeAuthCallback } from "../services/authApi";
import { errorMessage, usersApi } from "../services/api";

const EMAIL = /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i;

export function LoginPage() {
  const [show, setShow] = useState(false);
  const [params] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { login, isAuthenticated, authError } = useAuth();
  const from = (location.state as { from?: string } | null)?.from ?? "/me";
  const urlError = params.get("error");
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<{ email: string; password: string }>();

  useEffect(() => {
    if (isAuthenticated && !urlError) navigate(from, { replace: true });
  }, [isAuthenticated, urlError, from, navigate]);

  const onSubmit = handleSubmit(async (values) => {
    const result = await login(values);
    if (result.success) {
      toast.success(result.message);
      navigate(from, { replace: true });
    } else toast.error(result.message);
  });

  return (
    <div className="auth-card">
      <h1>로그인</h1>
      {authError && <p className="notice notice--error">{authError}</p>}
      {urlError && <p className="notice notice--error">{urlError}</p>}
      {authConfigured ? (
        <form onSubmit={onSubmit} noValidate>
          <label className="field">
            <span>이메일</span>
            <input className="input" type="email" autoComplete="email" placeholder="runner@example.com" aria-invalid={Boolean(errors.email)}
              {...register("email", { required: "이메일을 입력해 주세요.", pattern: { value: EMAIL, message: "올바른 이메일 형식이 아니에요." } })} />
            {errors.email && <span className="field__error">{errors.email.message}</span>}
          </label>
          <label className="field">
            <span>비밀번호</span>
            <span className="input-wrap">
              <input className="input" type={show ? "text" : "password"} autoComplete="current-password" aria-invalid={Boolean(errors.password)}
                {...register("password", { required: "비밀번호를 입력해 주세요.", minLength: { value: 6, message: "비밀번호는 6자 이상이에요." } })} />
              <button type="button" className="icon-btn" aria-label={show ? "비밀번호 숨기기" : "비밀번호 보기"} onClick={() => setShow(!show)}>{show ? <FaEyeSlash /> : <FaEye />}</button>
            </span>
            {errors.password && <span className="field__error">{errors.password.message}</span>}
          </label>
          <button className="btn btn--primary btn--block" disabled={isSubmitting}>{isSubmitting ? "로그인 중…" : "로그인"}</button>
        </form>
      ) : null}
      <SocialLoginButtons />
      <DevLoginButtons redirectTo={from} />
      {authConfigured && <p className="center small">아직 계정이 없나요? <Link to="/register">회원가입</Link></p>}
    </div>
  );
}

export function RegisterPage() {
  const navigate = useNavigate();
  const { register: signUp, isAuthenticated } = useAuth();
  const { register, handleSubmit, watch, formState: { errors, isSubmitting } } = useForm<{ name: string; email: string; password: string; confirm: string }>();
  useEffect(() => {
    if (isAuthenticated) navigate("/me", { replace: true });
  }, [isAuthenticated, navigate]);
  if (!authConfigured)
    return (
      <div className="auth-card">
        <h1>회원가입</h1>
        <p className="notice">Supabase가 설정되지 않은 개발 모드에서는 데모 계정으로 로그인해 주세요.</p>
        <Link to="/login" className="btn btn--primary btn--block">데모 로그인으로</Link>
      </div>
    );
  const onSubmit = handleSubmit(async ({ name, email, password }) => {
    const result = await signUp({ name, email, password });
    if (!result.success) return toast.error(result.message);
    toast.success(result.message);
    navigate(result.needsConfirmation ? "/login" : "/me", { replace: true });
  });
  return (
    <div className="auth-card">
      <h1>회원가입</h1>
      <form onSubmit={onSubmit} noValidate>
        <label className="field">
          <span>러너 이름</span>
          <input className="input" autoComplete="nickname" {...register("name", { required: "이름을 입력해 주세요.", maxLength: { value: 80, message: "80자 이하로 입력해 주세요." } })} />
          {errors.name && <span className="field__error">{errors.name.message}</span>}
        </label>
        <label className="field">
          <span>이메일</span>
          <input className="input" type="email" autoComplete="email" {...register("email", { required: "이메일을 입력해 주세요.", pattern: { value: EMAIL, message: "올바른 이메일 형식이 아니에요." } })} />
          {errors.email && <span className="field__error">{errors.email.message}</span>}
        </label>
        <label className="field">
          <span>비밀번호</span>
          <input className="input" type="password" autoComplete="new-password" {...register("password", { required: "비밀번호를 입력해 주세요.", minLength: { value: 8, message: "비밀번호는 8자 이상으로 정해 주세요." } })} />
          {errors.password && <span className="field__error">{errors.password.message}</span>}
        </label>
        <label className="field">
          <span>비밀번호 확인</span>
          <input className="input" type="password" autoComplete="new-password" {...register("confirm", { validate: (v) => v === watch("password") || "비밀번호가 일치하지 않아요." })} />
          {errors.confirm && <span className="field__error">{errors.confirm.message}</span>}
        </label>
        <button className="btn btn--primary btn--block" disabled={isSubmitting}>{isSubmitting ? "가입 중…" : "가입하기"}</button>
      </form>
      <SocialLoginButtons />
      <p className="center small">이미 계정이 있나요? <Link to="/login">로그인</Link></p>
    </div>
  );
}

/** OAuth·이메일 확인 콜백 — 일회용 코드는 한 번만 교환합니다(StrictMode 재실행 대비). */
export function AuthCallbackPage() {
  const navigate = useNavigate();
  const exchange = useRef<Promise<string> | null>(null);
  useEffect(() => {
    exchange.current ??= completeAuthCallback(new URL(window.location.href));
    let active = true;
    exchange.current.then((route) => active && navigate(route, { replace: true }));
    return () => {
      active = false;
    };
  }, [navigate]);
  return <p role="status" className="loading">로그인 확인 중…</p>;
}

const PROVIDER_LABEL: Record<string, string> = { kakao: "카카오", google: "Google", "custom:naver": "네이버", email: "이메일" };
const DEFAULT_NAME = "러너";

/** 첫 로그인 프로필 설정 — 소셜 로그인은 공급자마다 주는 정보가 달라서(네이버는 이름 없음) 러너 닉네임을 직접 정합니다. */
export function WelcomePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, refresh } = useAuth();
  const from = (location.state as { from?: string } | null)?.from ?? "/me";
  const suggested = user && user.name !== DEFAULT_NAME ? user.name : "";
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<{ name: string; bio: string }>({
    defaultValues: { name: suggested, bio: user?.bio ?? "" },
  });
  if (user && user.onboarded !== false) return <Navigate to={from} replace />;
  const onSubmit = handleSubmit(async ({ name, bio }) => {
    try {
      await usersApi.completeOnboarding({ name: name.trim(), bio: bio.trim() });
      await refresh();
      toast.success(`반가워요, ${name.trim()}님!`);
      navigate(from === "/welcome" ? "/me" : from, { replace: true });
    } catch (error) {
      toast.error(errorMessage(error));
    }
  });
  const via = user ? PROVIDER_LABEL[user.provider] ?? user.provider : "";
  return (
    <div className="auth-card">
      {user?.avatar && <img className="welcome__avatar" src={user.avatar} alt="" referrerPolicy="no-referrer" />}
      <h1>러너 프로필 설정</h1>
      <p className="center muted small">
        {via ? `${via} 계정으로 처음 오셨네요. ` : ""}코스와 후기에 표시될 이름을 정해 주세요.
      </p>
      <form onSubmit={onSubmit} noValidate>
        <label className="field">
          <span>러너 닉네임</span>
          <input
            className="input"
            autoComplete="nickname"
            autoFocus
            placeholder="예: 한강 새벽러너"
            {...register("name", {
              validate: (v) => v.trim().length > 0 || "닉네임을 입력해 주세요.",
              maxLength: { value: 80, message: "80자 이하로 입력해 주세요." },
            })}
          />
          {errors.name && <span className="field__error">{errors.name.message}</span>}
        </label>
        <label className="field">
          <span>한 줄 소개 <span className="muted">(선택)</span></span>
          <textarea className="input" rows={2} placeholder="예: 주 3회 5K, 하프 준비 중" {...register("bio", { maxLength: { value: 300, message: "300자 이하로 입력해 주세요." } })} />
          {errors.bio && <span className="field__error">{errors.bio.message}</span>}
        </label>
        <button className="btn btn--primary btn--block" disabled={isSubmitting}>{isSubmitting ? "저장 중…" : "시작하기"}</button>
      </form>
      <p className="center small muted">닉네임과 소개는 내 페이지 → 내 정보에서 언제든 바꿀 수 있어요.</p>
    </div>
  );
}
