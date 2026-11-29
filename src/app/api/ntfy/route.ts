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
    const title = String(body.title || "SMA Academy Callup").trim() || "SMA Academy Callup";
    const message = String(body.message || body.body || "").trim();
    const url = String(body.url || "/player").trim();
    const priority = String(body.priority || "urgent").trim();

    if (!message) {
      return NextResponse.json({ ok: false, error: "نص الرسالة مطلوب" }, { status: 400 });
    }

    const fullText = url ? `${message}\nالعدّاد الحي وبطاقة اللاعب: ${url}` : message;
    const utf8Bytes = new TextEncoder().encode(fullText);

    const headers: Record<string, string> = {
      "Content-Type": "text/plain; charset=utf-8",
      "Title": title.replace(/[^\x20-\x7E]/g, ""),
      "Priority": priority,
      "Tags": "soccer,rotating_light",
    };

    if (url.startsWith("http://") || url.startsWith("https://")) {
      headers["Click"] = url;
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