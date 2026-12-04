/* eslint-disable react-refresh/only-export-components -- useAuth와 Provider를 함께 제공합니다. */
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../config/supabase";
import { authService } from "../services/authApi";
import { DEV_TOKEN_KEY, errorMessage, usersApi } from "../services/api";
import type { AppUser } from "../types";

interface AuthValue {
  user: AppUser | null;
  loading: boolean;
  authError: string;
  isAuthenticated: boolean;
  isAdmin: boolean;
  login: (c: { email: string; password: string }) => Promise<{ success: boolean; message: string }>;
  register: (c: { email: string; password: string; name: string }) => Promise<{ success: boolean; message: string; needsConfirmation?: boolean }>;
  loginAsDev: (token: string) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<AppUser | null>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("AuthProvider가 필요합니다.");
  return value;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState("");
  const queryClient = useQueryClient();

  /** 브라우저에 세션이 남아 있어도 그 값만으로 사용자를 확정하지 않고 /me로 서버 검증을 거칩니다. */
  const refresh = useCallback(async () => {
    try {
      const { user: me } = await usersApi.me();
      setUser(me);
      setAuthError("");
      return me;
    } catch (error) {
      setUser(null);
      setAuthError(errorMessage(error));
      return null;
    }
  }, []);

  useEffect(() => {
    if (!supabase) {
      // 개발용 데모 로그인 (서버가 메모리 모드일 때)
      if (localStorage.getItem(DEV_TOKEN_KEY)) {
        refresh().then((me) => {
          if (!me) localStorage.removeItem(DEV_TOKEN_KEY);
          setLoading(false);
        });
      } else setLoading(false);
      return;
    }
    let alive = true;
    let generation = 0;
    let previousUserId: string | undefined;
    const apply = async (session: Session | null) => {
      if (!alive) return;
      const ticket = ++generation;
      if (session?.user.id !== previousUserId) {
        queryClient.clear();
        previousUserId = session?.user.id;
      }
      if (!session) {
        setUser(null);
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const { user: me } = await usersApi.me();
        if (alive && ticket === generation) {
          setUser(me);
          setAuthError("");
        }
      } catch (error) {
        if (alive && ticket === generation) {
          setUser(null);
          setAuthError(errorMessage(error));
        }
      } finally {
        if (alive && ticket === generation) setLoading(false);
      }
    };
    // Auth 콜백의 SDK 잠금 밖에서 프로필을 읽습니다.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setTimeout(() => void apply(session), 0);
    });
    supabase.auth.getSession().then(({ data, error }) => {
      if (!alive) return;
      if (error) {
        setAuthError(error.message);
        setLoading(false);
        return;
      }
      void apply(data.session);
    });
    return () => {
      alive = false;
      generation++;
      subscription.unsubscribe();
    };
  }, [queryClient, refresh]);

  const login: AuthValue["login"] = async (credentials) => {
    try {
      await authService.login(credentials);
    } catch (error) {
      return { success: false, message: errorMessage(error) };
    }
    const me = await refresh();
    if (!me) {
      await supabase?.auth.signOut({ scope: "local" });
      return { success: false, message: "프로필을 확인하지 못했습니다." };
    }
    return { success: true, message: `${me.name}님, 반가워요!` };
  };

  const register: AuthValue["register"] = async (input) => {
    try {
      const result = await authService.register(input);
      if (result.session) await refresh();
      return {
        success: true,
        needsConfirmation: !result.session,
        message: result.session ? "회원가입이 완료되었습니다." : "가입 확인 메일을 확인한 뒤 로그인하세요.",
      };
    } catch (error) {
      return { success: false, message: errorMessage(error) };
    }
  };

  const loginAsDev = async (token: string) => {
    localStorage.setItem(DEV_TOKEN_KEY, token);
    queryClient.clear();
    await refresh();
  };

  const logout = async () => {
    await authService.logout();
    localStorage.removeItem(DEV_TOKEN_KEY);
    setUser(null);
    setAuthError("");
    // 캐시 삭제로 이전 사용자의 화면 데이터를 정리합니다.
    queryClient.clear();
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, authError, isAuthenticated: Boolean(user), isAdmin: user?.userType === "admin", login, register, loginAsDev, logout, refresh }}
    >
      {children}
    </AuthContext.Provider>
  );
}
