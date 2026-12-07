import { useMemo } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import CourseGrid from "../components/CourseGrid";
import Loading from "../components/Loading";
import MapView from "../components/MapView";
import ShareButton from "../components/ShareButton";
import { collectionsApi, errorMessage, usersApi } from "../services/api";
import { bounds } from "../lib/geo";
import { date, km } from "../lib/format";

/** 컬렉션 공유 페이지 — 크루 공지 링크로 사용합니다. */
export function CollectionPage() {
  const { id } = useParams();
  const { data, isPending, isError, error } = useQuery({ queryKey: ["collection", id], queryFn: () => collectionsApi.get(id!), retry: false });
  const routes = useMemo(
    () => (data?.courses ?? []).map((c, i) => ({ id: c.id, path: c.preview.map(([a, b]) => [a, b] as [number, number]), color: ["#1769e0", "#12b3a8", "#ff6b00", "#7c3aed", "#dc2626"][i % 5] })),
    [data],
  );
  const fit = useMemo(() => bounds((data?.courses ?? []).flatMap((c) => c.preview)), [data]);
  if (isPending) return <Loading />;
  if (isError || !data) return <div className="page narrow center"><h1>컬렉션을 찾을 수 없어요</h1><p className="muted">{errorMessage(error)}</p></div>;
  const total = data.courses.reduce((s, c) => s + c.distanceM, 0);
  return (
    <div className="page">
      <header className="section__head">
        <div>
          <p className="muted small">{data.ownerName}님의 컬렉션 · {data.courses.length}개 코스 · 합계 {km(total)}</p>
          <h1>{data.name}</h1>
          {data.description && <p>{data.description}</p>}
        </div>
        {data.isPublic && <ShareButton target={{ title: `[코스핀] ${data.name}`, description: data.description || `${data.ownerName}님의 러닝 코스 모음`, path: `/collections/${data.id}` }} />}
      </header>
      {data.courses.length > 0 && <MapView routes={routes} fit={fit} className="map--short" label="컬렉션 코스 지도" />}
      <CourseGrid courses={data.courses} empty="아직 담긴 코스가 없어요." />
      {data.isOwner && <p className="small muted">코스 상세의 ‘컬렉션’ 버튼으로 코스를 담거나 뺄 수 있어요.</p>}
    </div>
  );
}

/** 러너 공개 프로필 */
export function RunnerPage() {
  const { id } = useParams();
  const { data, isPending, isError, error } = useQuery({ queryKey: ["runner", id], queryFn: () => usersApi.publicProfile(id!), retry: false });
  if (isPending) return <Loading />;
  if (isError || !data) return <div className="page narrow center"><h1>러너를 찾을 수 없어요</h1><p className="muted">{errorMessage(error)}</p></div>;
  return (
    <div className="page">
      <header className="profile-head">
        <span className="avatar avatar--large">{data.user.avatar ? <img src={data.user.avatar} alt="" /> : data.user.name.slice(0, 1)}</span>
        <div>
          <h1>{data.user.name}</h1>
          {data.user.bio && <p>{data.user.bio}</p>}
          <p className="small muted">{date(data.user.createdAt)} 가입 · 코스 {data.courses.length}개</p>
        </div>
      </header>
      <CourseGrid courses={data.courses} empty="아직 공개한 코스가 없어요." />
    </div>
  );
}

export function NotFound() {
  return (
    <div className="page narrow center">
      <h1>길을 잃었어요 🏃</h1>
      <p className="muted">요청한 페이지를 찾을 수 없습니다.</p>
      <Link to="/" className="btn btn--primary">코스 찾으러 가기</Link>
    </div>
  );
}

/** 개인정보처리방침 — Google OAuth 앱 게시와 소셜 로그인 동의 화면에서 링크합니다. */
export function PrivacyPage() {
  return (
    <article className="page narrow privacy">
      <h1>개인정보처리방침</h1>
      <p className="muted small">시행일 2026년 12월 7일 · 코스핀은 실전웹서비스개발 수업의 기말 프로젝트로 운영되는 비영리 서비스입니다.</p>

      <h2>1. 수집하는 정보</h2>
      <ul>
        <li><strong>계정</strong>: 이메일, 이름(러너 닉네임), 프로필 사진, 한 줄 소개, 가입 방법(이메일·카카오·Google·네이버)</li>
        <li><strong>소셜 로그인</strong>: 공급자가 동의를 받아 넘겨주는 정보만 받습니다 — 카카오(닉네임·프로필 사진·이메일), Google(이름·이메일·프로필 사진), 네이버(회원 식별값)</li>
        <li><strong>직접 올린 내용</strong>: 코스 경로(GPX 또는 직접 그린 선), 사진과 사진 핀 위치, 후기, 저장·컬렉션, 신고 내용</li>
      </ul>
      <p>사진의 촬영 위치·시각은 브라우저에서 핀 자리를 정하는 데만 읽고, 업로드 전에 사진을 다시 저장하면서 위치 등 메타데이터를 지웁니다. 비밀번호는 코스핀 서버에 저장하지 않고 인증 서비스(Supabase Auth)가 관리합니다.</p>

      <h2>2. 이용 목적</h2>
      <p>로그인과 본인 확인, 코스·후기 작성자 표시, 저장한 코스와 컬렉션 제공, 신고 처리와 서비스 운영에만 씁니다. 광고나 마케팅에 쓰지 않고 판매하지 않습니다.</p>

      <h2>3. 공개되는 정보</h2>
      <p>공개한 코스·사진·후기와 함께 이름과 프로필 사진, 한 줄 소개가 다른 사용자에게 보입니다. 이메일은 공개하지 않습니다. 컬렉션은 비공개로 둘 수 있습니다.</p>

      <h2>4. 처리를 맡기는 곳</h2>
      <ul>
        <li>Supabase — 회원 인증, 데이터베이스, 사진 저장</li>
        <li>Render — API 서버 운영 · Vercel — 웹사이트 제공</li>
        <li>카카오 — 지도 표시, 카카오톡 공유, 좌표를 지역명으로 바꾸기</li>
      </ul>

      <h2>5. 보관과 삭제</h2>
      <p>계정을 쓰는 동안 보관합니다. 내 정보에서 계정을 비활성화할 수 있고, 아래 연락처로 요청하면 계정과 올린 내용을 삭제합니다. 수업이 끝나 서비스를 닫으면 데이터를 모두 삭제합니다.</p>

      <h2>6. 문의</h2>
      <p>개인정보 관련 문의·삭제 요청: <a href="mailto:qorthd998@gmail.com">qorthd998@gmail.com</a></p>

      <p><Link to="/">← 코스 찾으러 가기</Link></p>
    </article>
  );
}
