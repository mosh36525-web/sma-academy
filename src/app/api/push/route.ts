import { NextRequest, NextResponse } from "next/server";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const webpush = require("web-push") as {
  setVapidDetails: (subject: string, publicKey: string, privateKey: string) => void;
  sendNotification: (subscription: Record<string, unknown>, payload: string) => Promise<unknown>;
};

type PushSubItem = {
  endpoint: string;
  expirationTime?: number | null;
  keys?: {
    p256dh?: string;
    auth?: string;
  };
  playerId?: string;
};

const globalStore = globalThis as typeof globalThis & {
  __smaPushSubscriptions?: Map<string, PushSubItem>;
};

function getSubsMap(): Map<string, PushSubItem> {
  if (!globalStore.__smaPushSubscriptions) {
    globalStore.__smaPushSubscriptions = new Map<string, PushSubItem>();
  }
  return globalStore.__smaPushSubscriptions;
}

function configureVapid(): boolean {
  const pubKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || "mailto:admin@sma-academy.local";
  if (!pubKey || !privKey) return false;
  webpush.setVapidDetails(subject, pubKey, privKey);
  return true;
}

export async function GET() {
  const subs = Array.from(getSubsMap().values());
  return NextResponse.json({
    ok: true,
    vapidConfigured: Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY),
    subscribersCount: subs.length,
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      action?: "subscribe" | "send";
      subscription?: PushSubItem;
      playerId?: string;
      title?: string;
      body?: string;
      url?: string;
      targetPlayerIds?: string[];
    };

    const subsMap = getSubsMap();

    if (body.action === "send") {
      if (!configureVapid()) {
        return NextResponse.json(
          { ok: false, error: "VAPID keys are not configured." },
          { status: 400 }
        );
      }

      const payload = JSON.stringify({
        title: body.title || "استدعاء مباراة - أكاديمية SMA",
        body: body.body || "تم إرسال استدعاء جديد، يرجى تأكيد الحضور أو الاعتذار.",
        url: body.url || "/player",
      });

      const allSubs = Array.from(subsMap.values());
      const targets =
        Array.isArray(body.targetPlayerIds) && body.targetPlayerIds.length > 0
          ? allSubs.filter((s) => !s.playerId || body.targetPlayerIds?.includes(s.playerId))
          : allSubs;

      let sent = 0;
      for (const sub of targets) {
        try {
          await webpush.sendNotification(sub as Record<string, unknown>, payload);
          sent += 1;
        } catch (err: unknown) {
          const statusCode =
            typeof err === "object" && err !== null && "statusCode" in err
              ? Number((err as { statusCode?: number }).statusCode)
              : 0;
          if (statusCode === 404 || statusCode === 410) {
            subsMap.delete(sub.endpoint);
          }
        }
      }

      return NextResponse.json({ ok: true, sent, total: targets.length });
    }

    const sub = body.subscription;
    if (!sub || !sub.endpoint) {
      return NextResponse.json(
        { ok: false, error: "Invalid push subscription object." },
        { status: 400 }
      );
    }

    subsMap.set(sub.endpoint, {
      ...sub,
      playerId: body.playerId || sub.playerId,
    });

    return NextResponse.json({
      ok: true,
      subscribersCount: subsMap.size,
    });
  } catch (error) {
    console.error("Push route error:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to process push request." },
      { status: 500 }
    );
  }
}
