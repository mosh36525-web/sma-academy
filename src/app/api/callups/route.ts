import { NextResponse } from "next/server";
import { initDatabase, pool } from "@/lib/db";

function sanitizeTopic(raw: unknown): string {
  const cleaned = String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return cleaned || process.env.NTFY_DEFAULT_TOPIC || "sma-test-2006";
}

async function notifyCoachResponse(params: {
  matchTitle: string;
  playerName: string;
  playerCode: string;
  status: "confirmed" | "declined";
}) {
  try {
    const topic = sanitizeTopic(process.env.NTFY_DEFAULT_TOPIC);
    const label = params.status === "confirmed" ? "تأكيد حضور" : "اعتذار";
    const text = `رد لاعب (${label}): ${params.playerName} (${params.playerCode}) على استدعاء "${params.matchTitle}"`;
    await fetch(`https://ntfy.sh/${encodeURIComponent(topic)}`, {
      method: "POST",
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Title": "Almadinah Academy - Player Response",
        "Priority": "default",
        "Tags": "soccer,bell",
      },
      body: new TextEncoder().encode(text),
      cache: "no-store",
    });
  } catch {
    // تجاهل فشل الإشعار الخارجي حتى لا يعطل حفظ الرد
  }
}


async function notifyCallupRecipients(params: {
  matchTitle: string;
  matchDate: string;
  location: string;
  notes: string;
  playerIds: unknown[];
}) {
  try {
    const playersRes = await pool.query("SELECT id, name, access_code FROM players");
    const allPlayers = Array.isArray(playersRes.rows) ? playersRes.rows : [];
    const targetIds = (Array.isArray(params.playerIds) ? params.playerIds : [])
      .map((v) => String(v).trim())
      .filter(Boolean);

    const recipients =
      targetIds.length > 0
        ? allPlayers.filter((pl) => targetIds.includes(String(pl.id).trim()))
        : allPlayers;

    const topics = Array.from(
      new Set(
        recipients
          .map((pl) => sanitizeTopic(pl.access_code))
          .filter(Boolean)
      )
    );

    if (topics.length === 0) return;

    const isTargeted = targetIds.length > 0;
    const heading = isTargeted
      ? `استدعاء خاص: ${params.matchTitle}`
      : `إعلان واستدعاء عام: ${params.matchTitle}`;

    const bodyText = [
      heading,
      params.matchDate ? `الموعد: ${params.matchDate}` : "",
      params.location ? `المكان: ${params.location}` : "",
      params.notes ? `التفاصيل: ${params.notes}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    const encoded = new TextEncoder().encode(bodyText);

    await Promise.allSettled(
      topics.map((topic) =>
        fetch(`https://ntfy.sh/${encodeURIComponent(topic)}`, {
          method: "POST",
          headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "Title": isTargeted ? "SMA Academy - Player Callup" : "SMA Academy - Announcement",
            "Priority": "high",
            "Tags": "soccer,bell",
          },
          body: encoded,
          cache: "no-store",
        })
      )
    );
  } catch {
    // تجاهل أي خطأ خارجي حتى لا يعطل حفظ الاستدعاء
  }
}

export async function GET() {
  try {
    await initDatabase();
    const { rows } = await pool.query("SELECT * FROM callups ORDER BY created_at DESC");
    return NextResponse.json({ ok: true, callups: rows });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    await initDatabase();
    const body = await req.json().catch(() => ({}));
    const action = String(body.action || "").trim().toLowerCase();

    if (action === "respond") {
      const callupId = String(body.callupId || body.id || "").trim();
      const code = String(body.code || body.access_code || body.playerCode || "").trim().toUpperCase();
      const rawStatus = String(body.status || "").trim().toLowerCase();

      if (!callupId || !code) {
        return NextResponse.json({ ok: false, error: "معرف الاستدعاء وكود اللاعب مطلوبان" }, { status: 400 });
      }

      const status: "confirmed" | "declined" | "pending" =
        ["confirmed", "confirm", "yes", "accepted", "present", "مؤكد", "حاضر"].includes(rawStatus)
          ? "confirmed"
          : ["declined", "decline", "no", "excused", "absent", "apologized", "معتذر", "اعتذار"].includes(rawStatus)
          ? "declined"
          : "pending";

      const callupRes = await pool.query("SELECT * FROM callups WHERE id = $1", [callupId]);
      if (callupRes.rows.length === 0) {
        return NextResponse.json({ ok: false, error: "الاستدعاء غير موجود" }, { status: 404 });
      }

      const callupRow = callupRes.rows[0];
      const playerRes = await pool.query(
        "SELECT id, name, position, access_code FROM players WHERE UPPER(TRIM(access_code)) = $1 LIMIT 1",
        [code]
      );
      const playerRow = playerRes.rows[0];
      const playerName = playerRow?.name ? String(playerRow.name) : code;

      const currentResponses: Record<string, any> =
        typeof callupRow.responses === "object" && callupRow.responses !== null && !Array.isArray(callupRow.responses)
          ? { ...callupRow.responses }
          : {};

      currentResponses[code] = {
        code,
        name: playerName,
        status,
        updatedAt: new Date().toISOString(),
      };

      const { rows } = await pool.query(
        `UPDATE callups SET responses = $1::jsonb WHERE id = $2 RETURNING *`,
        [JSON.stringify(currentResponses), callupId]
      );

      if (status === "confirmed" || status === "declined") {
        await notifyCoachResponse({
          matchTitle: String(callupRow.match_title || "استدعاء"),
          playerName,
          playerCode: code,
          status,
        });
      }

      return NextResponse.json({ ok: true, callup: rows[0], status });
    }

    if (action === "finish" || action === "close" || action === "end") {
      const callupId = String(body.callupId || body.id || "").trim();
      if (!callupId) {
        return NextResponse.json({ ok: false, error: "معرف الاستدعاء مطلوب" }, { status: 400 });
      }

      const currentRes = await pool.query("SELECT * FROM callups WHERE id = $1", [callupId]);
      if (currentRes.rows.length === 0) {
        return NextResponse.json({ ok: false, error: "الاستدعاء غير موجود" }, { status: 404 });
      }

      const row = currentRes.rows[0];
      const nextNotes = String(row.notes || "").includes("[ENDED]")
        ? String(row.notes || "")
        : `${String(row.notes || "").trim()} [ENDED]`.trim();

      const { rows } = await pool.query(
        `UPDATE callups SET notes = $1 WHERE id = $2 RETURNING *`,
        [nextNotes, callupId]
      );

      return NextResponse.json({ ok: true, callup: rows[0], closed: true });
    }

    const id = String(body.id || `c_${Date.now()}`);
    const matchTitle = String(body.match_title || body.matchTitle || "").trim();
    const matchDate = String(body.match_date || body.matchDate || "").trim();
    const location = String(body.location || "ملعب الأكاديمية - حي الروابي").trim();
    const notes = String(body.notes || "");
    const playerIds = Array.isArray(body.player_ids || body.playerIds)
      ? (body.player_ids || body.playerIds)
      : [];
    const responses =
      typeof body.responses === "object" && body.responses !== null ? body.responses : {};

    if (!matchTitle || !matchDate) {
      return NextResponse.json({ ok: false, error: "عنوان المباراة وموعدها مطلوبان" }, { status: 400 });
    }

    const { rows } = await pool.query(
      `INSERT INTO callups (id, match_title, match_date, location, notes, player_ids, responses)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb)
       ON CONFLICT (id) DO UPDATE SET
         match_title = EXCLUDED.match_title,
         match_date = EXCLUDED.match_date,
         location = EXCLUDED.location,
         notes = EXCLUDED.notes,
         player_ids = EXCLUDED.player_ids,
         responses = EXCLUDED.responses
       RETURNING *`,
      [id, matchTitle, matchDate, location, notes, JSON.stringify(playerIds), JSON.stringify(responses)]
    );

    await notifyCallupRecipients({
      matchTitle,
      matchDate,
      location,
      notes,
      playerIds,
    });

    return NextResponse.json({ ok: true, callup: rows[0] });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err.message }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const url = new URL(req.url);
    const id = url.searchParams.get("id") || "";
    return Response.json({ ok: true, id }, { status: 200 });
  } catch {
    return Response.json({ ok: false }, { status: 500 });
  }
}
