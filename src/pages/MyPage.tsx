import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import CourseGrid from "../components/CourseGrid";
import Loading from "../components/Loading";
import ShareButton from "../components/ShareButton";
import { useAuth } from "../contexts/AuthContext";
import { authConfigured } from "../config/supabase";
import { authService } from "../services/authApi";
import { collectionsApi, coursesApi, errorMessage, reviewsApi, usersApi } from "../services/api";
import { date } from "../lib/format";

const TABS = [
  { key: "courses", label: "올린 코스" },
  { key: "saved", label: "저장한 코스" },
  { key: "collections", label: "컬렉션" },
  { key: "reviews", label: "내 후기" },
  { key: "profile", label: "내 정보" },
] as const;
type Tab = (typeof TABS)[number]["key"];

export default function MyPage() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = (params.get("tab") ?? "courses") as Tab;
  if (!user) return null;
  return (
    <div className="page">
      <header className="profile-head">
        <span className="avatar avatar--large">{user.avatar ? <img src={user.avatar} alt="" /> : user.name.slice(0, 1)}</span>
        <div>
          <h1>{user.name}</h1>
          <p className="muted">{user.bio || "소개를 추가해 보세요."}</p>
          <Link to={`/runners/${user.id}`} className="small">공개 프로필 보기</Link>
        </div>
      </header>
      <nav className="tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} className={tab === t.key ? "is-on" : ""} onClick={() => setParams({ tab: t.key }, { replace: true })}>
            {t.label}
          </button>
        ))}
      </nav>
      {tab === "courses" && <MyCourses />}
      {tab === "saved" && <SavedCourses />}
      {tab === "collections" && <MyCollections />}
      {tab === "reviews" && <MyReviews />}
      {tab === "profile" && <ProfileForm />}
    </div>
  );
}

function MyCourses() {
  const { data, isPending } = useQuery({ queryKey: ["courses", "mine"], queryFn: coursesApi.mine });
  if (isPending) return <Loading />;
  return (
    <>
      <div className="row end"><Link to="/upload" className="btn btn--primary btn--small">새 코스 올리기</Link></div>
      <CourseGrid courses={data ?? []} empty="아직 올린 코스가 없어요. 단골 코스를 남겨 보세요!" />
    </>
  );
}

function SavedCourses() {
  const { data, isPending } = useQuery({ queryKey: ["saved-courses"], queryFn: coursesApi.saved });
  if (isPending) return <Loading />;
  return <CourseGrid courses={data ?? []} empty="저장한 코스가 없어요. 마음에 드는 코스를 저장해 보세요." />;
}

function MyCollections() {
  const client = useQueryClient();
  const { data = [], isPending } = useQuery({ queryKey: ["collections"], queryFn: collectionsApi.mine });
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const create = useMutation({
    mutationFn: () => collectionsApi.create({ name, description, isPublic: true }),
    onSuccess: () => {
      setName("");
      setDescription("");
      client.invalidateQueries({ queryKey: ["collections"] });
      toast.success("컬렉션을 만들었어요. 코스 상세에서 담아 보세요.");
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const update = useMutation({
    mutationFn: ({ id, isPublic }: { id: number; isPublic: boolean }) => collectionsApi.update(id, { isPublic }),
    onSuccess: () => client.invalidateQueries({ queryKey: ["collections"] }),
    onError: (e) => toast.error(errorMessage(e)),
  });
  const remove = useMutation({
    mutationFn: (id: number) => collectionsApi.remove(id),
    onSuccess: () => client.invalidateQueries({ queryKey: ["collections"] }),
    onError: (e) => toast.error(errorMessage(e)),
  });
  if (isPending) return <Loading />;
  return (
    <>
      <form className="card stack" onSubmit={(e) => { e.preventDefault(); if (name.trim()) create.mutate(); }}>
        <strong>새 컬렉션</strong>
        <p className="small muted">크루 정기런 코스나 여행지 코스를 모아 링크 하나로 공유하세요.</p>
        <input className="input" placeholder="이름 (예: 수요 정기런)" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
        <input className="input" placeholder="설명 (예: 매주 수요일 8시 망원 집결)" maxLength={300} value={description} onChange={(e) => setDescription(e.target.value)} />
        <div className="row end"><button className="btn btn--primary" disabled={!name.trim() || create.isPending}>만들기</button></div>
      </form>
      <ul className="collection-list">
        {data.map((c) => (
          <li key={c.id} className="card">
            <div className="grow">
              <Link to={`/collections/${c.id}`}><strong>{c.name}</strong></Link>
              <p className="small muted">{c.courseIds.length}개 코스 · {c.isPublic ? "링크 공개" : "나만 보기"}{c.description && ` · ${c.description}`}</p>
            </div>
            <label className="switch small">
              <input type="checkbox" checked={c.isPublic} onChange={() => update.mutate({ id: c.id, isPublic: !c.isPublic })} /> 공개
            </label>
            {c.isPublic && <ShareButton label="공유" target={{ title: `[코스핀] ${c.name}`, description: c.description || `${c.ownerName}님의 러닝 코스 모음 ${c.courseIds.length}개`, path: `/collections/${c.id}` }} />}
            <button type="button" className="btn btn--danger btn--small" onClick={() => confirm(`'${c.name}' 컬렉션을 삭제할까요?`) && remove.mutate(c.id)}>삭제</button>
          </li>
        ))}
        {!data.length && <li className="muted small">아직 컬렉션이 없어요.</li>}
      </ul>
    </>
  );
}

function MyReviews() {
  const { data = [], isPending } = useQuery({ queryKey: ["my-reviews"], queryFn: reviewsApi.mine });
  if (isPending) return <Loading />;
  return (
    <ul className="reviews">
      {data.map((r) => (
        <li key={r.id} className="review">
          <div className="review__head">
            <Link to={`/courses/${r.courseId}`}>코스 #{r.courseId}</Link>
            <span>{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</span>
            <span className="muted small">{r.ranAt ?? date(r.createdAt)}</span>
          </div>
          {r.body && <p>{r.body}</p>}
        </li>
      ))}
      {!data.length && <li className="muted small">아직 남긴 후기가 없어요.</li>}
    </ul>
  );
}

function ProfileForm() {
  const { user, refresh, logout } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState(user!.name);
  const [bio, setBio] = useState(user!.bio);
  const [avatar, setAvatar] = useState(user!.avatar);
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const save = useMutation({
    mutationFn: () => usersApi.updateProfile({ name, bio, avatar }),
    onSuccess: async () => {
      await refresh();
      toast.success("내 정보를 저장했어요.");
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const changePassword = async () => {
    try {
      await authService.changePassword(current, password);
      setCurrent("");
      setPassword("");
      toast.success("비밀번호를 바꿨어요.");
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };
  const deactivate = async () => {
    if (!confirm("계정을 비활성화할까요? 다시 로그인할 수 없게 됩니다.")) return;
    try {
      await usersApi.deactivate();
      await logout();
      toast.success("계정을 비활성화했어요.");
      navigate("/");
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };
  return (
    <div className="stack narrow">
      <form className="card stack" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <label className="field"><span>러너 이름</span><input className="input" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} /></label>
        <label className="field"><span>소개</span><textarea className="input" rows={2} value={bio} maxLength={300} placeholder="예: 망원 러닝크루 운영 · 매주 수요일 정기런" onChange={(e) => setBio(e.target.value)} /></label>
        <label className="field"><span>프로필 사진 주소</span><input className="input" type="url" value={avatar} placeholder="https://…" onChange={(e) => setAvatar(e.target.value)} /></label>
        <p className="small muted">이메일: {user!.email || "(없음)"} · 로그인 방식: {user!.provider} · 역할: {user!.userType === "admin" ? "관리자" : "러너"}</p>
        <div className="row end"><button className="btn btn--primary" disabled={save.isPending || !name.trim()}>저장</button></div>
      </form>
      {authConfigured && user!.provider === "email" && (
        <form className="card stack" onSubmit={(e) => { e.preventDefault(); changePassword(); }}>
          <strong>비밀번호 변경</strong>
          <input className="input" type="password" autoComplete="current-password" placeholder="현재 비밀번호" value={current} onChange={(e) => setCurrent(e.target.value)} />
          <input className="input" type="password" autoComplete="new-password" placeholder="새 비밀번호 (8자 이상)" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
          <div className="row end"><button className="btn btn--outline" disabled={!current || password.length < 8}>변경</button></div>
        </form>
      )}
      <div className="card danger-zone">
        <strong>계정 비활성화</strong>
        <p className="small muted">올린 코스는 남고, 다시 로그인할 수 없게 됩니다.</p>
        <button type="button" className="btn btn--danger btn--small" onClick={deactivate}>계정 비활성화</button>
      </div>
    </div>
  );
}
