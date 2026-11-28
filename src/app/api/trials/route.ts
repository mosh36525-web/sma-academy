import { NextResponse } from "next/server";
import { initDatabase, pool } from "@/lib/db";

export async function GET() {
  try {
    await initDatabase();
    const { rows } = await pool.query("SELECT * FROM trial_requests ORDER BY created_at DESC");
    return NextResponse.json({ ok: true, trials: rows });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    await initDatabase();
    const body = await req.json();
    const playerName = String(body.player_name || body.playerName || "").trim();
    const ageInfo = String(body.age_info || body.ageInfo || "").trim();
    const phone = String(body.phone || "").trim();
    const notes = String(body.notes || "").trim();

    if (!playerName || !phone) {
      return NextResponse.json({ ok: false, error: "اسم اللاعب ورقم الجوال مطلوبان" }, { status: 400 });
    }

    const { rows } = await pool.query(
      `INSERT INTO trial_requests (player_name, age_info, phone, notes)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [playerName, ageInfo || "غير محدد", phone, notes]
    );

    return NextResponse.json({ ok: true, trial: rows[0] });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err.message }, { status: 500 });
  }
}
