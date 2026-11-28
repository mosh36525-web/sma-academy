import { NextResponse } from "next/server";
import { initDatabase, pool } from "@/lib/db";

export async function GET() {
  try {
    await initDatabase();
    const { rows } = await pool.query("SELECT * FROM gallery ORDER BY created_at DESC");
    return NextResponse.json({ ok: true, gallery: rows });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    await initDatabase();
    const body = await req.json();
    const id = String(body.id || `g_${Date.now()}`);
    const title = String(body.title || "").trim();
    const caption = String(body.caption || "").trim();
    const imageUrl = String(body.image_url || body.imageUrl || "").trim();
    const tag = String(body.tag || "الأكاديمية").trim();

    if (!title || !imageUrl) {
      return NextResponse.json({ ok: false, error: "العنوان ورابط الصورة مطلوبان" }, { status: 400 });
    }

    const { rows } = await pool.query(
      `INSERT INTO gallery (id, title, caption, image_url, tag)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (id) DO UPDATE SET
         title = EXCLUDED.title,
         caption = EXCLUDED.caption,
         image_url = EXCLUDED.image_url,
         tag = EXCLUDED.tag
       RETURNING *`,
      [id, title, caption, imageUrl, tag]
    );

    return NextResponse.json({ ok: true, item: rows[0] });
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
      return NextResponse.json({ ok: false, error: "معرف الصورة مطلوب" }, { status: 400 });
    }
    await pool.query("DELETE FROM gallery WHERE id = $1", [id]);
    return NextResponse.json({ ok: true });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err.message }, { status: 500 });
  }
}
