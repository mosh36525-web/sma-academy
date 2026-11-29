"use client";

export type SubscriptionStatus = "ACTIVE" | "EXPIRED" | "PENDING" | "EXPIRING";

export interface PlayerSkills {
  passing: number;
  shooting: number;
  dribbling: number;
  pace: number;
  defense: number;
  tactics?: number;
  discipline?: number;
}

export interface PlayerRecord {
  id: string;
  name: string;
  number?: number;
  ageGroup: string;
  position: string;
  coachName?: string;
  avatarUrl?: string;
  accessCode?: string;
  phone?: string;
  subscriptionStatus: SubscriptionStatus;
  subscriptionUntil?: string;
  subscriptionEnd?: string;
  attendanceRate: number;
  commitmentScore?: number;
  technicalRating: number;
  physicalRating: number;
  disciplineRating: number;
  overallRating?: number;
  trainingRatings?: number[];
  matchRatings?: number[];
  skills?: PlayerSkills;
  badges?: string[];
  matchCallupStatus?: "CONFIRMED" | "APOLOGIZED" | "PENDING" | string;
  coachNotes?: string;
  updatedAt?: string;
}

export type Player = PlayerRecord;

export interface MatchCallup {
  id: string;
  matchTitle: string;
  opponent?: string;
  matchDate: string;
  matchTime?: string;
  gatheringTime?: string;
  location: string;
  venue?: string;
  notes?: string;
  message?: string;
  responses?: Record<string, "CONFIRMED" | "APOLOGIZED" | "PENDING" | string>;
  expired?: boolean;
  playerIds: string[];
  selectedPlayerIds?: string[];
  sentAt?: string;
}

export interface AdminUser {
  email: string;
  role: "SUPER_ADMIN" | "ADMIN";
  addedAt: string;
}

export type AdminEntry = AdminUser;

export interface GalleryItem {
  id: string;
  title: string;
  caption: string;
  imageUrl: string;
  tag: string;
}

export interface TrialRequest {
  id?: number | string;
  playerName: string;
  ageInfo: string;
  phone: string;
  notes?: string;
  status?: string;
  createdAt?: string;
}

const KEYS = {
  players: "sma_players_v1",
  callups: "sma_callups_v1",
  admins: "sma_admins_v1",
  gallery: "sma_gallery_v1",
  trials: "sma_trials_v1",
  savedAdminEmail: "sma_saved_admin_email_v1",
};

function readLocal<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLocal<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage errors
  }
}

export function getSavedAdminEmail(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(KEYS.savedAdminEmail) || "";
  } catch {
    return "";
  }
}

export function setSavedAdminEmail(email: string): void {
  if (typeof window === "undefined") return;
  try {
    if (email) {
      window.localStorage.setItem(KEYS.savedAdminEmail, email.trim().toLowerCase());
    } else {
      window.localStorage.removeItem(KEYS.savedAdminEmail);
    }
  } catch {
    // ignore
  }
}

function mapDbPlayer(row: any): PlayerRecord {
  const sub = row.subscription_status ?? row.subscriptionStatus;
  const subscriptionStatus: SubscriptionStatus =
    sub === "EXPIRED"
      ? "EXPIRED"
      : sub === "PENDING"
      ? "PENDING"
      : sub === "EXPIRING"
      ? "EXPIRING"
      : "ACTIVE";

  const tech = Number(row.technical_rating ?? row.technicalRating ?? 0);
  const phys = Number(row.physical_rating ?? row.physicalRating ?? 0);
  const disc = Number(row.discipline_rating ?? row.disciplineRating ?? 0);
  const overall = Number(
    row.overallRating ?? row.overall_rating ?? Number(((tech + phys + disc) / 3).toFixed(1))
  );
  const attendance = Number(row.attendance_rate ?? row.attendanceRate ?? 0);
  const subUntil = String(
    row.subscription_until ?? row.subscriptionUntil ?? row.subscriptionEnd ?? ""
  );

  return {
    id: String(row.id),
    name: String(row.name),
    number: Number(row.number ?? 10),
    ageGroup: String(row.age_group ?? row.ageGroup ?? "تحت 15"),
    position: String(row.position ?? "وسط"),
    coachName: String(row.coach_name ?? row.coachName ?? ""),
    avatarUrl: String(row.avatar_url ?? row.avatarUrl ?? ""),
    accessCode: String(row.access_code ?? row.accessCode ?? "").trim().toUpperCase(),
    phone: String(row.phone ?? ""),
    subscriptionStatus,
    subscriptionUntil: subUntil,
    subscriptionEnd: subUntil,
    attendanceRate: attendance,
    commitmentScore: Number(row.commitmentScore ?? attendance),
    technicalRating: tech,
    physicalRating: phys,
    disciplineRating: disc,
    overallRating: overall,
    trainingRatings: Array.isArray(row.trainingRatings) ? row.trainingRatings : [tech],
    matchRatings: Array.isArray(row.matchRatings) ? row.matchRatings : [overall],
    skills: row.skills ?? {
      passing: Number(row.skills?.passing ?? 0),
      shooting: Number(row.skills?.shooting ?? 0),
      dribbling: Number(row.skills?.dribbling ?? 0),
      pace: Number(row.skills?.pace ?? 0),
      defense: Number(row.skills?.defense ?? 0),
      tactics: Number(row.skills?.tactics ?? 0),
      discipline: Number(row.skills?.discipline ?? 0),
    },
    badges: Array.isArray(row.badges) ? row.badges : [],
    matchCallupStatus: String(row.matchCallupStatus ?? "PENDING"),
    coachNotes: String(row.coach_notes ?? row.coachNotes ?? ""),
    updatedAt: String(row.updated_at ?? row.updatedAt ?? ""),
  };
}

function mapDbCallup(row: any): MatchCallup {
  const parseIdList = (val: unknown): string[] => {
    if (Array.isArray(val)) return val.map((x) => String(x).trim()).filter(Boolean);
    if (typeof val === "string" && val.trim()) {
      try {
        const parsed = JSON.parse(val);
        if (Array.isArray(parsed)) return parsed.map((x) => String(x).trim()).filter(Boolean);
      } catch {
        return val.split(",").map((x) => x.trim()).filter(Boolean);
      }
    }
    return [];
  };
  const pids =
    parseIdList(row.player_ids).length > 0
      ? parseIdList(row.player_ids)
      : parseIdList(row.playerIds).length > 0
      ? parseIdList(row.playerIds)
      : parseIdList(row.selectedPlayerIds);

  const title = String(row.match_title ?? row.matchTitle ?? row.opponent ?? "");
  const msg = String(row.notes ?? row.message ?? "");

  return {
    id: String(row.id),
    matchTitle: title,
    opponent: String(row.opponent ?? title),
    matchDate: String(row.match_date ?? row.matchDate ?? ""),
    matchTime: String(row.matchTime ?? "18:00"),
    gatheringTime: String(row.gatheringTime ?? "17:00"),
    location: String(row.location ?? row.venue ?? "ملعب الأكاديمية - حي الروابي"),
    venue: String(row.venue ?? row.location ?? "ملعب الأكاديمية - حي الروابي"),
    notes: msg,
    message: msg,
    playerIds: pids,
    selectedPlayerIds: pids,
    responses:
      typeof row.responses === "object" && row.responses !== null ? row.responses : {},
  };
}

function mapDbGallery(row: any): GalleryItem {
  return {
    id: String(row.id),
    title: String(row.title ?? ""),
    caption: String(row.caption ?? ""),
    imageUrl: String(row.image_url ?? row.imageUrl ?? ""),
    tag: String(row.tag ?? "الأكاديمية"),
  };
}

function mapDbTrial(row: any): TrialRequest {
  return {
    id: row.id ?? Date.now(),
    playerName: String(row.player_name ?? row.playerName ?? ""),
    ageInfo: String(row.age_info ?? row.ageInfo ?? ""),
    phone: String(row.phone ?? ""),
    notes: String(row.notes ?? ""),
    status: String(row.status ?? "PENDING"),
    createdAt: String(row.created_at ?? row.createdAt ?? ""),
  };
}

// --- Players ---
export async function fetchPlayers(): Promise<PlayerRecord[]> {
  const local = readLocal<PlayerRecord[]>(KEYS.players, []);
  try {
    const res = await fetch("/api/players", { cache: "no-store" });
    const data = await res.json();
    if (res.ok && data.ok && Array.isArray(data.players)) {
      const mapped = data.players.map(mapDbPlayer);
      writeLocal(KEYS.players, mapped);
      return mapped;
    }
  } catch {
    // fallback
  }
  return local;
}

export const loadPlayers = fetchPlayers;

export async function savePlayer(player: PlayerRecord): Promise<PlayerRecord> {
  const normalized = mapDbPlayer(player);
  const current = readLocal<PlayerRecord[]>(KEYS.players, []);
  const nextLocal = [normalized, ...current.filter((p) => p.id !== normalized.id)];
  writeLocal(KEYS.players, nextLocal);

  try {
    const res = await fetch("/api/players", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(normalized),
    });
    const data = await res.json();
    if (res.ok && data.ok && data.player) {
      const saved = mapDbPlayer(data.player);
      const updated = [saved, ...nextLocal.filter((p) => p.id !== saved.id)];
      writeLocal(KEYS.players, updated);
      return saved;
    }
  } catch {
    // fallback
  }
  return normalized;
}

export async function savePlayers(players: PlayerRecord[]): Promise<void> {
  const normalizedList = players.map(mapDbPlayer);
  writeLocal(KEYS.players, normalizedList);
  for (const p of normalizedList) {
    await savePlayer(p);
  }
}

export async function deletePlayer(id: string): Promise<void> {
  const current = readLocal<PlayerRecord[]>(KEYS.players, []);
  writeLocal(
    KEYS.players,
    current.filter((p) => p.id !== id)
  );
  try {
    await fetch(`/api/players?id=${encodeURIComponent(id)}`, { method: "DELETE" });
  } catch {
    // ignore
  }
}

// --- Callups ---
export async function fetchCallups(): Promise<MatchCallup[]> {
  const local = readLocal<MatchCallup[]>(KEYS.callups, []);
  try {
    const res = await fetch("/api/callups", { cache: "no-store" });
    const data = await res.json();
    if (res.ok && data.ok && Array.isArray(data.callups)) {
      const mapped = data.callups.map(mapDbCallup);
      writeLocal(KEYS.callups, mapped);
      return mapped;
    }
  } catch {
    // fallback
  }
  return local;
}

export const loadCallups = fetchCallups;

export async function saveCallup(callup: MatchCallup): Promise<MatchCallup> {
  const normalized = mapDbCallup(callup);
  const current = readLocal<MatchCallup[]>(KEYS.callups, []);
  const nextLocal = [normalized, ...current.filter((c) => c.id !== normalized.id)];
  writeLocal(KEYS.callups, nextLocal);

  try {
    const res = await fetch("/api/callups", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(normalized),
    });
    const data = await res.json();
    if (res.ok && data.ok && data.callup) {
      const saved = mapDbCallup(data.callup);
      const updated = [saved, ...nextLocal.filter((c) => c.id !== saved.id)];
      writeLocal(KEYS.callups, updated);
      return saved;
    }
  } catch {
    // fallback
  }
  return normalized;
}

export async function saveCallups(callups: MatchCallup[]): Promise<void> {
  const normalizedList = callups.map(mapDbCallup);
  writeLocal(KEYS.callups, normalizedList);
  for (const c of normalizedList) {
    await saveCallup(c);
  }
}

// --- Admins ---
export async function fetchAdmins(): Promise<AdminUser[]> {
  const local = readLocal<AdminUser[]>(KEYS.admins, []);
  try {
    const res = await fetch("/api/admins", { cache: "no-store" });
    const data = await res.json();
    if (res.ok && data.ok && Array.isArray(data.admins)) {
      const mapped: AdminUser[] = data.admins.map((a: any) => ({
        email: String(a.email),
        role: a.role === "SUPER_ADMIN" ? "SUPER_ADMIN" : "ADMIN",
        addedAt: String(a.added_at ?? a.addedAt ?? ""),
      }));
      writeLocal(KEYS.admins, mapped);
      return mapped;
    }
  } catch {
    // fallback
  }
  return local;
}

export const loadAdmins = fetchAdmins;

export async function saveAdmin(admin: AdminUser): Promise<void> {
  const current = readLocal<AdminUser[]>(KEYS.admins, []);
  const next = [...current.filter((a) => a.email.toLowerCase() !== admin.email.toLowerCase()), admin];
  writeLocal(KEYS.admins, next);
  try {
    await fetch("/api/admins", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(admin),
    });
  } catch {
    // ignore
  }
}

export async function saveAdmins(admins: AdminUser[]): Promise<void> {
  writeLocal(KEYS.admins, admins);
  for (const a of admins) {
    await saveAdmin(a);
  }
}

export async function deleteAdmin(email: string): Promise<void> {
  const current = readLocal<AdminUser[]>(KEYS.admins, []);
  writeLocal(
    KEYS.admins,
    current.filter((a) => a.email.toLowerCase() !== email.toLowerCase())
  );
  try {
    await fetch(`/api/admins?email=${encodeURIComponent(email)}`, { method: "DELETE" });
  } catch {
    // ignore
  }
}

// --- Gallery ---
export async function fetchGallery(): Promise<GalleryItem[]> {
  const local = readLocal<GalleryItem[]>(KEYS.gallery, []);
  try {
    const res = await fetch("/api/gallery", { cache: "no-store" });
    const data = await res.json();
    if (res.ok && data.ok && Array.isArray(data.gallery)) {
      const mapped = data.gallery.map(mapDbGallery);
      writeLocal(KEYS.gallery, mapped);
      return mapped;
    }
  } catch {
    // fallback
  }
  return local;
}

export const loadGallery = fetchGallery;

export async function saveGalleryItem(item: GalleryItem): Promise<void> {
  const current = readLocal<GalleryItem[]>(KEYS.gallery, []);
  const next = [item, ...current.filter((g) => g.id !== item.id)];
  writeLocal(KEYS.gallery, next);
  try {
    await fetch("/api/gallery", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(item),
    });
  } catch {
    // ignore
  }
}

export async function saveGallery(items: GalleryItem[]): Promise<void> {
  writeLocal(KEYS.gallery, items);
  for (const item of items) {
    await saveGalleryItem(item);
  }
}

export async function deleteGalleryItem(id: string): Promise<void> {
  const current = readLocal<GalleryItem[]>(KEYS.gallery, []);
  writeLocal(
    KEYS.gallery,
    current.filter((g) => g.id !== id)
  );
  try {
    await fetch(`/api/gallery?id=${encodeURIComponent(id)}`, { method: "DELETE" });
  } catch {
    // ignore
  }
}

// --- Trial Requests ---
export async function submitTrialRequest(reqData: TrialRequest): Promise<boolean> {
  const current = readLocal<TrialRequest[]>(KEYS.trials, []);
  writeLocal(KEYS.trials, [{ ...reqData, id: reqData.id ?? Date.now() }, ...current]);
  try {
    const res = await fetch("/api/trials", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(reqData),
    });
    const data = await res.json();
    return Boolean(res.ok && data.ok);
  } catch {
    return true;
  }
}

export const addTrialRequest = submitTrialRequest;

export async function fetchTrialRequests(): Promise<TrialRequest[]> {
  const local = readLocal<TrialRequest[]>(KEYS.trials, []);
  try {
    const res = await fetch("/api/trials", { cache: "no-store" });
    const data = await res.json();
    if (res.ok && data.ok && Array.isArray(data.trials)) {
      const mapped = data.trials.map(mapDbTrial);
      writeLocal(KEYS.trials, mapped);
      return mapped;
    }
  } catch {
    // fallback
  }
  return local;
}

export const loadTrialRequests = fetchTrialRequests;





export interface CoachRecord {
  id: string;
  name: string;
  specialty: string;
  ageGroup: string;
  phone: string;
  accessCode: string;
  createdAt?: string;
}

const COACHES_LOCAL_KEY = "sma_coaches_v1";

function mapDbCoach(row: any): CoachRecord {
  return {
    id: String(row.id ?? `c_${Date.now()}`),
    name: String(row.name ?? ""),
    specialty: String(row.specialty ?? "مدرب عام"),
    ageGroup: String(row.age_group ?? row.ageGroup ?? "جميع الفئات"),
    phone: String(row.phone ?? ""),
    accessCode: String(row.access_code ?? row.accessCode ?? "").trim().toUpperCase(),
    createdAt: String(row.created_at ?? row.createdAt ?? ""),
  };
}

export async function fetchCoaches(): Promise<CoachRecord[]> {
  const local = readLocal<CoachRecord[]>(COACHES_LOCAL_KEY, []);
  try {
    const res = await fetch("/api/coaches", { cache: "no-store" });
    const data = await res.json();
    if (res.ok && data.ok && Array.isArray(data.coaches)) {
      const mapped = data.coaches.map(mapDbCoach);
      writeLocal(COACHES_LOCAL_KEY, mapped);
      return mapped;
    }
  } catch {
    // fallback
  }
  return local;
}

export const loadCoaches = fetchCoaches;

export async function saveCoach(coach: CoachRecord): Promise<CoachRecord> {
  const normalized = mapDbCoach(coach);
  const current = readLocal<CoachRecord[]>(COACHES_LOCAL_KEY, []);
  const nextLocal = [normalized, ...current.filter((c) => c.id !== normalized.id)];
  writeLocal(COACHES_LOCAL_KEY, nextLocal);
  try {
    const res = await fetch("/api/coaches", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(normalized),
    });
    const data = await res.json();
    if (res.ok && data.ok && data.coach) {
      const saved = mapDbCoach(data.coach);
      const updated = [saved, ...nextLocal.filter((c) => c.id !== saved.id)];
      writeLocal(COACHES_LOCAL_KEY, updated);
      return saved;
    }
  } catch {
    // fallback
  }
  return normalized;
}

export async function deleteCoach(id: string): Promise<void> {
  const current = readLocal<CoachRecord[]>(COACHES_LOCAL_KEY, []);
  writeLocal(COACHES_LOCAL_KEY, current.filter((c) => c.id !== id));
  try {
    await fetch(`/api/coaches?id=${encodeURIComponent(id)}`, { method: "DELETE" });
  } catch {
    // ignore
  }
}






