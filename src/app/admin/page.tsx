"use client";

import { useEffect, useState } from "react";
import { BellRing, RefreshCw, Search } from "lucide-react";
import { loadAdminStats, loadPlayers, playerLink, sendNtfy, SITE_URL, type AdminStats, type Player } from "@/lib/api";
import { Chip, CopyButton, PageHead, Panel, Stat, useLive } from "@/components/hud";

const EMPTY: AdminStats = {
  counts: { players: null, trials: null, gallery: null, admins: null, activeCallups: null },
  health: [],
};

export default function AdminPage() {
  const stats = useLive(loadAdminStats, EMPTY, 30000);
  const players = useLive(loadPlayers, [] as Player[], 60000);
  const [q, setQ] = useState("");
  const [note, setNote] = useState("");
  const [perm, setPerm] = useState("—");

  useEffect(() => {
    if (typeof Notification === "undefined") setPerm("N/A");
    else if (Notification.permission === "granted") setPerm("ON");
    else if (Notification.permission === "denied") setPerm("BLOCKED");
    else setPerm("OFF");
  }, []);

  const c = stats.data.counts;
  const v = (n: number | null) => (n === null ? "—" : n);
  const needle = q.trim().toLowerCase();
  const shown = players.data
    .filter((p) => !needle || p.name.toLowerCase().includes(needle) || p.code.toLowerCase().includes(needle))
    .slice(0, 50);

  async function testNtfy() {
    if (!window.confirm("سيصل هذا التنبيه التجريبي إلى المشتركين. هل تريد المتابعة؟")) return;
    setNote("");
    try {
      await sendNtfy({
        title: "Almadinah Academy",
        message: "تنبيه تجريبي من مركز الإدارة",
        click: SITE_URL,
      });
      setNote("تم إرسال التنبيه التجريبي");
    } catch {
      setNote("تعذر إرسال التنبيه التجريبي");
    }
  }

  return (
    <>
      <PageHead
        title="مركز الإدارة"
        sub="مؤشرات المنظومة وحالة الواجهات وإدارة اللاعبين."
        aside={
          <button type="button" className="hud-btn" onClick={stats.reload}>
            <RefreshCw className="h-4 w-4" />
            <span>تحديث الآن</span>
          </button>
        }
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        <Stat label="اللاعبون" value={v(c.players)} tone="sig" />
        <Stat label="الحصص التجريبية" value={v(c.trials)} tone="sig" />
        <Stat label="الاستدعاءات النشطة" value={v(c.activeCallups)} tone="ok" />
        <Stat label="صور المعرض" value={v(c.gallery)} tone="sig" />
        <Stat label="المدراء" value={v(c.admins)} tone="sig" />
        <Stat label="تنبيهات الجهاز" value={<span className="text-xl">{perm}</span>} tone={perm === "ON" ? "ok" : "wait"} />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_2fr]">
        <Panel title="حالة الواجهات" aside={<Chip tone="sig">SYSTEM</Chip>}>
          <div className="grid gap-2.5">
            {stats.data.health.map((h) => (
              <div key={h.path} className="flex items-center justify-between gap-2 rounded-xl border border-white/5 bg-black/30 px-3 py-2">
                <span className="hud-num text-xs text-zinc-300" dir="ltr">
                  {h.path}
                </span>
                <Chip tone={h.ok ? "ok" : "bad"}>{h.ok ? "OK" : "DOWN"}</Chip>
              </div>
            ))}
            {stats.loading && <span className="hud-dim text-sm">جارٍ الفحص...</span>}
          </div>

          <button type="button" className="hud-btn mt-4 w-full" data-tone="wait" onClick={testNtfy}>
            <BellRing className="h-4 w-4" />
            <span>إرسال تنبيه تجريبي</span>
          </button>
          {note && (
            <p className="hud-dim mt-2 text-xs" role="status">
              {note}
            </p>
          )}
        </Panel>

        <Panel title="اللاعبون" aside={<Chip tone="sig">{players.data.length}</Chip>}>
          <div className="relative mb-3">
            <Search className="pointer-events-none absolute top-1/2 start-3 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              className="hud-input ps-9"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="ابحث بالاسم أو الكود..."
              aria-label="بحث عن لاعب"
            />
          </div>

          {players.error && (
            <p className="text-sm text-red-400" role="alert">
              تعذر تحميل اللاعبين: {players.error}
            </p>
          )}

          <div>
            {shown.map((p) => (
              <div key={p.id} className="hud-row flex-wrap">
                <span className="min-w-[8rem] flex-1 font-semibold text-white">{p.name}</span>
                <span className="hud-dim text-sm">{p.position}</span>
                <span className="hud-num text-sm text-red-400">{p.code}</span>
                {p.code && <CopyButton text={playerLink(p.code)} label="نسخ الرابط" small />}
              </div>
            ))}
            {!players.loading && shown.length === 0 && <p className="hud-dim text-sm">لا توجد نتائج مطابقة.</p>}
          </div>
        </Panel>
      </div>
    </>
  );
}