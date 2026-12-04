# 코스핀 클라이언트 (kospin-client)

**뛰러 나가기 전에, 길을 미리 본다.** 러너가 뛴 코스를 GPS 경로와 현장 사진으로 지도에 올리고, 다른 러너가 찾아서 따라 뛰는 웹서비스입니다.
React 19 + TypeScript + Vite, 지도는 카카오맵(키가 없으면 OpenStreetMap), 인증은 Supabase Auth, 배포는 Vercel입니다.

| | 주소 |
| --- | --- |
| 서비스 | https://kospin-client.vercel.app |
| API 서버 | https://kospin-server.onrender.com |
| 서버 저장소 | [shkang205/kospin-server](https://github.com/shkang205/kospin-server) — DB 구조·API·Supabase·소셜 로그인 설정 |

## 화면

| 화면 | 주소 | 내용 |
| --- | --- | --- |
| 홈 | `/` | 검색 “어디서 뛸까요?”, 거리·특징 태그 필터, 정렬, 내 주변, **피드 ↔ 지도** 토글, 지도 영역 다시 찾기 |
| 코스 상세 | `/courses/:id` | 경로 지도·사진 핀·러너 태그, 고도 그래프(올리면 지도에 위치 표시), 저장·컬렉션·**카카오톡 공유**·GPX 내려받기·출발점 길찾기, 후기, 신고 |
| 코스 올리기 | `/upload`, `/courses/:id/edit` | ① GPX 업로드 또는 직접 그리기(되돌리기·루프 닫기·왕복) ② 사진 핀(**EXIF GPS → GPX 기록 시각 → 직접 지정** 순 자동 배치)·러너 태그·코스 특징 ③ 이름·지역(카카오 좌표→행정구역 자동)·소개·대표 사진 → 공개 |
| 내 코스 | `/me` | 올린 코스·저장한 코스·컬렉션(공개 링크 공유)·내 후기·내 정보(이름·소개·사진·비밀번호·비활성화) |
| 컬렉션 | `/collections/:id` | 크루 공지용 공개 링크 — 코스 지도 + 카드 |
| 러너 | `/runners/:id` | 공개 프로필과 공개 코스 |
| 관리 | `/admin` | 신고 처리(숨김·기각), 코스 숨김/공개·삭제, 사용자 역할 |
| 로그인 | `/login`, `/register`, `/auth/callback` | 이메일·카카오·Google·네이버, Supabase가 없으면 데모 계정 |
| 러너 프로필 설정 | `/welcome` | 소셜 로그인 후 처음 한 번 — 러너 닉네임(공급자 이름으로 미리 채움)·한 줄 소개. 마치기 전에는 로그인 화면에서 이곳으로 안내 |

## 과제에서 가져온 구현

| 주차 | 가져온 것 | 코스핀에서 |
| --- | --- | --- |
| 3주차 | 화면과 계산 로직 분리 + 단위 테스트 | `lib/geo.ts`·`lib/gpx.ts`·`lib/photo.ts` (Vitest) |
| 5·7주차 | React+TS+Vite, 목록·필터·상세·인기, 입력 검증, Vercel 배포(`vercel.json`) | 홈 피드·필터·정렬, 코스 상세 |
| 8주차 | Supabase Auth(이메일·Google·네이버 + 카카오, PKCE), `AuthContext`(세션 → `/me` 검증), Bearer 토큰 인터셉터, 보호·관리자 라우트, 소셜 공급자 상태, 콜백 코드 1회 교환, 내 정보·비밀번호·비활성화, 관리자 화면 | `contexts/AuthContext.tsx`, `services/api.ts`, `components/Guards.tsx`, `pages/AuthPages.tsx`, `pages/AdminPage.tsx` |

## 실행

```bash
npm install
cp .env.example .env     # 아래 값 입력 (비워 두면 개발 모드)
npm run dev              # http://127.0.0.1:5173
npm test                 # Vitest
npm run build
```

서버(`kospin-server`)를 먼저 `http://localhost:3000`에서 실행합니다.

| 변수 | 설명 |
| --- | --- |
| `VITE_API_BASE_URL` | 서버 주소 |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabase 프로젝트 (비우면 서버의 데모 계정으로 로그인) |
| `VITE_KAKAO_JS_KEY` | 카카오 JavaScript 키 — 카카오맵·카카오톡 공유·좌표→지역명. 비우면 OpenStreetMap 지도와 링크 복사로 대신합니다 |

### 카카오 설정 (지도·공유)

1. [Kakao Developers](https://developers.kakao.com) → 내 애플리케이션 → 앱 추가 (앱 아이콘은 `public/favicon.svg`와 같은 디자인)
2. 앱 → 플랫폼 키 → **JavaScript 키**의 **JS SDK 도메인**에 `http://127.0.0.1:5173`과 `https://kospin-client.vercel.app` 등록 — 끝에 `/` 없이. 이 키를 `VITE_KAKAO_JS_KEY`에 넣습니다.
3. 제품 설정 → **카카오맵 사용 설정 ON** (꺼져 있으면 `disabled OPEN_MAP_AND_LOCAL service` 오류)

도메인이 등록되지 않았거나 SDK를 불러오지 못하면 지도는 자동으로 OpenStreetMap으로 표시됩니다(오른쪽 아래 `OSM` 표시).
카카오 **로그인**은 REST API 키로 Supabase에서 설정합니다 — [서버 README의 소셜 로그인 연결](https://github.com/shkang205/kospin-server#소셜-로그인-연결)을 보세요.

### Supabase Auth 설정

Authentication → URL Configuration에 Site URL(`https://kospin-client.vercel.app`)과 Redirect URLs(`http://127.0.0.1:5173/auth/callback`, `https://kospin-client.vercel.app/auth/callback`)을 등록합니다.
로그인 버튼은 서버의 `/api/auth/providers`가 알려준 공급자만 켜집니다.

## Vercel 배포

Vercel → Add New Project → 이 저장소 → Framework: Vite → 환경변수 4개 입력(위 표, `.env` 내용을 그대로 붙여넣으면 나뉘어 들어감) → Deploy. `main`에 푸시하면 자동으로 다시 배포됩니다.
`VITE_` 값은 빌드할 때 코드에 들어가므로 바꾼 뒤에는 Redeploy가 필요합니다. 브라우저에 공개되는 값만 넣고 Supabase 시크릿 키는 넣지 않습니다. `vercel.json`이 모든 경로를 `index.html`로 보냅니다(공유 링크 새로고침 대응).
