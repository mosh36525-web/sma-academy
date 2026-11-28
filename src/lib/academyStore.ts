"use client";

export interface Player {
  id: string;
  name: string;
  ageGroup: string;
  position: string;
  phone?: string;
  subscriptionStatus: "ACTIVE" | "EXPIRED" | "PENDING";
  subscriptionUntil?: string;
  attendanceRate: number;
  technicalRating: number;
  physicalRating: number;
  disciplineRating: number;
  coachNotes?: string;
  updatedAt?: string;
}

export interface MatchCallup {
  id: string;
  matchTitle: string;
  matchDate: string;
  location: string;
  notes?: string;
  playerIds: string[];
  responses: Record<string, "CONFIRMED" | "APOLOGIZED" | "PENDING">;
}

export interface AdminEntry {
  email: string;
  role: "SUPER_ADMIN" | "ADMIN";
  addedAt: string;
}

export interface GalleryItem {
  id: string;
  title: string;
  caption: string;
  imageUrl: string;
  tag: string;
}

export interface TrialRequest {
  id?: number;
  playerName: string;
  ageInfo: string;
  phone: string;
  notes?: string;
  status?: string;
}

const KEYS = {
  players: "sma_players_v1",
  callups: "sma_callups_v1",
  admins: "sma_admins_v1",
  gallery: "sma_gallery_v1",
  trials: "sma_trials_v1",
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
    // ignore storage quota errors
  }
}

function mapDbPlayer(row: any): Player {
  return {
    id: String(row.id),
    name: String(row.name),
    ageGroup: String(row.age_group ?? row.ageGroup ?? "تحت 15"),
    position: String(row.position ?? "وسط"),
    phone: String(row.phone ?? ""),
    subscriptionStatus:
      row.subscription_status === "EXPIRED" || row.subscriptionStatus === "EXPIRED"
        ? "EXPIRED"
        : row.subscription_status === "PENDING" || row.subscriptionStatus === "PENDING"
        ? "PENDING"
        : "ACTIVE",
    subscriptionUntil: String(row.subscription_until ?? row.subscriptionUntil ?? ""),
    attendanceRate: Number(row.attendance_rate ?? row.attendanceRate ?? 100),
    technicalRating: Number(row.technical_rating ?? row.technicalRating ?? 8.0),
    physicalRating: Number(row.physical_rating ?? row.physicalRating ?? 8.0),
    disciplineRating: Number(row.discipline_rating ?? row.disciplineRating ?? 8.5),
    coachNotes: String(row.coach_notes ?? row.coachNotes ?? ""),
    updatedAt: String(row.updated_at ?? row.updatedAt ?? ""),
  };
}

function mapDbCallup(row: any): MatchCallup {
  return {
    id: String(row.id),
    matchTitle: String(row.match_title ?? row.matchTitle ?? ""),
    matchDate: String(row.match_date ?? row.matchDate ?? ""),
    location: String(row.location ?? "ملعب الأكاديمية - حي الروابي"),
    notes: String(row.notes ?? ""),
    playerIds: Array.isArray(row.player_ids)
      ? row.player_ids
      : Array.isArray(row.playerIds)
      ? row.playerIds
      : [],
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

export async function fetchPlayers(): Promise<Player[]> {
  const local = readLocal<Player[]>(KEYS.players, []);
  try {
    const res = await fetch("/api/players", { cache: "no-store" });
    const data = await res.json();
    if (res.ok && data.ok && Array.isArray(data.players)) {
      const mapped = data.players.map(mapDbPlayer);
      writeLocal(KEYS.players, mapped);
      return mapped;
    }
  } catch {
    // fallback to local
  }
  return local;
}

export async function savePlayer(player: Player): Promise<Player> {
  const current = readLocal<Player[]>(KEYS.players, []);
  const nextLocal = [player, ...current.filter((p) => p.id !== player.id)];
  writeLocal(KEYS.players, nextLocal);

  try {
    const res = await fetch("/api/players", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(player),
    });
    const data = await res.json();
    if (res.ok && data.ok && data.player) {
      const saved = mapDbPlayer(data.player);
      const updated = [saved, ...nextLocal.filter((p) => p.id !== saved.id)];
      writeLocal(KEYS.players, updated);
      return saved;
    }
  } catch {
    // keep local
  }
  return player;
}

export async function deletePlayer(id: string): Promise<void> {
  const current = readLocal<Player[]>(KEYS.players, []);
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

export async function saveCallup(callup: MatchCallup): Promise<MatchCallup> {
  const current = readLocal<MatchCallup[]>(KEYS.callups, []);
  const nextLocal = [callup, ...current.filter((c) => c.id !== callup.id)];
  writeLocal(KEYS.callups, nextLocal);

  try {
    const res = await fetch("/api/callups", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(callup),
    });
    const data = await res.json();
    if (res.ok && data.ok && data.callup) {
      const saved = mapDbCallup(data.callup);
      const updated = [saved, ...nextLocal.filter((c) => c.id !== saved.id)];
      writeLocal(KEYS.callups, updated);
      return saved;
    }
  } catch {
    // keep local
  }
  return callup;
}

export async function fetchAdmins(): Promise<AdminEntry[]> {
  const local = readLocal<AdminEntry[]>(KEYS.admins, []);
  try {
    const res = await fetch("/api/admins", { cache: "no-store" });
    const data = await res.json();
    if (res.ok && data.ok && Array.isArray(data.admins)) {
      const mapped: AdminEntry[] = data.admins.map((a: any) => ({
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

export async function saveAdmin(admin: AdminEntry): Promise<void> {
  const current = readLocal<AdminEntry[]>(KEYS.admins, []);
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

export async function deleteAdmin(email: string): Promise<void> {
  const current = readLocal<AdminEntry[]>(KEYS.admins, []);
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

export async function submitTrialRequest(reqData: TrialRequest): Promise<boolean> {
  const current = readLocal<TrialRequest[]>(KEYS.trials, []);
  writeLocal(KEYS.trials, [{ ...reqData, id: Date.now() }, ...current]);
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

export async function fetchTrialRequests(): Promise<TrialRequest[]> {
  const local = readLocal<TrialRequest[]>(KEYS.trials, []);
  try {
    const res = await fetch("/api/trials", { cache: "no-store" });
    const data = await res.json();
    if (res.ok && data.ok && Array.isArray(data.trials)) {
      const mapped: TrialRequest[] = data.trials.map((t: any) => ({
        id: t.id,
        playerName: String(t.player_name ?? t.playerName ?? ""),
        ageInfo: String(t.age_info ?? t.ageInfo ?? ""),
        phone: String(t.phone ?? ""),
        notes: String(t.notes ?? ""),
        status: String(t.status ?? "PENDING"),
      }));
      writeLocal(KEYS.trials, mapped);
      return mapped;
    }
  } catch {
    // fallback
  }
  return local;
}
