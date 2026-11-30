import { NextResponse } from "next/server";
import { initDatabase, pool } from "@/lib/db";

export interface LiveMatchState {
  active: boolean;
  title: string;
  teams: string;
  score: string;
  statusLabel: string;
  streamUrl: string;
  notes: string;
  updatedAt: string;
}

const DEFAULT_LIVE: LiveMatchState = {
  active: false,
  title: "",
  teams: "",
  score: "0 - 0",
  statusLabel: "مباشر",
  streamUrl: "",
  notes: "",
  updatedAt: new Date().toISOString(),
};

let memoryFallback: LiveMatchState = { ...DEFAULT_LIVE };

function parsePayload(raw: unknown): LiveMatchState {
  const obj = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    active: Boolean(obj.active),
    title: String(obj.title ?? "").trim(),
    teams: String(obj.teams ?? "").trim(),
    score: String(obj.score ?? "0 - 0").trim() || "0 - 0",
    statusLabel: String(obj.statusLabel ?? obj.minute ?? "مباشر").trim() || "مباشر",
    streamUrl: String(obj.streamUrl ?? obj.url ?? "").trim(),
    notes: String(obj.notes ?? "").trim(),
    updatedAt: String(obj.updatedAt ?? new Date().toISOString()),
  };
}

async function ensureLiveTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS live_matches (
      id TEXT PRIMARY KEY,
      active BOOLEAN NOT NULL DEFAULT FALSE,
      title TEXT NOT NULL DEFAULT '',
      teams TEXT NOT NULL DEFAULT '',
      score TEXT NOT NULL DEFAULT '0 - 0',
      status_label TEXT NOT NULL DEFAULT 'مباشر',
      stream_url TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
}

function rowToState(row: Record<string, unknown>): LiveMatchState {
  return {
    active: Boolean(row.active),
    title: String(row.title ?? ""),
    teams: String(row.teams ?? ""),
    score: String(row.score ?? "0 - 0") || "0 - 0",
    statusLabel: String(row.status_label ?? "مباشر") || "مباشر",
    streamUrl: String(row.stream_url ?? ""),
    notes: String(row.notes ?? ""),
    updatedAt: row.updated_at ? new Date(String(row.updated_at)).toISOString() : new Date().toISOString(),
  };
}

async function readLiveState(): Promise<LiveMatchState> {
  try {
    await initDatabase();
    await ensureLiveTable();
    const res = await pool.query("SELECT * FROM live_matches WHERE id = 'current' LIMIT 1");
    if (res.rows.length > 0) {
      const state = rowToState(res.rows[0]);
      memoryFallback = state;
      return state;
    }
  } catch {
    // Fallback to memory state if database is temporarily unreachable
  }
  return memoryFallback;
}

export async function GET() {
  try {
    const live = await readLiveState();
    return NextResponse.json({ ok: true, live, data: live });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "تعذر جلب حالة البث المباشر";
    return NextResponse.json({ ok: false, error: msg, live: memoryFallback }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const action = String(body.action || "").trim().toLowerCase();
    const current = await readLiveState();

    let next: LiveMatchState;

    if (action === "stop" || action === "end" || action === "close") {
      next = {
        ...current,
        active: false,
        updatedAt: new Date().toISOString(),
      };
    } else if (action === "score") {
      next = {
        ...current,
        active: body.active !== undefined ? Boolean(body.active) : current.active || true,
        score: String(body.score ?? current.score).trim() || current.score,
        statusLabel: String(body.statusLabel ?? body.minute ?? current.statusLabel).trim() || current.statusLabel,
        notes: body.notes !== undefined ? String(body.notes).trim() : current.notes,
        updatedAt: new Date().toISOString(),
      };
    } else {
      const parsed = parsePayload({
        ...current,
        ...body,
        active: body.active !== undefined ? Boolean(body.active) : true,
        updatedAt: new Date().toISOString(),
      });
      next = parsed;
    }

    memoryFallback = next;

    try {
      await initDatabase();
      await ensureLiveTable();
      await pool.query(
        `INSERT INTO live_matches (id, active, title, teams, score, status_label, stream_url, notes, updated_at)
         VALUES ('current', $1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (id) DO UPDATE SET
           active = EXCLUDED.active,
           title = EXCLUDED.title,
           teams = EXCLUDED.teams,
           score = EXCLUDED.score,
           status_label = EXCLUDED.status_label,
           stream_url = EXCLUDED.stream_url,
           notes = EXCLUDED.notes,
           updated_at = EXCLUDED.updated_at`,
        [next.active, next.title, next.teams, next.score, next.statusLabel, next.streamUrl, next.notes, next.updatedAt]
      );
    } catch {
      // Keep memoryFallback active even if DB write hits transient issue
    }

    return NextResponse.json({ ok: true, live: next, data: next });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "تعذر تحديث حالة البث المباشر";
    return NextResponse.json({ ok: false, error: msg }, { status: 500 });
  }
}
