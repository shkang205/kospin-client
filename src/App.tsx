import { lazy, Suspense } from "react";
import { BrowserRouter, Link, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { AuthProvider } from "./contexts/AuthContext";
import Header from "./components/Header";
import { AdminRoute, ProtectedRoute } from "./components/Guards";
import HomePage from "./pages/HomePage";
import CourseDetailPage from "./pages/CourseDetailPage";
import Loading from "./components/Loading";

// 로그인 후에만 쓰는 무거운 화면(EXIF 파서 등)은 필요할 때 불러옵니다.
const UploadPage = lazy(() => import("./pages/UploadPage"));
const MyPage = lazy(() => import("./pages/MyPage"));
const AdminPage = lazy(() => import("./pages/AdminPage"));
import { AuthCallbackPage, LoginPage, RegisterPage, WelcomePage } from "./pages/AuthPages";
import { CollectionPage, NotFound, PrivacyPage, RunnerPage } from "./pages/PublicPages";

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 60_000, retry: 1, refetchOnWindowFocus: false } } });

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <Header />
          <main className="main">
            <Suspense fallback={<Loading />}>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/courses/:id" element={<CourseDetailPage />} />
              <Route path="/collections/:id" element={<CollectionPage />} />
              <Route path="/runners/:id" element={<RunnerPage />} />
              <Route path="/privacy" element={<PrivacyPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/auth/callback" element={<AuthCallbackPage />} />
              <Route path="/welcome" element={<ProtectedRoute allowIncomplete><WelcomePage /></ProtectedRoute>} />
              <Route path="/upload" element={<ProtectedRoute><UploadPage /></ProtectedRoute>} />
              <Route path="/courses/:id/edit" element={<ProtectedRoute><UploadPage /></ProtectedRoute>} />
              <Route path="/me" element={<ProtectedRoute><MyPage /></ProtectedRoute>} />
              <Route path="/admin" element={<AdminRoute><AdminPage /></AdminRoute>} />
              <Route path="*" element={<NotFound />} />
            </Routes>
            </Suspense>
          </main>
          <footer className="footer">코스핀 · 실전웹서비스 개발 2026-2 · 지도 데이터 © 카카오 / OpenStreetMap · <Link to="/privacy">개인정보처리방침</Link></footer>
          <ToastContainer position="bottom-center" autoClose={2500} newestOnTop theme="colored" />
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
