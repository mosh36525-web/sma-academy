import { INITIAL_ADMINS, SUPER_ADMIN_EMAIL } from "@/config/admins";
import { SHOWCASE_GALLERY, ShowcaseItem } from "@/config/media";

export interface AdminUser {
  email: string;
  role: "SUPER_ADMIN" | "ADMIN";
  addedAt: string;
}

export interface PlayerRecord {
  id: string;
  name: string;
  number: number;
  position: string;
  ageGroup: string;
  overallRating: number;
  trainingRatings: number[];
  matchRatings: number[];
  attendanceRate: number;
  commitmentScore: number;
  subscriptionStatus: "ACTIVE" | "EXPIRING" | "EXPIRED";
  subscriptionEnd: string;
  badges: string[];
  skills: {
    pace: number;
    passing: number;
    shooting: number;
    tactics: number;
    discipline: number;
  };
  matchCallupStatus?: "CONFIRMED" | "APOLOGIZED" | "PENDING";
}

export interface MatchCallup {
  id: string;
  opponent: string;
  venue: string;
  gatheringTime: string;
  matchTime: string;
  message: string;
  selectedPlayerIds: string[];
  sentAt: string;
}

export const INITIAL_PLAYERS: PlayerRecord[] = [
  {
    id: "p1",
    name: "فهد العتيبي",
    number: 10,
    position: "صانع ألعاب",
    ageGroup: "12 - 15 سنة",
    overallRating: 8.8,
    trainingRatings: [8.5, 9.0, 8.8, 9.0],
    matchRatings: [8.7, 9.1],
    attendanceRate: 96,
    commitmentScore: 95,
    subscriptionStatus: "ACTIVE",
    subscriptionEnd: "2026-12-25",
    badges: ["نجم الالتزام", "حضور شبه كامل", "رجل المباراة"],
    skills: { pace: 86, passing: 92, shooting: 85, tactics: 88, discipline: 96 },
    matchCallupStatus: "CONFIRMED",
  },
  {
    id: "p2",
    name: "ياسر الحربي",
    number: 9,
    position: "مهاجم",
    ageGroup: "12 - 15 سنة",
    overallRating: 8.4,
    trainingRatings: [8.0, 8.5, 8.4, 8.6],
    matchRatings: [8.2, 8.8],
    attendanceRate: 92,
    commitmentScore: 90,
    subscriptionStatus: "EXPIRING",
    subscriptionEnd: "2026-12-02",
    badges: ["قناص المباريات", "تطور سريع"],
    skills: { pace: 91, passing: 78, shooting: 89, tactics: 81, discipline: 90 },
    matchCallupStatus: "PENDING",
  },
  {
    id: "p3",
    name: "عمر الشهري",
    number: 4,
    position: "قلب دفاع",
    ageGroup: "12 - 15 سنة",
    overallRating: 8.6,
    trainingRatings: [8.8, 8.5, 8.7, 8.6],
    matchRatings: [8.5, 8.6],
    attendanceRate: 100,
    commitmentScore: 98,
    subscriptionStatus: "ACTIVE",
    subscriptionEnd: "2027-01-15",
    badges: ["حضور 100%", "بطل الانضباط"],
    skills: { pace: 80, passing: 82, shooting: 72, tactics: 91, discipline: 99 },
    matchCallupStatus: "CONFIRMED",
  },
];

const STORAGE_KEYS = {
  ADMINS: "sma_admins_v1",
  PLAYERS: "sma_players_v1",
  GALLERY: "sma_gallery_v1",
  CALLUPS: "sma_callups_v1",
  CURRENT_ADMIN_EMAIL: "sma_current_admin_email_v1",
};

export function loadAdmins(): AdminUser[] {
  if (typeof window === "undefined") return INITIAL_ADMINS;
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.ADMINS);
    if (!raw) return INITIAL_ADMINS;
    const parsed: AdminUser[] = JSON.parse(raw);
    const hasSuper = parsed.some(
      (a) => a.email.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase()
    );
    return hasSuper
      ? parsed
      : [
          {
            email: SUPER_ADMIN_EMAIL,
            role: "SUPER_ADMIN",
            addedAt: "2026-11-28",
          },
          ...parsed,
        ];
  } catch {
    return INITIAL_ADMINS;
  }
}

export function saveAdmins(admins: AdminUser[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEYS.ADMINS, JSON.stringify(admins));
}

export function loadPlayers(): PlayerRecord[] {
  if (typeof window === "undefined") return INITIAL_PLAYERS;
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.PLAYERS);
    return raw ? JSON.parse(raw) : INITIAL_PLAYERS;
  } catch {
    return INITIAL_PLAYERS;
  }
}

export function savePlayers(players: PlayerRecord[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEYS.PLAYERS, JSON.stringify(players));
}

export function loadGallery(): ShowcaseItem[] {
  if (typeof window === "undefined") return SHOWCASE_GALLERY;
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.GALLERY);
    return raw ? JSON.parse(raw) : SHOWCASE_GALLERY;
  } catch {
    return SHOWCASE_GALLERY;
  }
}

export function saveGallery(items: ShowcaseItem[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEYS.GALLERY, JSON.stringify(items));
}

export function loadCallups(): MatchCallup[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.CALLUPS);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveCallups(callups: MatchCallup[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEYS.CALLUPS, JSON.stringify(callups));
}

export function getSavedAdminEmail(): string {
  if (typeof window === "undefined") return SUPER_ADMIN_EMAIL;
  return localStorage.getItem(STORAGE_KEYS.CURRENT_ADMIN_EMAIL) || SUPER_ADMIN_EMAIL;
}

export function setSavedAdminEmail(email: string) {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEYS.CURRENT_ADMIN_EMAIL, email);
}
