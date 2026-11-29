"use client";

import { useState } from "react";
import { callupMessage, loadCallups, sendNtfy, SITE_URL, type Callup } from "@/lib/api";
import { Chip, CopyButton, PageHead, Panel, Ring, SegBar, Stat, StatusChip, useLive } from "@/components/hud";

function CallupCard({ c }: { c: Callup }) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const { confirmed, declined, pending } = c.counts;

  async function notify() {
    setBusy(true);
    try {
      await sendNtfy({ title: `استدعاء: ${c.title}`, message: callupMessage(c), click: `${SITE_URL}/player` });
      setNote("تم إرسال التنبيه");
    } catch {
      setNote("تعذر إرسال التنبيه. تحقق من إعدادات ntfy.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel title={c.title} aside={<Chip tone={c.closed ? "bad" : "ok"} live={!c.closed}>{c.closed ? "مغلق" : "نشط"}</Chip>}>
      <div className="mb-3 flex flex-wrap gap-2">
        {c.when && <Chip>{c.when}</Chip>}
        {c.location && <Chip>{c.location}</Chip>}
      </div>
      <SegBar c={confirmed} d={declined} p={pending} />
      <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
        <span style={{ color: "var(--ok)" }}>مؤكد <b className="hud-num">{confirmed}</b></span>
        <span style={{ color: "var(--wait)" }}>منتظر <b className="hud-num">{pending}</b></span>
        <span style={{ color: "var(--bad)" }}>معتذر <b className="hud-num">{declined}</b></span>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <CopyButton text={callupMessage(c)} label="نسخ رسالة الاستدعاء" />
        <button type="button" className="hud-btn" data-tone="wait" disabled={busy || c.closed} onClick={notify}>
          {busy ? "جارٍ الإرسال" : "إرسال تنبيه"}
        </button>
      </div>
      {note && <p className="hud-dim mt-2 text-sm" role="status">{note}</p>}
      {c.responses.length > 0 && (
        <details className="mt-4">
          <summary className="hud-dim cursor-pointer text-sm">قائمة اللاعبين ({c.responses.length})</summary>
          <div className="mt-2">
            {c.responses.map((r, i) => (
              <div key={`${r.code}-${i}`} className="hud-row">
                <span className="flex-1">{r.name}</span>
                <StatusChip status={r.status} />
                {r.code && <CopyButton text={r.code} label="نسخ الكود" small />}
              </div>
            ))}
          </div>
        </details>
      )}
    </Panel>
  );
}

export default function CoachPage() {
  const { data, error, loading, reload } = useLive(loadCallups, [] as Callup[]);
  const active = data.filter((c) => !c.closed);
  const sum = active.reduce(
    (a, c) => ({ confirmed: a.confirmed + c.counts.confirmed, declined: a.declined + c.counts.declined, pending: a.pending + c.counts.pending }),
    { confirmed: 0, declined: 0, pending: 0 }
  );
  const total = sum.confirmed + sum.declined + sum.pending;
  const readiness = total ? Math.round((sum.confirmed / total) * 100) : 0;

  return (
    <>
      <PageHead
        title="لوحة قيادة المدرب"
        sub="جاهزية الاستدعاءات النشطة، تتحدث تلقائياً كل 20 ثانية."
        aside={<button type="button" className="hud-btn" onClick={reload}>تحديث الآن</button>}
      />
      {error && <p className="hud-panel mb-4 text-sm" style={{ color: "var(--bad)" }} role="alert">تعذر تحميل الاستدعاءات: {error}</p>}
      <div className="grid items-center gap-4 md:grid-cols-[auto_1fr]">
        <div className="flex justify-center"><Ring value={readiness} label="نسبة الجاهزية" /></div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="مؤكد" value={sum.confirmed} tone="ok" />
          <Stat label="معتذر" value={sum.declined} tone="bad" />
          <Stat label="منتظر" value={sum.pending} tone="wait" />
          <Stat label="الإجمالي" value={total} tone="sig" />
        </div>
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        {data.map((c) => <CallupCard key={c.id} c={c} />)}
      </div>
      {!loading && !error && data.length === 0 && (
        <Panel className="mt-6"><p className="hud-dim">لا توجد استدعاءات بعد. أنشئ استدعاءً جديداً من لوحة الإدارة الحالية.</p></Panel>
      )}
    </>
  );
}