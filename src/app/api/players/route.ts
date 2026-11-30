import { NextResponse } from "next/server";
import { initDatabase, pool } from "@/lib/db";

export async function GET() {
  try {
    await initDatabase();
    const { rows } = await pool.query("SELECT * FROM players ORDER BY updated_at DESC");
    return NextResponse.json({ ok: true, players: rows });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err.message }, { status: 500 });
  }
}


function toPlayerTopic(rawCode: unknown): string {
  return String(rawCode || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

async function notifyPlayerEvaluation(req: Request, playerRow: Record<string, unknown>) {
  try {
    const topic = toPlayerTopic(playerRow.access_code);
    if (!topic) return;

    const coachNotes = String(playerRow.coach_notes || "").trim();
    const tech = Number(playerRow.technical_rating ?? 0);
    const phys = Number(playerRow.physical_rating ?? 0);
    const disc = Number(playerRow.discipline_rating ?? 0);

    if (!coachNotes && !tech && !phys && !disc) return;

    const origin = new URL(req.url).origin;
    const rawCode = encodeURIComponent(String(playerRow.access_code || "").trim());
    const playerLink = `${origin}/player?code=${rawCode}`;

    const lines = [
      `تقييم جديد للاعب: ${String(playerRow.name || "")}`,
      `فني: ${tech}/10 | بدني: ${phys}/10 | انضباط: ${disc}/10`,
      coachNotes ? `سبب التقييم: ${coachNotes}` : "",
      `افتح تقييمك الكامل: ${playerLink}`,
    ].filter(Boolean);

    await fetch(`https://ntfy.sh/${encodeURIComponent(topic)}`, {
      method: "POST",
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Title": "SMA Academy - Training Evaluation",
        "Priority": "high",
        "Tags": "soccer,star",
        "Click": playerLink,
      },
      body: new TextEncoder().encode(lines.join("\n")),
      cache: "no-store",
    });
  } catch {
    // تجاهل أي خطأ خارجي حتى لا يعطل حفظ بيانات اللاعب
  }
}

export async function POST(req: Request) {
  try {
    await initDatabase();
    const body = await req.json();
    const id = String(body.id || `p_${Date.now()}`);
    const name = String(body.name || "").trim();
    const ageGroup = String(body.age_group || body.ageGroup || "تحت 15").trim();
    const position = String(body.position || "وسط").trim();
    const phone = String(body.phone || "").trim();
    const subscriptionStatus = String(body.subscription_status || body.subscriptionStatus || "ACTIVE");
    const subscriptionUntil = String(body.subscription_until || body.subscriptionUntil || "");
    const attendanceRate = Number(body.attendance_rate ?? body.attendanceRate ?? 0);
    const technicalRating = Number(body.technical_rating ?? body.technicalRating ?? 0);
    const physicalRating = Number(body.physical_rating ?? body.physicalRating ?? 0);
    const disciplineRating = Number(body.discipline_rating ?? body.disciplineRating ?? 0);
    const coachNotes = String(body.coach_notes ?? body.coachNotes ?? "");
    const coachName = String(body.coach_name ?? body.coachName ?? "").trim();
    const avatarUrl = String(body.avatar_url ?? body.avatarUrl ?? "").trim();
    const rawCode = String(body.access_code ?? body.accessCode ?? "").trim().toUpperCase();
    const accessCode = rawCode || `SMA-${Math.floor(1000 + Math.random() * 9000)}`;

    if (!name) {
      return NextResponse.json({ ok: false, error: "اسم اللاعب مطلوب" }, { status: 400 });
    }

    const { rows } = await pool.query(
      `INSERT INTO players (
        id, name, age_group, position, phone, subscription_status, subscription_until,
        attendance_rate, technical_rating, physical_rating, discipline_rating, coach_notes, coach_name, avatar_url, access_code, updated_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,NOW())
      ON CONFLICT (id) DO UPDATE SET
        name = EXCLUDED.name,
        age_group = EXCLUDED.age_group,
        position = EXCLUDED.position,
        phone = EXCLUDED.phone,
        subscription_status = EXCLUDED.subscription_status,
        subscription_until = EXCLUDED.subscription_until,
        attendance_rate = EXCLUDED.attendance_rate,
        technical_rating = EXCLUDED.technical_rating,
        physical_rating = EXCLUDED.physical_rating,
        discipline_rating = EXCLUDED.discipline_rating,
        coach_notes = EXCLUDED.coach_notes, coach_name = EXCLUDED.coach_name, avatar_url = EXCLUDED.avatar_url, access_code = COALESCE(NULLIF(players.access_code, ''), EXCLUDED.access_code),
        updated_at = NOW()
      RETURNING *`,
      [
        id, name, ageGroup, position, phone, subscriptionStatus, subscriptionUntil,
        attendanceRate, technicalRating, physicalRating, disciplineRating, coachNotes,
        coachName, avatarUrl, accessCode,
      ]
    );

    await notifyPlayerEvaluation(req, rows[0] as Record<string, unknown>);
    return NextResponse.json({ ok: true, player: rows[0] });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err.message }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    await initDatabase();
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ ok: false, error: "معرف اللاعب مطلوب" }, { status: 400 });
    }
    await pool.query("DELETE FROM players WHERE id = $1", [id]);
    return NextResponse.json({ ok: true });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err.message }, { status: 500 });
  }
}



