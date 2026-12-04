import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import Modal from "./Modal";
import { collectionsApi, errorMessage } from "../services/api";

/** 코스를 내 컬렉션에 담거나 빼는 모달 — 새 컬렉션도 여기서 만듭니다. */
export default function CollectionPicker({ courseId, open, onClose }: { courseId: number; open: boolean; onClose: () => void }) {
  const client = useQueryClient();
  const [name, setName] = useState("");
  const { data: collections = [], isPending } = useQuery({ queryKey: ["collections"], queryFn: collectionsApi.mine, enabled: open });
  const toggle = useMutation({
    mutationFn: ({ id, included }: { id: number; included: boolean }) => collectionsApi.setItem(id, courseId, included),
    onSuccess: () => client.invalidateQueries({ queryKey: ["collections"] }),
    onError: (e) => toast.error(errorMessage(e)),
  });
  const create = useMutation({
    mutationFn: async () => {
      const c = await collectionsApi.create({ name, description: "", isPublic: true });
      await collectionsApi.setItem(c.id, courseId, true);
    },
    onSuccess: () => {
      setName("");
      client.invalidateQueries({ queryKey: ["collections"] });
      toast.success("새 컬렉션에 담았어요.");
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <Modal title="컬렉션에 담기" open={open} onClose={onClose}>
      {isPending ? (
        <p className="muted">불러오는 중…</p>
      ) : (
        <ul className="check-list">
          {collections.map((c) => {
            const included = c.courseIds.includes(courseId);
            return (
              <li key={c.id}>
                <label>
                  <input type="checkbox" checked={included} disabled={toggle.isPending} onChange={() => toggle.mutate({ id: c.id, included: !included })} />
                  <span>{c.name}</span>
                  <span className="muted small">{c.courseIds.length}개 · {c.isPublic ? "공개" : "비공개"}</span>
                </label>
              </li>
            );
          })}
          {!collections.length && <li className="muted small">아직 컬렉션이 없어요. 아래에서 만들어 보세요.</li>}
        </ul>
      )}
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) create.mutate();
        }}
      >
        <input className="input" placeholder="새 컬렉션 이름 (예: 수요 정기런)" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
        <button className="btn btn--primary" disabled={!name.trim() || create.isPending}>만들기</button>
      </form>
    </Modal>
  );
}
