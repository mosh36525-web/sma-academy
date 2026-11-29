import { NextResponse } from "next/server";

function sanitizeTopic(raw: unknown): string {
  const cleaned = String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return cleaned || process.env.NTFY_DEFAULT_TOPIC || "sma-test-2006";
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const topic = sanitizeTopic(body.topic);
    const rawTitle = String(body.title || "Almadinah Academy Callup").trim();
    const safeTitle = rawTitle.replace(/[^\x20-\x7E]/g, "").replace(/\s*-\s*$/, "").trim() || "Almadinah Academy Callup";
    const message = String(body.message || body.body || "").trim();
    const url = String(body.url || "/player").trim();
    const actionLabel = String(body.actionLabel || "فتح بطاقة اللاعب").trim();
    const priority = String(body.priority || "urgent").trim();

    if (!message) {
      return NextResponse.json({ ok: false, error: "نص الرسالة مطلوب" }, { status: 400 });
    }

    const fullText = url ? `${message}\nالعدّاد الحي وبطاقة اللاعب: ${url}` : message;
    const utf8Bytes = new TextEncoder().encode(fullText);

    const headers: Record<string, string> = {
      "Content-Type": "text/plain; charset=utf-8",
      "Title": safeTitle,
      "Priority": priority,
      "Tags": "soccer,rotating_light",
    };

    if (url.startsWith("http://") || url.startsWith("https://")) {
      headers["Click"] = url;
      const cleanLabel = actionLabel.replace(/[;,|]/g, " ").trim() || "Open Player Card";
      const safeUrl = url.replace(/[;,|]/g, "");
      headers["Actions"] = `view, ${cleanLabel}, ${safeUrl}, clear=true`;
    }

    const res = await fetch(`https://ntfy.sh/${encodeURIComponent(topic)}`, {
      method: "POST",
      headers,
      body: utf8Bytes,
      cache: "no-store",
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      return NextResponse.json(
        { ok: false, error: `فشل إرسال ntfy (${res.status})`, details: errText.slice(0, 200) },
        { status: 502 }
      );
    }

    return NextResponse.json({ ok: true, topic, delivered: true });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "خطأ غير متوقع في إرسال ntfy";
    return NextResponse.json({ ok: false, error: msg }, { status: 500 });
  }
}