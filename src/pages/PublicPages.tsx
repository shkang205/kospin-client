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
