"use client";

import { useState } from "react";
import { Bell, Calendar, CheckCircle2, MapPin, RefreshCw } from "lucide-react";
import { callupMessage, finishCallup, loadCallups, sendNtfy, SITE_URL, type Callup } from "@/lib/api";
import { Chip, CopyButton, PageHead, Panel, Ring, SegBar, Stat, StatusChip, useLive } from "@/components/hud";

function CallupCard({ c, onFinished }: { c: Callup; onFinished: () => void }) {
  const [busy, setBusy] = useState(false);
  const [ending, setEnding] = useState(false);
  const [note, setNote] = useState("");
  const { confirmed, declined, pending } = c.counts;
  const total = confirmed + declined + pending;
  const pct = total ? Math.round((confirmed / total) * 100) : 0;

  async function notify() {
    setBusy(true);
    setNote("");
    try {
      await sendNtfy({
        title: `استدعاء: ${c.title}`,
        message: callupMessage(c),
        click: `${SITE_URL}/player`,
      });
      setNote("تم إرسال التنبيه بنجاح");
    } catch {
      setNote("تعذر إرسال التنبيه. تحقق من إعدادات ntfy.");
    } finally {
      setBusy(false);
    }
  }

  async function handleEndMatch() {
    setEnding(true);
    setNote("");
    try {
      await finishCallup(c.id);
      onFinished();
    } catch {
      setNote("تعذر إنهاء الماتش. حاول مرة أخرى.");
      setEnding(false);
    }
  }

  return (
    <Panel
      title={c.title}
      aside={
        <Chip tone="ok" live>
          نشط
        </Chip>
      }
    >
      <div className="mb-3 flex flex-wrap gap-2 text-xs">
        {c.when && (
          <Chip tone="sig">
            <Calendar className="h-3.5 w-3.5" />
            <span className="hud-num">{c.when}</span>
          </Chip>
        )}
        {c.location && (
          <Chip>
            <MapPin className="h-3.5 w-3.5" />
            <span>{c.location}</span>
          </Chip>
        )}
      </div>

      {c.message && <p className="hud-dim mb-3 text-sm leading-relaxed">{c.message}</p>}

      <div className="mb-1.5 flex items-center justify-between text-xs">
        <span className="hud-dim">نسبة الجاهزية</span>
        <span className="hud-num font-bold text-red-400">{pct}%</span>
      </div>
      <SegBar c={confirmed} d={declined} p={pending} />

      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
        <span className="text-emerald-400">
          مؤكد <b className="hud-num">{confirmed}</b>
        </span>
        <span className="text-amber-400">
          منتظر <b className="hud-num">{pending}</b>
        </span>
        <span className="text-red-400">
          معتذر <b className="hud-num">{declined}</b>
        </span>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <CopyButton text={callupMessage(c)} label="نسخ الرسالة" />
        <button type="button" className="hud-btn" data-tone="wait" disabled={busy || ending} onClick={notify}>
          <Bell className="h-4 w-4" />
          <span>{busy ? "جارٍ الإرسال..." : "إرسال تنبيه"}</span>
        </button>
        <button type="button" className="hud-btn" data-tone="bad" disabled={ending || busy} onClick={handleEndMatch}>
          <CheckCircle2 className="h-4 w-4" />
          <span>{ending ? "جارٍ الإنهاء..." : "انتهى الماتش"}</span>
        </button>
      </div>

      {note && (
        <p className="hud-dim mt-2 text-xs" role="status">
          {note}
        </p>
      )}

      {c.responses.length > 0 && (
        <details className="mt-4">
          <summary className="hud-dim cursor-pointer text-xs font-semibold hover:text-white">
            قائمة اللاعبين (<span className="hud-num">{c.responses.length}</span>)
          </summary>
          <div className="mt-2">
            {c.responses.map((r, i) => (
              <div key={`${r.code}-${i}`} className="hud-row">
                <span className="flex-1 font-medium text-white">{r.name}</span>
                <StatusChip status={r.status} />
                {r.code && <CopyButton text={r.code} label="الكود" small />}
              </div>
            ))}
          </div>
        </details>
      )}
    </Panel>
  );
}

export default function CoachPage() {
  const { data, error, loading, reload } = useLive(loadCallups, [] as Callup[], 5000);
  const active = data.filter((c) => !c.closed);
  const sum = active.reduce(
    (a, c) => ({
      confirmed: a.confirmed + c.counts.confirmed,
      declined: a.declined + c.counts.declined,
      pending: a.pending + c.counts.pending,
    }),
    { confirmed: 0, declined: 0, pending: 0 }
  );
  const total = sum.confirmed + sum.declined + sum.pending;
  const readiness = total ? Math.round((sum.confirmed / total) * 100) : 0;

  return (
    <>
      <PageHead
        title="لوحة المدرب"
        sub="متابعة جاهزية الاستدعاءات النشطة وإرسال التنبيهات — تحديث تلقائي كل 5 ثوانٍ."
        aside={
          <button type="button" className="hud-btn" onClick={reload}>
            <RefreshCw className="h-4 w-4" />
            <span>تحديث الآن</span>
          </button>
        }
      />

      {error && (
        <p className="hud-panel mb-5 border-red-500/40 text-sm text-red-400" role="alert">
          تعذر تحميل الاستدعاءات: {error}
        </p>
      )}

      <div className="grid items-center gap-4 md:grid-cols-[auto_1fr]">
        <div className="flex justify-center px-2">
          <Ring value={readiness} label="نسبة الجاهزية" />
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="مؤكد" value={sum.confirmed} tone="ok" />
          <Stat label="منتظر" value={sum.pending} tone="wait" />
          <Stat label="معتذر" value={sum.declined} tone="bad" />
          <Stat label="الإجمالي" value={total} tone="sig" />
        </div>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        {active.map((c) => (
          <CallupCard key={c.id} c={c} onFinished={reload} />
        ))}
      </div>

      {!loading && !error && active.length === 0 && (
        <Panel className="mt-6">
          <p className="hud-dim text-sm">لا توجد استدعاءات أو ماتشات نشطة حالياً.</p>
        </Panel>
      )}
    </>
  );
}