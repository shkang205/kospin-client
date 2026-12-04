import { useState } from "react";
import { toast } from "react-toastify";
import Modal from "./Modal";
import { coursesApi, errorMessage } from "../services/api";

const REASONS = ["경로가 실제와 달라요", "통행할 수 없는 길(사유지·공사)이 있어요", "부적절한 사진이 있어요", "중복 코스예요"];

export default function ReportDialog({ courseId, open, onClose }: { courseId: number; open: boolean; onClose: () => void }) {
  const [reason, setReason] = useState(REASONS[0]);
  const [detail, setDetail] = useState("");
  const [sending, setSending] = useState(false);
  const submit = async () => {
    setSending(true);
    try {
      await coursesApi.report(courseId, detail.trim() ? `${reason} — ${detail.trim()}` : reason);
      toast.success("신고가 접수됐어요. 관리자가 확인할게요.");
      onClose();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSending(false);
    }
  };
  return (
    <Modal title="코스 신고" open={open} onClose={onClose}>
      <fieldset className="radio-list">
        <legend className="sr-only">신고 사유</legend>
        {REASONS.map((r) => (
          <label key={r}><input type="radio" name="reason" checked={reason === r} onChange={() => setReason(r)} /> {r}</label>
        ))}
      </fieldset>
      <textarea className="input" rows={3} maxLength={400} placeholder="자세한 내용 (선택)" value={detail} onChange={(e) => setDetail(e.target.value)} />
      <div className="row end">
        <button type="button" className="btn btn--ghost" onClick={onClose}>취소</button>
        <button type="button" className="btn btn--danger" disabled={sending} onClick={submit}>신고하기</button>
      </div>
    </Modal>
  );
}
