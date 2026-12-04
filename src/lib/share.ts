import { loadKakaoShare } from "./kakao";
import { siteUrl } from "../config/env";

export interface ShareTarget {
  title: string;
  description: string;
  path: string;
  imageUrl?: string;
}

const FALLBACK_IMAGE = `${siteUrl}/og.png`;

/** 카카오톡 공유 → (없으면) 기기 공유 시트 → 링크 복사 순서로 시도합니다. */
export async function shareLink(target: ShareTarget): Promise<"kakao" | "native" | "copied"> {
  const url = `${siteUrl}${target.path}`;
  const Kakao = await loadKakaoShare();
  if (Kakao) {
    Kakao.Share.sendDefault({
      objectType: "feed",
      content: {
        title: target.title,
        description: target.description,
        imageUrl: target.imageUrl || FALLBACK_IMAGE,
        link: { mobileWebUrl: url, webUrl: url },
      },
      buttons: [{ title: "코스 보기", link: { mobileWebUrl: url, webUrl: url } }],
    });
    return "kakao";
  }
  if (navigator.share) {
    try {
      await navigator.share({ title: target.title, text: target.description, url });
      return "native";
    } catch {
      // 사용자가 공유 시트를 닫으면 링크 복사로 넘어갑니다.
    }
  }
  await navigator.clipboard.writeText(url);
  return "copied";
}
