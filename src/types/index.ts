export type LatLng = [number, number] | [number, number, number];

export const PIN_KINDS = ["photo", "toilet", "water", "light", "caution", "view"] as const;
export type PinKind = (typeof PIN_KINDS)[number];

export const COURSE_TAGS = ["river", "park", "track", "trail", "city", "flat", "hill", "night", "few_signals", "beginner"] as const;
export type CourseTag = (typeof COURSE_TAGS)[number];

export type CourseSort = "latest" | "popular" | "rating" | "distance" | "near";
export type UserType = "user" | "admin";

export interface AppUser {
  id: string;
  email: string;
  name: string;
  avatar: string;
  bio: string;
  provider: string;
  userType: UserType;
  isActive: boolean;
  /** 첫 로그인 프로필 설정을 마쳤는지 (false일 때만 /welcome으로 안내) */
  onboarded?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Pin {
  id?: number;
  kind: PinKind;
  lat: number;
  lng: number;
  photoUrl: string;
  caption: string;
  takenAt: string | null;
}

export interface CourseSummary {
  id: number;
  title: string;
  area: string;
  source: "gpx" | "draw";
  status: "published" | "hidden";
  distanceM: number;
  elevationGainM: number;
  startLat: number;
  startLng: number;
  isLoop: boolean;
  preview: LatLng[];
  coverUrl: string;
  tags: CourseTag[];
  createdBy: string | null;
  authorName: string;
  saveCount: number;
  reviewCount: number;
  avgRating: number;
  createdAt: string;
  distanceFromM?: number;
}

export interface CourseDetail extends CourseSummary {
  description: string;
  path: LatLng[];
  bbox: [number, number, number, number];
  pins: Pin[];
  updatedAt: string;
  viewer: { saved: boolean; canEdit: boolean };
}

export interface CourseInput {
  title: string;
  area: string;
  description: string;
  source: "gpx" | "draw";
  path: LatLng[];
  coverUrl: string;
  tags: CourseTag[];
  pins: Pin[];
}

export interface Review {
  id: number;
  courseId: number;
  authorId: string;
  authorName: string;
  authorAvatar: string;
  rating: number;
  body: string;
  ranAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Collection {
  id: number;
  ownerId: string;
  ownerName: string;
  name: string;
  description: string;
  isPublic: boolean;
  courseIds: number[];
  createdAt: string;
  updatedAt: string;
}

export interface CollectionDetail extends Collection {
  courses: CourseSummary[];
  isOwner: boolean;
}

export interface Report {
  id: number;
  courseId: number;
  courseTitle: string;
  reporterId: string;
  reporterName: string;
  reason: string;
  status: "pending" | "resolved" | "dismissed";
  reviewedBy: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

export interface CourseQuery {
  q?: string;
  minKm?: number;
  maxKm?: number;
  tags?: CourseTag[];
  sort?: CourseSort;
  lat?: number;
  lng?: number;
  radiusKm?: number;
  bounds?: [number, number, number, number];
  limit?: number;
}
