/**
 * طبقة الربط بالـ APIs الحالية. لا تغيّر أي مسار.
 * متوافقة مع جداول PostgreSQL و APIs الأكاديمية الحالية.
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
    if (typeof v === "string" && v.trim()) return v.trim();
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

export function normalizeCode(v: unknown): string {
  return String(v ?? "").trim().toUpperCase();
}

export function normStatus(v: unknown): RStatus {
  const s = String(v ?? "").trim().toLowerCase();
  if (["confirmed", "confirm", "yes", "accepted", "present", "مؤكد", "حاضر", "تأكيد"].includes(s)) return "confirmed";
  if (["declined", "decline", "no", "excused", "absent", "apologized", "معتذر", "اعتذار", "رفض"].includes(s)) return "declined";
  return "pending";
}

function normResp(x: unknown): Resp {
  if (typeof x === "string") return { code: x, name: x, status: "pending" };
  const o = asObj(x);
  return {
    code: pickStr(o, ["code", "access_code", "accessCode", "playerCode", "player_code", "playerId", "id"]),
    name: pickStr(o, ["name", "playerName", "player_name"], "—"),
    status: normStatus(o.status ?? o.response ?? o.state),
  };
}

function parseResponses(raw: unknown): Resp[] {
  if (Array.isArray(raw)) return raw.map(normResp);
  if (raw && typeof raw === "object") {
    return Object.entries(raw as Obj).map(([key, val]) => {
      if (val && typeof val === "object") {
        const vo = val as Obj;
        return {
          code: pickStr(vo, ["code", "access_code", "accessCode", "playerCode", "player_code"], key),
          name: pickStr(vo, ["name", "playerName", "player_name"], key),
          status: normStatus(vo.status ?? vo.response ?? vo.state ?? val),
        };
      }
      return { code: key, name: key, status: normStatus(val) };
    });
  }
  return [];
}

export function normCallup(v: unknown, i: number): Callup {
  const o = asObj(v);
  const rawResponses = parseResponses(o.responses ?? o.players ?? o.attendance ?? o.invited ?? o.members);
  const dedupMap = new Map<string, Resp>();
  for (const r of rawResponses) {
    const key = normalizeCode(r.code || r.name) || `idx_${dedupMap.size}`;
    dedupMap.set(key, {
      ...r,
      code: normalizeCode(r.code) || r.code,
      status: normStatus(r.status),
    });
  }
  const responses = Array.from(dedupMap.values());
  const num = (k: string) => (typeof o[k] === "number" ? (o[k] as number) : 0);
  const counts: Counts = responses.length
    ? {
        confirmed: responses.filter((r) => r.status === "confirmed").length,
        declined: responses.filter((r) => r.status === "declined").length,
        pending: responses.filter((r) => r.status === "pending").length,
      }
    : { confirmed: num("confirmed"), declined: num("declined"), pending: num("pending") };
  const st = String(o.status ?? "").toLowerCase();
  const rawNotes = pickStr(o, ["message", "notes", "note", "description"]);
  const endedMarker = rawNotes.includes("[ENDED]") || rawNotes.includes("[CLOSED]");
  const cleanMessage = rawNotes.replace(/\[ENDED\]|\[CLOSED\]/gi, "").trim();

  return {
    id: pickStr(o, ["id", "_id", "code"], String(i)),
    title: pickStr(o, ["title", "match_title", "matchTitle", "name", "match", "opponent"], "استدعاء"),
    when: pickStr(o, ["date", "match_date", "matchDate", "datetime", "when", "time", "startsAt"]),
    location: pickStr(o, ["location", "venue", "place"]),
    message: cleanMessage,
    closed:
      o.closed === true ||
      o.expired === true ||
      o.finished === true ||
      o.active === false ||
      endedMarker ||
      ["closed", "finished", "ended", "مغلق", "منتهي"].includes(st),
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
    code: pickStr(o, ["access_code", "accessCode", "code", "playerCode", "pin"]),
  };
}

async function fetchJsonTimeout(path: string, init: RequestInit = {}, ms = 9000): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    const r = await fetch(path, { ...init, signal: controller.signal, cache: "no-store" });
    if (!r.ok) throw new Error(`${path} (${r.status})`);
    return await r.json();
  } catch (err: unknown) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error(`انتهت مهلة الاتصال بـ ${path}`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function getJSON(path: string): Promise<unknown> {
  return fetchJsonTimeout(path, {}, 9000);
}

export async function loadCallups(): Promise<Callup[]> {
  const all = list(await getJSON("/api/callups"), ["callups", "data", "items"]).map(normCallup);
  return all.filter((c) => !c.closed);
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
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 6000);
      try {
        const r = await fetch(path, { method: "OPTIONS", signal: controller.signal, cache: "no-store" });
        return { path, ok: r.status !== 404 && r.status < 500 };
      } catch {
        return { path, ok: false };
      } finally {
        clearTimeout(timer);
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

export async function respondToCallup(callupId: string, code: string, status: RStatus): Promise<void> {
  const cleanCode = normalizeCode(code);
  await fetchJsonTimeout(
    "/api/callups",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "respond",
        id: callupId,
        callupId,
        code: cleanCode,
        access_code: cleanCode,
        playerCode: cleanCode,
        status,
      }),
    },
    10000
  );
}

export async function finishCallup(callupId: string): Promise<void> {
  await fetchJsonTimeout(
    "/api/callups",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "finish", id: callupId, callupId }),
    },
    10000
  );
}

export async function sendNtfy(p: { title: string; message: string; click?: string }): Promise<void> {
  await fetchJsonTimeout(
    "/api/ntfy",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: p.title, message: p.message, click: p.click ?? SITE_URL, url: p.click ?? SITE_URL }),
    },
    10000
  );
}