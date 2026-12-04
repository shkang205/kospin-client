import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import Loading from "../components/Loading";
import { useAuth } from "../contexts/AuthContext";
import { coursesApi, errorMessage, reportsApi, usersApi } from "../services/api";
import { date, km } from "../lib/format";

const STATUS_LABEL = { pending: "대기", resolved: "숨김 처리", dismissed: "기각" } as const;

export default function AdminPage() {
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") ?? "reports";
  return (
    <div className="page">
      <h1>관리</h1>
      <nav className="tabs" role="tablist">
        {[["reports", "신고"], ["courses", "코스"], ["users", "사용자"]].map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} className={tab === key ? "is-on" : ""} onClick={() => setParams({ tab: key }, { replace: true })}>{label}</button>
        ))}
      </nav>
      {tab === "reports" && <Reports />}
      {tab === "courses" && <Courses />}
      {tab === "users" && <Users />}
    </div>
  );
}

function Reports() {
  const client = useQueryClient();
  const [status, setStatus] = useState("pending");
  const { data = [], isPending } = useQuery({ queryKey: ["reports", status], queryFn: () => reportsApi.list(status || undefined) });
  const done = () => {
    client.invalidateQueries({ queryKey: ["reports"] });
    client.invalidateQueries({ queryKey: ["courses"] });
  };
  const resolve = useMutation({
    mutationFn: ({ id, action }: { id: number; action: "hide" | "dismiss" }) => reportsApi.resolve(id, action),
    onSuccess: (r) => {
      toast.success(r.status === "resolved" ? "코스를 숨기고 같은 코스의 신고를 함께 처리했어요." : "신고를 기각했어요.");
      done();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const remove = useMutation({ mutationFn: reportsApi.remove, onSuccess: done, onError: (e) => toast.error(errorMessage(e)) });
  return (
    <>
      <select className="input input--small" value={status} aria-label="신고 상태" onChange={(e) => setStatus(e.target.value)}>
        <option value="pending">대기 중</option>
        <option value="resolved">숨김 처리됨</option>
        <option value="dismissed">기각됨</option>
        <option value="">전체</option>
      </select>
      {isPending ? <Loading /> : (
        <table className="table">
          <thead><tr><th>코스</th><th>사유</th><th>신고자</th><th>접수</th><th>상태</th><th /></tr></thead>
          <tbody>
            {data.map((r) => (
              <tr key={r.id}>
                <td><Link to={`/courses/${r.courseId}`}>{r.courseTitle}</Link></td>
                <td>{r.reason}</td>
                <td>{r.reporterName}</td>
                <td>{date(r.createdAt)}</td>
                <td><span className={`badge${r.status === "pending" ? " badge--warn" : ""}`}>{STATUS_LABEL[r.status]}</span></td>
                <td className="row">
                  {r.status === "pending" && (
                    <>
                      <button type="button" className="btn btn--danger btn--small" disabled={resolve.isPending} onClick={() => resolve.mutate({ id: r.id, action: "hide" })}>코스 숨기기</button>
                      <button type="button" className="btn btn--outline btn--small" disabled={resolve.isPending} onClick={() => resolve.mutate({ id: r.id, action: "dismiss" })}>기각</button>
                    </>
                  )}
                  <button type="button" className="link small" onClick={() => confirm("신고 기록을 삭제할까요?") && remove.mutate(r.id)}>삭제</button>
                </td>
              </tr>
            ))}
            {!data.length && <tr><td colSpan={6} className="muted center">신고가 없어요.</td></tr>}
          </tbody>
        </table>
      )}
    </>
  );
}

function Courses() {
  const client = useQueryClient();
  const { data = [], isPending } = useQuery({ queryKey: ["courses", "admin"], queryFn: coursesApi.adminAll });
  const toggle = useMutation({
    mutationFn: ({ id, status }: { id: number; status: "published" | "hidden" }) => coursesApi.setStatus(id, status),
    onSuccess: () => client.invalidateQueries({ queryKey: ["courses"] }),
    onError: (e) => toast.error(errorMessage(e)),
  });
  const remove = useMutation({
    mutationFn: (id: number) => coursesApi.remove(id),
    onSuccess: () => client.invalidateQueries({ queryKey: ["courses"] }),
    onError: (e) => toast.error(errorMessage(e)),
  });
  if (isPending) return <Loading />;
  return (
    <table className="table">
      <thead><tr><th>코스</th><th>거리</th><th>등록자</th><th>저장·후기</th><th>등록일</th><th>상태</th><th /></tr></thead>
      <tbody>
        {data.map((c) => (
          <tr key={c.id}>
            <td><Link to={`/courses/${c.id}`}>{c.title}</Link></td>
            <td>{km(c.distanceM)}</td>
            <td>{c.authorName}</td>
            <td>{c.saveCount} · {c.reviewCount}</td>
            <td>{date(c.createdAt)}</td>
            <td><span className={`badge${c.status === "hidden" ? " badge--danger" : ""}`}>{c.status === "hidden" ? "숨김" : "공개"}</span></td>
            <td className="row">
              <button type="button" className="btn btn--outline btn--small" onClick={() => toggle.mutate({ id: c.id, status: c.status === "hidden" ? "published" : "hidden" })}>{c.status === "hidden" ? "공개" : "숨김"}</button>
              <button type="button" className="btn btn--danger btn--small" onClick={() => confirm(`'${c.title}'을 삭제할까요?`) && remove.mutate(c.id)}>삭제</button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Users() {
  const client = useQueryClient();
  const { user: me } = useAuth();
  const { data, isPending } = useQuery({ queryKey: ["users"], queryFn: usersApi.all });
  const change = useMutation({
    mutationFn: ({ id, userType }: { id: string; userType: "user" | "admin" }) => usersApi.changeType(id, userType),
    onSuccess: () => {
      toast.success("역할을 바꿨어요.");
      client.invalidateQueries({ queryKey: ["users"] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  if (isPending) return <Loading />;
  return (
    <table className="table">
      <thead><tr><th>이름</th><th>이메일</th><th>로그인</th><th>가입</th><th>역할</th></tr></thead>
      <tbody>
        {data?.users.map((u) => (
          <tr key={u.id}>
            <td><Link to={`/runners/${u.id}`}>{u.name}</Link>{u.id === me?.id && " (나)"}</td>
            <td>{u.email}</td>
            <td>{u.provider}</td>
            <td>{date(u.createdAt)}</td>
            <td>
              <select className="input input--small" value={u.userType} aria-label={`${u.name} 역할`} disabled={change.isPending}
                onChange={(e) => change.mutate({ id: u.id, userType: e.target.value as "user" | "admin" })}>
                <option value="user">러너</option>
                <option value="admin">관리자</option>
              </select>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
