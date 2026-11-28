import { NextResponse } from "next/server";
import { initDatabase, pool } from "@/lib/db";
import { SUPER_ADMIN_EMAIL } from "@/config/admins";

export async function GET() {
  try {
    await initDatabase();
    const { rows } = await pool.query("SELECT * FROM admins ORDER BY added_at ASC");
    return NextResponse.json({ ok: true, admins: rows });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    await initDatabase();
    const body = await req.json();
    const email = String(body.email || "").trim().toLowerCase();
    const role = body.role === "SUPER_ADMIN" ? "SUPER_ADMIN" : "ADMIN";
    const addedAt = String(body.addedAt || new Date().toISOString().slice(0, 10));

    if (!email || !email.includes("@")) {
      return NextResponse.json({ ok: false, error: "بريد إلكتروني غير صالح" }, { status: 400 });
    }

    const { rows } = await pool.query(
      `INSERT INTO admins (email, role, added_at)
       VALUES ($1, $2, $3)
       ON CONFLICT (email) DO UPDATE SET role = EXCLUDED.role
       RETURNING *`,
      [email, email === SUPER_ADMIN_EMAIL.toLowerCase() ? "SUPER_ADMIN" : role, addedAt]
    );

    return NextResponse.json({ ok: true, admin: rows[0] });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err.message }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    await initDatabase();
    const { searchParams } = new URL(req.url);
    const email = String(searchParams.get("email") || "").trim().toLowerCase();
    if (!email) {
      return NextResponse.json({ ok: false, error: "البريد مطلوب" }, { status: 400 });
    }
    if (email === SUPER_ADMIN_EMAIL.toLowerCase()) {
      return NextResponse.json({ ok: false, error: "لا يمكن حذف السوبر أدمن" }, { status: 403 });
    }
    await pool.query("DELETE FROM admins WHERE email = $1", [email]);
    return NextResponse.json({ ok: true });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err.message }, { status: 500 });
  }
}
