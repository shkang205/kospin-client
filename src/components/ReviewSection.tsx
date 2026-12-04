import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { FaStar } from "react-icons/fa";
import { coursesApi, errorMessage, reviewsApi } from "../services/api";
import { useAuth } from "../contexts/AuthContext";
import { date } from "../lib/format";

function Stars({ value, onChange }: { value: number; onChange?: (n: number) => void }) {
  return (
    <span className="stars" role={onChange ? "radiogroup" : "img"} aria-label={`별점 ${value}점`}>
      {[1, 2, 3, 4, 5].map((n) =>
        onChange ? (
          <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n}점`} className={n <= value ? "on" : ""} onClick={() => onChange(n)}>
            <FaStar />
          </button>
        ) : (
          <FaStar key={n} className={n <= value ? "on" : ""} aria-hidden />
        ),
      )}
    </span>
  );
}

/** 뛰고 남기는 후기 — 한 사람당 하나, 다시 쓰면 수정됩니다. */
export default function ReviewSection({ courseId }: { courseId: number }) {
  const { user } = useAuth();
  const client = useQueryClient();
  const { data: reviews = [] } = useQuery({ queryKey: ["reviews", courseId], queryFn: () => coursesApi.reviews(courseId) });
  const mine = reviews.find((r) => r.authorId === user?.id);
  const [editing, setEditing] = useState(false);
  const [rating, setRating] = useState(5);
  const [body, setBody] = useState("");
  const [ranAt, setRanAt] = useState(new Date().toISOString().slice(0, 10));
  const refresh = () => {
    client.invalidateQueries({ queryKey: ["reviews", courseId] });
    client.invalidateQueries({ queryKey: ["course", courseId] });
    client.invalidateQueries({ queryKey: ["courses"] });
  };
  const save = useMutation({
    mutationFn: () => coursesApi.writeReview(courseId, { rating, body, ranAt: ranAt || null }),
    onSuccess: () => {
      toast.success("후기를 남겼어요. 고마워요!");
      setEditing(false);
      refresh();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const remove = useMutation({
    mutationFn: (id: number) => reviewsApi.remove(id),
    onSuccess: () => {
      toast.success("후기를 삭제했어요.");
      refresh();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const startEdit = () => {
    setRating(mine?.rating ?? 5);
    setBody(mine?.body ?? "");
    setRanAt(mine?.ranAt ?? new Date().toISOString().slice(0, 10));
    setEditing(true);
  };

  return (
    <section className="section" aria-labelledby="reviews-title">
      <div className="section__head">
        <h2 id="reviews-title">뛰고 남긴 후기 <span className="muted">{reviews.length}</span></h2>
        {user && !editing && <button type="button" className="btn btn--outline btn--small" onClick={startEdit}>{mine ? "내 후기 수정" : "후기 쓰기"}</button>}
        {!user && <Link to="/login" className="btn btn--ghost btn--small">로그인하고 후기 쓰기</Link>}
      </div>
      {editing && (
        <form className="card review-form" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
          <Stars value={rating} onChange={setRating} />
          <label className="field">
            <span>뛴 날짜</span>
            <input className="input" type="date" value={ranAt} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setRanAt(e.target.value)} />
          </label>
          <label className="field">
            <span>한 줄 후기</span>
            <textarea className="input" rows={3} maxLength={1000} value={body} placeholder="노면·신호등·조명·붐비는 시간 등 다른 러너에게 도움이 되는 정보를 남겨 주세요." onChange={(e) => setBody(e.target.value)} />
          </label>
          <div className="row end">
            <button type="button" className="btn btn--ghost" onClick={() => setEditing(false)}>취소</button>
            <button className="btn btn--primary" disabled={save.isPending}>저장</button>
          </div>
        </form>
      )}
      <ul className="reviews">
        {reviews.map((r) => (
          <li key={r.id} className="review">
            <div className="review__head">
              <Link to={`/runners/${r.authorId}`} className="review__author">{r.authorName}</Link>
              <Stars value={r.rating} />
              <span className="muted small">{r.ranAt ? `${r.ranAt} 뛰었어요` : date(r.createdAt)}</span>
              {(r.authorId === user?.id || user?.userType === "admin") && (
                <button type="button" className="link small" onClick={() => confirm("후기를 삭제할까요?") && remove.mutate(r.id)}>삭제</button>
              )}
            </div>
            {r.body && <p>{r.body}</p>}
          </li>
        ))}
        {!reviews.length && <li className="muted small">아직 후기가 없어요. 첫 후기를 남겨 주세요!</li>}
      </ul>
    </section>
  );
}
