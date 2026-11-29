import { NextRequest, NextResponse } from "next/server";
import { createRequire } from "node:module";
import { initDatabase, pool } from "@/lib/db";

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

function getMemorySubsMap(): Map<string, PushSubItem> {
  if (!globalStore.__smaPushSubscriptions) {
    globalStore.__smaPushSubscriptions = new Map<string, PushSubItem>();
  }
  return globalStore.__smaPushSubscriptions;
}

async function ensurePushTable(): Promise<boolean> {
  try {
    await initDatabase();
    await pool.query(`
      CREATE TABLE IF NOT EXISTS push_subscriptions (
        endpoint TEXT PRIMARY KEY,
        player_id TEXT,
        subscription_json JSONB NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    return true;
  } catch {
    return false;
  }
}

async function upsertSubscription(sub: PushSubItem): Promise<void> {
  const memMap = getMemorySubsMap();
  memMap.set(sub.endpoint, sub);

  const dbReady = await ensurePushTable();
  if (!dbReady) return;

  await pool.query(
    `
      INSERT INTO push_subscriptions (endpoint, player_id, subscription_json, updated_at)
      VALUES ($1, $2, $3::jsonb, NOW())
      ON CONFLICT (endpoint) DO UPDATE SET
        player_id = COALESCE(EXCLUDED.player_id, push_subscriptions.player_id),
        subscription_json = EXCLUDED.subscription_json,
        updated_at = NOW()
    `,
    [sub.endpoint, sub.playerId || null, JSON.stringify(sub)]
  );
}

async function deleteSubscription(endpoint: string): Promise<void> {
  getMemorySubsMap().delete(endpoint);
  const dbReady = await ensurePushTable();
  if (!dbReady) return;
  await pool.query("DELETE FROM push_subscriptions WHERE endpoint = $1", [endpoint]);
}

async function listSubscriptions(): Promise<PushSubItem[]> {
  const dbReady = await ensurePushTable();
  if (dbReady) {
    const { rows } = await pool.query(
      "SELECT endpoint, player_id, subscription_json FROM push_subscriptions ORDER BY updated_at DESC"
    );
    const items: PushSubItem[] = [];
    for (const row of rows) {
      const rawObj =
        typeof row.subscription_json === "string"
          ? (JSON.parse(row.subscription_json) as PushSubItem)
          : (row.subscription_json as PushSubItem);
      if (rawObj && rawObj.endpoint) {
        items.push({
          ...rawObj,
          endpoint: rawObj.endpoint || String(row.endpoint),
          playerId: row.player_id || rawObj.playerId,
        });
      }
    }
    return items;
  }
  return Array.from(getMemorySubsMap().values());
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
  try {
    const subs = await listSubscriptions();
    return NextResponse.json({
      ok: true,
      vapidConfigured: Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY),
      subscribersCount: subs.length,
    });
  } catch (error) {
    console.error("Push GET error:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to load push subscriptions." },
      { status: 500 }
    );
  }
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

      const allSubs = await listSubscriptions();
      const targets =
        Array.isArray(body.targetPlayerIds) && body.targetPlayerIds.length > 0
          ? (() => {
              const normalizedTargets = new Set(body.targetPlayerIds.map((id) => String(id).trim()).filter(Boolean));
              const exactMatches = allSubs.filter((s) => s.playerId && normalizedTargets.has(String(s.playerId).trim()));
              return exactMatches.length > 0 ? exactMatches : allSubs;
            })()
          : allSubs;

      let sent = 0;
      const errors: Array<{ endpoint: string; statusCode: number; message: string }> = [];
      for (const sub of targets) {
        try {
          const cleanSub: Record<string, unknown> = {
            endpoint: sub.endpoint,
            keys: sub.keys,
          };
          if (sub.expirationTime !== undefined) {
            cleanSub.expirationTime = sub.expirationTime;
          }
          await webpush.sendNotification(cleanSub, payload);
          sent += 1;
        } catch (err: unknown) {
          const statusCode =
            typeof err === "object" && err !== null && "statusCode" in err
              ? Number((err as { statusCode?: number }).statusCode)
              : 0;
          const message =
            typeof err === "object" && err !== null && "body" in err
              ? String((err as { body?: unknown }).body)
              : err instanceof Error
              ? err.message
              : "Unknown push error";
          errors.push({
            endpoint: String(sub.endpoint || "").slice(0, 60),
            statusCode,
            message: message.slice(0, 200),
          });
          if (statusCode === 404 || statusCode === 410) {
            await deleteSubscription(sub.endpoint);
          }
        }
      }

      return NextResponse.json({ ok: true, sent, total: targets.length, errors });
    }

    const sub = body.subscription;
    if (!sub || !sub.endpoint) {
      return NextResponse.json(
        { ok: false, error: "Invalid push subscription object." },
        { status: 400 }
      );
    }

    await upsertSubscription({
      ...sub,
      playerId: body.playerId || sub.playerId,
    });

    const updatedSubs = await listSubscriptions();
    return NextResponse.json({
      ok: true,
      subscribersCount: updatedSubs.length,
    });
  } catch (error) {
    console.error("Push route error:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to process push request." },
      { status: 500 }
    );
  }
}


