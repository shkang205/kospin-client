import axios, { type AxiosError } from "axios";
import { apiUrl } from "../config/env";
import { supabase } from "../config/supabase";
import type {
  AppUser, Collection, CollectionDetail, CourseDetail, CourseInput, CourseQuery, CourseSummary, Report, Review,
} from "../types";

export const DEV_TOKEN_KEY = "kospin.devToken";

const api = axios.create({ baseURL: apiUrl, timeout: 15000, withCredentials: false });

api.interceptors.request.use(async (config) => {
  // [8주차 무상태성] 매 요청의 Authorization 헤더에 Bearer 토큰을 붙이고, 서버가 검증해 사용자를 확인합니다.
  if (supabase) {
    const { data } = await supabase.auth.getSession();
    if (data.session) config.headers.Authorization = `Bearer ${data.session.access_token}`;
  } else {
    const dev = localStorage.getItem(DEV_TOKEN_KEY);
    if (dev) config.headers.Authorization = `Bearer ${dev}`;
  }
  return config;
});

/** 서버 오류 응답에서 사용자에게 보여줄 메시지를 꺼냅니다. */
export function errorMessage(error: unknown): string {
  const e = error as AxiosError<{ message?: string }>;
  if (e?.response?.data?.message) return e.response.data.message;
  if (e?.code === "ECONNABORTED") return "서버 응답이 늦습니다. 잠시 후 다시 시도하세요.";
  if (e?.code === "ERR_NETWORK") return "서버에 연결할 수 없습니다.";
  return (error as Error)?.message || "요청에 실패했습니다.";
}

const data = <T>(p: Promise<{ data: { data: T } }>) => p.then((r) => r.data.data);

function courseParams(q: CourseQuery) {
  return {
    ...q,
    tags: q.tags?.length ? q.tags.join(",") : undefined,
    bounds: q.bounds?.map((n) => n.toFixed(5)).join(","),
  };
}

export const coursesApi = {
  list: (q: CourseQuery) => data<CourseSummary[]>(api.get("/api/courses", { params: courseParams(q) })),
  popular: (limit = 6) => data<CourseSummary[]>(api.get("/api/courses/popular", { params: { limit } })),
  get: (id: number | string) => data<CourseDetail>(api.get(`/api/courses/${id}`)),
  mine: () => data<CourseSummary[]>(api.get("/api/courses/mine")),
  saved: () => data<CourseSummary[]>(api.get("/api/courses/saved")),
  savedIds: () => data<number[]>(api.get("/api/courses/saved/ids")),
  adminAll: () => data<CourseSummary[]>(api.get("/api/courses/admin")),
  create: (input: CourseInput) => data<CourseDetail>(api.post("/api/courses", input)),
  update: (id: number, input: CourseInput) => data<CourseDetail>(api.put(`/api/courses/${id}`, input)),
  remove: (id: number) => api.delete(`/api/courses/${id}`),
  setStatus: (id: number, status: "published" | "hidden") => data<CourseDetail>(api.put(`/api/courses/${id}/status`, { status })),
  save: (id: number, saved: boolean) =>
    data<{ courseId: number; saved: boolean; saveCount: number }>(saved ? api.post(`/api/courses/${id}/save`) : api.delete(`/api/courses/${id}/save`)),
  reviews: (id: number) => data<Review[]>(api.get(`/api/courses/${id}/reviews`)),
  writeReview: (id: number, body: { rating: number; body: string; ranAt: string | null }) =>
    data<Review>(api.put(`/api/courses/${id}/reviews`, body)),
  report: (id: number, reason: string) => data<Report>(api.post(`/api/courses/${id}/reports`, { reason })),
};

export const reviewsApi = {
  mine: () => data<Review[]>(api.get("/api/reviews/mine")),
  remove: (id: number) => api.delete(`/api/reviews/${id}`),
};

export const collectionsApi = {
  mine: () => data<Collection[]>(api.get("/api/collections/mine")),
  get: (id: number | string) => data<CollectionDetail>(api.get(`/api/collections/${id}`)),
  create: (body: { name: string; description: string; isPublic: boolean }) => data<Collection>(api.post("/api/collections", body)),
  update: (id: number, body: Partial<{ name: string; description: string; isPublic: boolean }>) =>
    data<Collection>(api.put(`/api/collections/${id}`, body)),
  remove: (id: number) => api.delete(`/api/collections/${id}`),
  setItem: (id: number, courseId: number, included: boolean) =>
    data<Collection>(included ? api.put(`/api/collections/${id}/courses/${courseId}`) : api.delete(`/api/collections/${id}/courses/${courseId}`)),
};

export const reportsApi = {
  list: (status?: string) => data<Report[]>(api.get("/api/reports", { params: { status } })),
  resolve: (id: number, action: "hide" | "dismiss") => data<Report>(api.post(`/api/reports/${id}/resolve`, { action })),
  remove: (id: number) => api.delete(`/api/reports/${id}`),
};

export const usersApi = {
  me: () => data<{ user: AppUser }>(api.get("/api/auth/me")),
  providers: () =>
    data<Record<"email" | "google" | "naver" | "kakao" | "dev", { provider: string; enabled: boolean }>>(api.get("/api/auth/providers")),
  devUsers: () => data<{ id: string; name: string; userType: string; token: string }[]>(api.get("/api/auth/dev-users")),
  completeOnboarding: (body: { name: string; bio: string }) => data<{ user: AppUser }>(api.post("/api/users/onboarding", body)),
  updateProfile: (body: Partial<Pick<AppUser, "name" | "avatar" | "bio">>) => data<{ user: AppUser }>(api.put("/api/users/profile", body)),
  deactivate: () => api.delete("/api/users/account"),
  all: () => data<{ users: AppUser[] }>(api.get("/api/users/all")),
  changeType: (id: string, userType: "user" | "admin") => data<{ user: AppUser }>(api.put(`/api/users/${id}/type`, { userType })),
  publicProfile: (id: string) =>
    data<{ user: Pick<AppUser, "id" | "name" | "avatar" | "bio" | "createdAt">; courses: CourseSummary[] }>(api.get(`/api/users/${id}/public`)),
};

export const uploadsApi = {
  photo: async (blob: Blob) => {
    const form = new FormData();
    form.append("photo", blob, "photo.jpg");
    return data<{ url: string }>(api.post("/api/uploads/photo", form, { timeout: 60000 }));
  },
};

export default api;
