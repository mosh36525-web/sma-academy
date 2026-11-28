import { NextResponse } from "next/server";
import { initDatabase, pool } from "@/lib/db";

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
    const body = await req.json();
    const id = String(body.id || `c_${Date.now()}`);
    const matchTitle = String(body.match_title || body.matchTitle || "").trim();
    const matchDate = String(body.match_date || body.matchDate || "").trim();
    const location = String(body.location || "ملعب الأكاديمية - حي الروابي").trim();
    const notes = String(body.notes || "");
    const playerIds = Array.isArray(body.player_ids || body.playerIds)
      ? (body.player_ids || body.playerIds)
      : [];
    const responses =
      typeof (body.responses) === "object" && body.responses !== null ? body.responses : {};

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

    return NextResponse.json({ ok: true, callup: rows[0] });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err.message }, { status: 500 });
  }
}
