import { toast } from "react-toastify";
import { FaShareAlt } from "react-icons/fa";
import { shareLink, type ShareTarget } from "../lib/share";

export default function ShareButton({ target, label = "공유" }: { target: ShareTarget; label?: string }) {
  const onClick = async () => {
    try {
      const how = await shareLink(target);
      if (how === "copied") toast.success("링크를 복사했어요. 크루 단톡방에 붙여넣어 보세요!");
    } catch {
      toast.error("공유하지 못했어요.");
    }
  };
  return (
    <button type="button" className="btn btn--outline" onClick={onClick}>
      <FaShareAlt aria-hidden /> {label}
    </button>
  );
}
