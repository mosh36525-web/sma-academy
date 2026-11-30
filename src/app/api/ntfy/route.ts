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

async function fetchWithTimeout(url: string, init: RequestInit, ms = 6000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: controller.signal, cache: "no-store" });
  } finally {
    clearTimeout(timer);
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const topic = sanitizeTopic(body.topic);
    const rawTitle = String(body.title || "SMA Academy Callup").trim();
    const asciiTitle =
      rawTitle.replace(/[^\x20-\x7E]/g, "").replace(/\s*[-|:]\s*$/, "").trim() ||
      "Almadinah Academy";
    const message = String(body.message || body.body || "").trim();
    const url = String(body.url || body.click || "").trim();
    const priority = String(body.priority || "high").trim();

    if (!message && !rawTitle) {
      return NextResponse.json({ ok: false, error: "محتوى التنبيه مطلوب" }, { status: 400 });
    }

    const composedBody = [rawTitle, message, url ? `الرابط: ${url}` : ""]
      .filter(Boolean)
      .join("\n");
    const utf8Bytes = new TextEncoder().encode(composedBody);

    const headers: Record<string, string> = {
      "Content-Type": "text/plain; charset=utf-8",
      "Title": asciiTitle,
      "Priority": priority,
      "Tags": "soccer,bell",
    };

    if (url.startsWith("http://") || url.startsWith("https://")) {
      headers["Click"] = url;
    }

    const res = await fetchWithTimeout(
      `https://ntfy.sh/${encodeURIComponent(topic)}`,
      {
        method: "POST",
        headers,
        body: utf8Bytes,
      },
      6000
    );

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      return NextResponse.json(
        { ok: false, topic, error: `فشل إرسال ntfy (${res.status})`, details: errText.slice(0, 200) },
        { status: 502 }
      );
    }

    return NextResponse.json({ ok: true, topic, delivered: true });
  } catch (err: unknown) {
    const msg =
      err instanceof Error && err.name === "AbortError"
        ? "انتهت مهلة الاتصال بخادم ntfy"
        : err instanceof Error
          ? err.message
          : "خطأ غير متوقع في إرسال ntfy";
    return NextResponse.json({ ok: false, error: msg }, { status: 500 });
  }
}
