import { requireSupabase, supabase } from "../config/supabase";
import { siteUrl } from "../config/env";

/** 가입·로그인·로그아웃·비밀번호 변경은 브라우저의 Supabase Auth SDK가 담당합니다. */
export const authService = {
  register: async ({ email, password, name }: { email: string; password: string; name: string }) => {
    const { data, error } = await requireSupabase().auth.signUp({
      email: email.trim(),
      password,
      options: { data: { name: name.trim() }, emailRedirectTo: `${siteUrl}/auth/callback` },
    });
    if (error) throw error;
    return data;
  },
  login: async ({ email, password }: { email: string; password: string }) => {
    // 비밀번호의 해시·솔트 처리와 저장값 대조는 Supabase Auth가 담당합니다.
    const { data, error } = await requireSupabase().auth.signInWithPassword({ email: email.trim(), password });
    if (error) throw error;
    return data;
  },
  logout: async () => {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) throw error;
  },
  changePassword: async (currentPassword: string, password: string) => {
    const { error } = await requireSupabase().auth.updateUser({ current_password: currentPassword, password } as never);
    if (error) throw error;
  },
  socialLogin: async (provider: string) => {
    if (!["google", "custom:naver", "kakao"].includes(provider)) throw new Error("지원하지 않는 로그인 방식입니다.");
    const { error } = await requireSupabase().auth.signInWithOAuth({
      provider: provider as never,
      // 카카오는 이메일을 선택 동의로 받으므로 닉네임·프로필 사진만으로도 가입할 수 있게 합니다.
      options: { redirectTo: `${siteUrl}/auth/callback`, ...(provider === "kakao" ? { scopes: "profile_nickname profile_image" } : {}) },
    });
    if (error) throw error;
  },
};

/** 공급자 오류 설명에는 토큰·식별자가 섞일 수 있으므로 그대로 화면에 옮기지 않습니다. */
export function oauthCallbackError(search = "", hash = ""): string | null {
  for (const value of [search.replace(/^\?/, ""), hash.replace(/^#/, "")]) {
    const params = new URLSearchParams(value);
    const errors = [params.get("error"), params.get("error_code")];
    if (!errors.some(Boolean) && !params.has("error_description")) continue;
    if (errors.some((e) => e === "access_denied" || e === "user_cancelled")) return "로그인이 취소되었습니다. 다시 시도하세요.";
    return "소셜 로그인을 완료하지 못했습니다. 다시 시도하세요.";
  }
  return null;
}

/** 현재 URL에 발급된 일회용 코드의 교환 결과만 로그인 성공으로 인정합니다. */
export async function completeAuthCallback(url: URL): Promise<string> {
  const providerError = oauthCallbackError(url.search, url.hash);
  if (providerError) return `/login?error=${encodeURIComponent(providerError)}`;
  const code = url.searchParams.get("code");
  if (code && supabase) {
    try {
      const { data, error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error && data.session) return "/me";
    } catch {
      // 네트워크나 SDK 오류의 원문에도 자격증명이 포함될 수 있습니다.
    }
  }
  return `/login?error=${encodeURIComponent("인증을 완료하지 못했습니다. 다시 로그인하세요.")}`;
}
