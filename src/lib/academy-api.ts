/**
 * طبقة الربط بالـ APIs الحالية. لا تغيّر أي مسار.
 * كل افتراض عن شكل البيانات محصور هنا: إذا اختلفت أسماء الحقول عندك
 * عدّل القوائم داخل normCallup / normPlayer / respondToCallup / sendNtfy فقط.
 */
export const SITE_URL = "https://almadinah-academy.vercel.app";

export type RStatus = "confirmed" | "declined" | "pending";
export interface Resp { code: string; name: string; status: RStatus }
export interface Counts { confirmed: number; declined: number; pending: number }
export interface Callup {
  id: string; title: string; when: string; location: string; message: string;
  closed: boolean; responses: Resp[]; counts: Counts;
}
export interface Player { id: string; name: string; position: string; code: string }
export interface AdminStats {
  counts: { players: number | null; trials: number | null; gallery: number | null; admins: number | null; activeCallups: number | null };
  health: { path: string; ok: boolean }[];
}

type Obj = Record<string, unknown>;
const asObj = (v: unknown): Obj => (v && typeof v === "object" ? (v as Obj) : {});
const pickStr = (o: Obj, keys: string[], fb = ""): string => {
  for (const k of keys) {
    const v = o[k];
    if (typeof v === "string" && v) return v;
    if (typeof v === "number") return String(v);
  }
  return fb;
};
const list = (data: unknown, keys: string[]): unknown[] => {
  if (Array.isArray(data)) return data;
  const o = asObj(data);
  for (const k of keys) if (Array.isArray(o[k])) return o[k] as unknown[];
  return [];
};

export function normStatus(v: unknown): RStatus {
  const s = String(v ?? "").trim().toLowerCase();
  if (["confirmed", "confirm", "yes", "accepted", "present", "مؤكد", "حاضر", "تأكيد"].includes(s)) return "confirmed";
  if (["declined", "decline", "no", "excused", "absent", "معتذر", "اعتذار", "رفض"].includes(s)) return "declined";
  return "pending";
}

function normResp(x: unknown): Resp {
  if (typeof x === "string") return { code: x, name: x, status: "pending" };
  const o = asObj(x);
  return {
    code: pickStr(o, ["code", "playerCode", "player_code", "playerId", "id"]),
    name: pickStr(o, ["name", "playerName", "player_name"], "—"),
    status: normStatus(o.status ?? o.response ?? o.state),
  };
}

export function normCallup(v: unknown, i: number): Callup {
  const o = asObj(v);
  const responses = list(o, ["responses", "players", "attendance", "invited", "members"]).map(normResp);
  const num = (k: string) => (typeof o[k] === "number" ? (o[k] as number) : 0);
  const counts: Counts = responses.length
    ? {
        confirmed: responses.filter((r) => r.status === "confirmed").length,
        declined: responses.filter((r) => r.status === "declined").length,
        pending: responses.filter((r) => r.status === "pending").length,
      }
    : { confirmed: num("confirmed"), declined: num("declined"), pending: num("pending") };
  const st = String(o.status ?? "").toLowerCase();
  return {
    id: pickStr(o, ["id", "_id", "code"], String(i)),
    title: pickStr(o, ["title", "name", "match", "opponent"], "استدعاء"),
    when: pickStr(o, ["date", "datetime", "when", "time", "startsAt"]),
    location: pickStr(o, ["location", "place", "venue"]),
    message: pickStr(o, ["message", "note", "notes", "description"]),
    closed: o.closed === true || o.active === false || st === "closed" || st === "مغلق",
    responses,
    counts,
  };
}

export function normPlayer(v: unknown, i: number): Player {
  const o = asObj(v);
  return {
    id: pickStr(o, ["id", "_id"], String(i)),
    name: pickStr(o, ["name", "fullName", "playerName"], "—"),
    position: pickStr(o, ["position", "pos", "role"], "—"),
    code: pickStr(o, ["code", "playerCode", "pin"]),
  };
}

async function getJSON(path: string): Promise<unknown> {
  const r = await fetch(path, { cache: "no-store" });
  if (!r.ok) throw new Error(`${path} (${r.status})`);
  return r.json();
}

export async function loadCallups(): Promise<Callup[]> {
  const all = list(await getJSON("/api/callups"), ["callups", "data", "items"]).map(normCallup);
  return [...all.filter((c) => !c.closed), ...all.filter((c) => c.closed)];
}
export async function loadPlayers(): Promise<Player[]> {
  return list(await getJSON("/api/players"), ["players", "data", "items"]).map(normPlayer);
}

const GET_PATHS = ["/api/callups", "/api/players", "/api/trials", "/api/gallery", "/api/admins"];
const SAFE_PATHS = ["/api/ntfy", "/api/push"];

export async function loadAdminStats(): Promise<AdminStats> {
  const results = await Promise.allSettled(GET_PATHS.map(getJSON));
  const n = (i: number, keys: string[]) => {
    const r = results[i];
    return r.status === "fulfilled" ? list(r.value, keys).length : null;
  };
  const cr = results[0];
  const active = cr.status === "fulfilled"
    ? list(cr.value, ["callups", "data", "items"]).map(normCallup).filter((c) => !c.closed).length
    : null;
  const safe = await Promise.all(
    SAFE_PATHS.map(async (path) => {
      try {
        const r = await fetch(path, { method: "OPTIONS" });
        return { path, ok: r.status !== 404 && r.status < 500 };
      } catch {
        return { path, ok: false };
      }
    })
  );
  return {
    counts: {
      players: n(1, ["players", "data", "items"]),
      trials: n(2, ["trials", "data", "items"]),
      gallery: n(3, ["gallery", "images", "data", "items"]),
      admins: n(4, ["admins", "data", "items"]),
      activeCallups: active,
    },
    health: [...GET_PATHS.map((path, i) => ({ path, ok: results[i].status === "fulfilled" })), ...safe],
  };
}

export const playerLink = (code: string) => `${SITE_URL}/player?code=${encodeURIComponent(code)}`;

export function callupMessage(c: Callup): string {
  return [
    `استدعاء: ${c.title}`,
    c.when && `الموعد: ${c.when}`,
    c.location && `المكان: ${c.location}`,
    c.message,
    `بطاقتك وتأكيد الحضور: ${SITE_URL}/player`,
  ].filter(Boolean).join("\n");
}

/** رد اللاعب. عدّل الجسم ليطابق ما يقبله /api/callups عندك. */
export async function respondToCallup(callupId: string, code: string, status: RStatus): Promise<void> {
  const r = await fetch("/api/callups", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "respond", id: callupId, callupId, code, playerCode: code, status }),
  });
  if (!r.ok) throw new Error(`respond ${r.status}`);
}

/** تنبيه ntfy. عدّل الجسم ليطابق ما يقبله /api/ntfy عندك. */
export async function sendNtfy(p: { title: string; message: string; click?: string }): Promise<void> {
  const r = await fetch("/api/ntfy", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: p.title, message: p.message, click: p.click ?? SITE_URL, url: p.click ?? SITE_URL }),
  });
  if (!r.ok) throw new Error(`ntfy ${r.status}`);
}